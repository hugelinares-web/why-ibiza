// API privada. Todo exige sesión salvo el acceso con passkey, el retorno de Microsoft (estado de un solo uso) y la tarea diaria (secreto).
import {makeStore,pgTx,bad} from './db.js'; import {makeAuth} from './auth.js'; import {makeSources} from './sources.js'; import {makeAi} from './ai.js'; import {runSync} from './sync.js';
const H={'cache-control':'no-store','x-content-type-options':'nosniff'}, json=(o,s=200,h={})=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json; charset=utf-8',...H,...h}});
const go=(to,h={})=>new Response(null,{status:303,headers:{location:to,...H,...h}});
export const originOf=env=>(env.APP_URL||(env.VERCEL_PROJECT_PRODUCTION_URL?'https://'+env.VERCEL_PROJECT_PRODUCTION_URL:'')).replace(/\/+$/,'');
export async function makeApp(env,over={}){
  const origin=originOf(env); if(!origin) throw Error('Falta APP_URL'); if(!over.tx&&!env.DATABASE_URL) throw Error('Falta DATABASE_URL');
  const db=makeStore(over.tx||await pgTx(env.DATABASE_URL),env.DATA_KEY), auth=makeAuth(db,env,origin), src=makeSources(db,env,origin,over), ai=makeAi(env,over.anthropic);
  const daily=async()=>{await auth.tidy();return runSync(db,src,ai)};
  return async req=>{
    const u=new URL(req.url), p=u.pathname.replace(/^\/api/,''), get=req.method==='GET';
    try{
      if(!get&&req.method!=='POST') throw bad('Método no permitido',405);
      if(!get&&req.headers.get('origin')!==origin) throw bad('Origen no permitido',403);
      if(get&&p==='/cron'){ if(!auth.cronOk(req)) throw bad('No autorizado',401); return json(await daily()); }
      if(get&&p==='/ms/callback'){ if(!await auth.useState(u.searchParams.get('state'))) throw bad('La conexión ha caducado. Vuelve a intentarlo desde Sistema.'); if(!u.searchParams.get('code')) return go('/?ms=cancelado#system'); await src.msFinish(u.searchParams.get('code')); return go('/?ms=ok#system'); }
      const ok=await auth.session(req); let b={};
      if(!get){ const t=await req.text(); if(t.length>4e6) throw bad('Demasiado grande',413); try{b=t?JSON.parse(t):{}}catch{throw bad('JSON no válido')} }
      if(get&&p==='/session') return json({ok,empty:!ok&&!(await auth.devices()).length});
      if(!get&&p==='/auth/register-options') return json(await auth.registerOptions(ok,b.code));
      if(!get&&p==='/auth/register') return json({ok:true},200,{'set-cookie':await auth.register(ok,b)});
      if(!get&&p==='/auth/login-options') return json(await auth.loginOptions());
      if(!get&&p==='/auth/login') return json({ok:true},200,{'set-cookie':await auth.login(b)});
      if(!ok) throw bad('Sesión caducada',401);
      if(get) switch(p){
        case '/db': { const r=Number(u.searchParams.get('since')||0); if(!Number.isSafeInteger(r)||r<0) throw bad('Revisión no válida'); return json(await db.since(r)); }
        case '/tools': return json({servers:await src.list()});
        case '/host': return json({...await src.status(),devices:await auth.devices(),daily:!!env.CRON_SECRET});
      } else switch(p){
        case '/db': await db.write(b.ops); return json({ok:true});
        case '/tool': return json(await src.call(String(b.tool),b.input));
        case '/ai': return new Response(ai.turn(b.messages,b.tools,req.signal),{headers:{'content-type':'application/x-ndjson; charset=utf-8',...H}});
        case '/ai/json': return json(await ai.json(String(b.prompt||'')));
        case '/ms/connect': return json({url:src.msUrl(await auth.newState())});
        case '/ms/disconnect': await src.msDrop(); return json({ok:true});
        case '/device/code': return json({code:await auth.deviceCode()});
        case '/device/remove': await auth.removeDevice(b.id); return json({ok:true},200,{'set-cookie':await auth.logout(req)});
        case '/logout': return json({ok:true},200,{'set-cookie':await auth.logout(req,!!b.all)});
      }
      throw bad('No existe',404);
    }catch(e){ const s=e.status||500; if(s===500) console.error('api',p,e.name,e.code||''); return json({error:s===500?'Error interno':e.message,code:e.code||null},s); } // nunca se registran contenidos
  };
}
let one; export const handle=async req=>{try{return await (await (one??=makeApp(process.env)))(req)}catch(e){one=null;console.error('arranque',e.message);return json({error:'Configuración incompleta del servidor'},500)}};
