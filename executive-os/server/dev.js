// npm run dev: usa DATABASE_URL si existe; si no, una base local en .data/
import {serve} from './http.js'; import {makeApp} from './app.js'; import {randomBytes} from 'node:crypto'; import {mkdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
process.env.TZ=process.env.APP_TZ||'Asia/Dubai'; const dir=new URL('../.data/',import.meta.url).pathname; mkdirSync(dir,{recursive:true}); const kf=dir+'dev.json';
if(!existsSync(kf)) writeFileSync(kf,JSON.stringify({DATA_KEY:randomBytes(32).toString('hex'),SETUP_CODE:randomBytes(10).toString('hex')}),{mode:0o600});
const port=+process.env.PORT||3000, origin='http://localhost:'+port, env={APP_URL:origin,...JSON.parse(readFileSync(kf)),...process.env}; let over={};
if(!env.DATABASE_URL){const {PGlite}=await import('@electric-sql/pglite');const g=new PGlite(dir+'pg');over.tx=f=>g.transaction(t=>f((s,p)=>t.query(s,p)))}
const h=await makeApp(env,over); serve(h,()=>origin).listen(port,()=>console.log(`${origin}  código de alta: ${env.SETUP_CODE}`));
