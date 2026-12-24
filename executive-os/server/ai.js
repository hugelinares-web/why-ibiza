// Modelo de Claude. La clave vive solo en el servidor. ANTHROPIC_MODEL elige el modelo.
import Anthropic from '@anthropic-ai/sdk'; import {bad} from './db.js';
const OPT={betas:['server-side-fallback-2026-07-01'],fallbacks:'default'};
export function makeAi(env,client){
  const C=()=>{if(client) return client;if(!env.ANTHROPIC_API_KEY||!env.ANTHROPIC_MODEL) throw bad('El asistente no está configurado: faltan ANTHROPIC_API_KEY y ANTHROPIC_MODEL',501);return client=new Anthropic({apiKey:env.ANTHROPIC_API_KEY})};
  const why=e=>e instanceof Anthropic.RateLimitError?'Límite de uso alcanzado, prueba en unos minutos':e instanceof Anthropic.AuthenticationError?'La clave de Claude no es válida':e instanceof Anthropic.APIConnectionError?'No hay conexión con Claude':e instanceof Anthropic.APIError?`Error de Claude ${e.status||''}`.trim():e.message;
  const req=b=>({model:env.ANTHROPIC_MODEL,max_tokens:32000,output_config:{effort:'medium'},cache_control:{type:'ephemeral'},...OPT,...b});
  return {
    // Una vuelta del asistente en NDJSON: {text} mientras escribe y {message} al final. Las herramientas las ejecuta la app.
    turn(messages,tools,signal){ const c=C(); if(!Array.isArray(messages)||!messages.length) throw bad('Faltan mensajes'); const enc=new TextEncoder();
      return new ReadableStream({async start(k){const out=o=>{try{k.enqueue(enc.encode(JSON.stringify(o)+'\n'))}catch{}};try{const s=c.beta.messages.stream(req({messages,...(tools?.length?{tools}:{})}),{signal});s.on('text',t=>out({text:t}));const m=await s.finalMessage();out({message:{content:m.content,stop_reason:m.stop_reason}})}catch(e){out({error:why(e)})}try{k.close()}catch{}}}); },
    async json(prompt){ let m; try{m=await C().beta.messages.stream(req({messages:[{role:'user',content:prompt+'\n\nResponde únicamente con el objeto JSON.'}]})).finalMessage()}catch(e){throw e.status===501?e:Object.assign(Error(why(e)),{status:502})}
      if(m.stop_reason!=='end_turn') throw bad('Análisis incompleto ('+m.stop_reason+')',502); const t=m.content.filter(b=>b.type==='text').map(b=>b.text).join(''), a=t.indexOf('{'), z=t.lastIndexOf('}'); try{return JSON.parse(t.slice(a,z+1))}catch{throw bad('El análisis no ha devuelto datos válidos',502)} },
  };
}
