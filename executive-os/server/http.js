// Servidor Node mínimo: archivos de app/ y la API. Sirve para desarrollo, pruebas o un servidor propio.
import {createServer} from 'node:http'; import {readFile} from 'node:fs/promises'; import {Readable} from 'node:stream'; import {readFileSync} from 'node:fs';
const T={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',json:'application/json',webmanifest:'application/manifest+json',png:'image/png',woff2:'font/woff2'}, root=new URL('../app/',import.meta.url);
const HD=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url))).headers[0].headers;
export const serve=(handler,origin)=>createServer(async(q,r)=>{ try{
  const p=new URL(q.url,origin()).pathname; for(const {key,value} of HD) r.setHeader(key,value);
  if(p.startsWith('/api/')){ const chunks=[]; for await(const c of q) chunks.push(c); const ac=new AbortController(); r.on('close',()=>ac.abort()); const x=await handler(new Request(origin()+q.url,{method:q.method,headers:q.headers,signal:ac.signal,...(chunks.length?{body:Buffer.concat(chunks)}:{})})); r.writeHead(x.status,Object.fromEntries(x.headers)); return x.body?Readable.fromWeb(x.body).on('error',()=>r.end()).pipe(r):r.end(); }
  const f=new URL('.'+(p==='/'?'/index.html':p),root); if(!f.href.startsWith(root.href)) throw 0; const b=await readFile(f); r.setHeader('content-type',T[f.pathname.split('.').pop()]||'application/octet-stream'); r.end(b);
}catch{r.statusCode=404;r.end()} });
