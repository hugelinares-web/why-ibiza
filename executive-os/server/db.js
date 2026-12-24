// Almacén de documentos sobre Postgres. Cada documento se cifra (AES-256-GCM) antes de guardarse: el proveedor de la base solo ve ids, fechas y tamaños.
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
export const COLLECTIONS=['people','orgs','deals','projects','tasks','links','goals','reviews','events','packs','overrides','meta','log','backups'];
const ID=/^[\w\-.~:@+]{1,200}$/;
export const bad=(m,s=400)=>Object.assign(Error(m),{status:s});
export function cipher(hex){
  if(!/^[0-9a-f]{64}$/i.test(hex||'')) throw bad('Falta DATA_KEY: 64 caracteres hexadecimales',500);
  const key=Buffer.from(hex,'hex');
  return {
    seal(aad,o){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);c.setAAD(Buffer.from(aad));const b=Buffer.concat([c.update(JSON.stringify(o),'utf8'),c.final()]);return Buffer.concat([iv,c.getAuthTag(),b]).toString('base64')},
    open(aad,s){const b=Buffer.from(s,'base64'),d=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));d.setAAD(Buffer.from(aad));d.setAuthTag(b.subarray(12,28));return JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]).toString('utf8'))},
  };
}
// tx(f): ejecuta f(query) dentro de una transacción
export function makeStore(tx,key){
  const {seal,open}=cipher(key); let ready;
  const init=()=>ready??=tx(async q=>{
    await q('select pg_advisory_xact_lock(7101)');
    await q('create table if not exists docs(coll text not null,id text not null,rev bigint not null,data text,updated_at timestamptz not null default now(),primary key(coll,id))');
    await q('create index if not exists docs_rev on docs(rev)'); await q('create sequence if not exists docs_seq');
  }).catch(e=>{ready=null;throw e});
  const T=async f=>{await init();return tx(f)};
  const row=(r)=>r&&r.data!=null?open(r.coll+'/'+r.id,r.data):null;
  const put=(q,c,i,d)=>q(`insert into docs(coll,id,rev,data) values($1,$2,nextval('docs_seq'),$3) on conflict(coll,id) do update set rev=excluded.rev,data=excluded.data,updated_at=now()`,[c,i,d===null?null:seal(c+'/'+i,d)]);
  const lock=q=>q('select pg_advisory_xact_lock(7102)'); // orden de escritura = orden de revisión
  return {
    get:(c,i)=>T(async q=>row((await q('select * from docs where coll=$1 and id=$2',[c,i])).rows[0])),
    set:(c,i,d)=>T(async q=>{await lock(q);await put(q,c,i,d)}),
    // Lee y borra en un paso: para retos y códigos de un solo uso
    take:(c,i)=>T(async q=>{const r=(await q('delete from docs where coll=$1 and id=$2 returning *',[c,i])).rows[0];return row(r)}),
    drop:(c,i)=>T(q=>q('delete from docs where coll=$1 and id=$2',[c,i])),
    list:c=>T(async q=>(await q('select * from docs where coll=$1 and data is not null order by id',[c])).rows.map(r=>({id:r.id,...row(r)}))),
    async since(rev){return T(async q=>{const l=(await q('select * from docs where coll=any($1) and rev>$2 order by rev',[COLLECTIONS,rev])).rows;return {rev:l.length?Number(l.at(-1).rev):rev,docs:l.map(r=>[r.coll,r.id,row(r)])}})},
    async write(ops){
      if(!Array.isArray(ops)||!ops.length||ops.length>50) throw bad('Entre 1 y 50 operaciones');
      for(const o of ops){ if(!COLLECTIONS.includes(o.coll)||!ID.test(o.id||'')) throw bad('Ruta no válida'); if(!['set','update','delete'].includes(o.op)) throw bad('Operación no válida'); if(o.op!=='delete'&&(!o.data||typeof o.data!=='object'||Array.isArray(o.data))) throw bad('Documento no válido'); }
      await T(async q=>{await lock(q); for(const o of ops){ let d=o.op==='delete'?null:o.data; if(o.op==='update'){const cur=row((await q('select * from docs where coll=$1 and id=$2',[o.coll,o.id])).rows[0]);if(!cur) throw bad('El registro no existe',404);d={...cur,...d}} await put(q,o.coll,o.id,d); }});
    },
  };
}
export async function pgTx(url){
  const {default:pg}=await import('pg'); const pool=new pg.Pool({connectionString:url,max:3,idleTimeoutMillis:10000});
  return async f=>{const c=await pool.connect();try{await c.query('begin');const r=await f((s,p)=>c.query(s,p));await c.query('commit');return r}catch(e){await c.query('rollback').catch(()=>{});throw e}finally{c.release()}};
}
