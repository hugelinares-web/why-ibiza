// Acceso solo con passkey (Face ID, Touch ID o llave). Sin contraseñas. La sesión es una cookie opaca; en la base solo queda su huella.
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {generateRegistrationOptions,verifyRegistrationResponse,generateAuthenticationOptions,verifyAuthenticationResponse} from '@simplewebauthn/server';
import {bad} from './db.js';
const h=s=>createHash('sha256').update(String(s)).digest('hex'), tok=()=>randomBytes(32).toString('base64url'), DAYS=30, MIN=6e4;
const same=(a,b)=>timingSafeEqual(Buffer.from(h(a)),Buffer.from(h(b)));
export function makeAuth(db,env,origin){
  const rp=new URL(origin).hostname, secure=origin.startsWith('https:'), CK=secure?'__Host-sid':'sid';
  const cookie=(v,age)=>`${CK}=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure?'; Secure':''}`;
  const sid=req=>(req.headers.get('cookie')||'').split(/;\s*/).find(x=>x.startsWith(CK+'='))?.slice(CK.length+1);
  const open=async()=>{const t=tok();await db.set('_sessions',h(t),{exp:Date.now()+DAYS*864e5});return cookie(t,DAYS*86400)};
  const challenge=async(kind,c)=>{const id=tok();await db.set('_challenges',id,{kind,c,exp:Date.now()+5*MIN});return id};
  const useChallenge=async(kind,id)=>{const r=id&&await db.take('_challenges',String(id));if(!r||r.kind!==kind||r.exp<Date.now()) throw bad('La solicitud ha caducado. Inténtalo otra vez.',400);return r.c};
  // Código de alta: SETUP_CODE sirve una sola vez (cambiarlo permite recuperar el acceso) o un código temporal creado desde un dispositivo ya autorizado
  const codeKind=async code=>{
    const f=await db.get('_auth','fails')||{n:0,at:0}, recent=Date.now()-f.at<60*MIN; if(recent&&f.n>=10) throw bad('Demasiados intentos. Prueba en una hora.',429);
    const t=await db.get('_auth','device'); if(t&&t.exp>Date.now()&&same(t.code,code)) return 'device';
    const s=env.SETUP_CODE; if(s&&s.length>=16&&same(s,code)&&(await db.get('_auth','setup'))?.used!==h(s)) return 'setup';
    await db.set('_auth','fails',{n:(recent?f.n:0)+1,at:Date.now()}); throw bad('Código no válido o ya usado.',403);
  };
  const spend=async k=>{if(k==='device')await db.drop('_auth','device');if(k==='setup')await db.set('_auth','setup',{used:h(env.SETUP_CODE)});await db.drop('_auth','fails')};
  return {
    async session(req){const t=sid(req);if(!t) return false;const s=await db.get('_sessions',h(t));return !!s&&s.exp>Date.now()},
    async logout(req,all){const t=sid(req);if(all) for(const s of await db.list('_sessions')) await db.drop('_sessions',s.id);else if(t) await db.drop('_sessions',h(t));return cookie('',0)},
    async registerOptions(authed,code){
      if(!authed) await codeKind(String(code||''));
      const keys=await db.list('_passkeys'), o=await generateRegistrationOptions({rpName:'Executive OS',rpID:rp,userName:'Executive OS',userID:new Uint8Array(createHash('sha256').update('owner').digest()),attestationType:'none',excludeCredentials:keys.map(k=>({id:k.id,transports:k.transports})),authenticatorSelection:{residentKey:'required',userVerification:'required'}});
      return {options:o,cid:await challenge('reg',o.challenge)};
    },
    async register(authed,{code,cid,response,name}){
      const c=await useChallenge('reg',cid), kind=authed?null:await codeKind(String(code||''));
      const v=await verifyRegistrationResponse({response,expectedChallenge:c,expectedOrigin:origin,expectedRPID:rp,requireUserVerification:true}); if(!v.verified) throw bad('No se pudo verificar el dispositivo.',403);
      const k=v.registrationInfo.credential; await db.set('_passkeys',k.id,{key:Buffer.from(k.publicKey).toString('base64url'),counter:k.counter,transports:k.transports||[],name:String(name||'Dispositivo').slice(0,60),at:new Date().toISOString()});
      if(kind) await spend(kind); return open();
    },
    async loginOptions(){const o=await generateAuthenticationOptions({rpID:rp,userVerification:'required'});return {options:o,cid:await challenge('auth',o.challenge)}},
    async login({cid,response}){
      const c=await useChallenge('auth',cid), id=String(response?.id||''), k=await db.get('_passkeys',id); if(!k) throw bad('Este dispositivo no está autorizado.',403);
      const v=await verifyAuthenticationResponse({response,expectedChallenge:c,expectedOrigin:origin,expectedRPID:rp,requireUserVerification:true,credential:{id,publicKey:new Uint8Array(Buffer.from(k.key,'base64url')),counter:k.counter,transports:k.transports}}); if(!v.verified) throw bad('No se pudo verificar el acceso.',403);
      await db.set('_passkeys',id,{...k,counter:v.authenticationInfo.newCounter,last:new Date().toISOString()}); return open();
    },
    devices:async()=>(await db.list('_passkeys')).map(({id,name,at,last})=>({id,name,at,last})),
    async removeDevice(id){if((await db.list('_passkeys')).length<2) throw bad('Es tu único dispositivo: añade otro antes de quitarlo.');await db.drop('_passkeys',String(id));for(const s of await db.list('_sessions')) await db.drop('_sessions',s.id)},
    async deviceCode(){const code=randomBytes(6).toString('hex').toUpperCase();await db.set('_auth','device',{code,exp:Date.now()+10*MIN});return code},
    async tidy(){for(const c of ['_sessions','_challenges','_oauth']) for(const x of await db.list(c)) if(x.exp<Date.now()) await db.drop(c,x.id)},
    cronOk:req=>!!env.CRON_SECRET&&env.CRON_SECRET.length>=16&&same(req.headers.get('authorization')||'','Bearer '+env.CRON_SECRET),
    newState:async()=>{const s=tok();await db.set('_oauth',s,{exp:Date.now()+10*MIN});return s},
    useState:async s=>{const r=s&&await db.take('_oauth',String(s));return !!r&&r.exp>Date.now()},
  };
}
