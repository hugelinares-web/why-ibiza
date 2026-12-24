// Sincronización diaria: ejecuta en el servidor el mismo código que el botón «Sincronizar».
import {boot,S,compute} from '../app/store.js'; import {sync} from '../app/sync.js'; import {makeDb} from '../app/bridge.js';
let db=null, running=null;
export const runSync=(store,sources,ai)=>running??=(async()=>{
  const have=(await sources.list()).length; if(!have) throw Object.assign(Error('No hay fuentes conectadas'),{status:409});
  if(!db){ db=makeDb({load:r=>store.since(r),write:o=>store.write(o)});
    globalThis.claude={use:async n=>({db,mcp:{listTools:async()=>({servers:await sources.list()}),callTool:(_,t,i)=>sources.call(t,i)},sample:{json:p=>ai.json(p)}})[n]??null};
    await boot({visit:false}); for(let i=0;i<300&&!S.ready;i++) await new Promise(r=>setTimeout(r,50)); if(!S.ready){db=null;throw Error('La base no responde')} }
  else await db.refresh();
  compute(); return sync(()=>{},{deep:true,by:'diaria'});
})().finally(()=>{running=null});
