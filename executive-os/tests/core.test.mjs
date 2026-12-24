import test from 'node:test'; import assert from 'node:assert/strict';
import * as K from '../app/core.js'; import {cityXY,cityKey,countryKey} from '../app/geo.js';
const T='2030-05-10';
const raw=()=>({people:[{id:'ana',name:'Ana',emails:['ana@x.test'],impPersonal:5,impPro:0,lastContact:'2030-03-01',orgs:['o1']},{id:'ana-2',name:'Ana B.',phones:['+1'],lastContact:'2030-05-01'},{id:'ben',name:'Ben',impPro:2,lastContact:'2030-05-09',orgs:['o1']},{id:'cy',name:'Cy'},{id:'di',name:'Di'}],
 orgs:[{id:'o1',name:'Org Uno'}],deals:[{id:'d1',name:'Deal Uno',status:'activo',lastActivity:'2030-03-01',parties:[{p:'ana-2',role:'decisor'}],size:{amount:5e6,currency:'USD'},revenue:{amount:1e5,currency:'EUR'}}],projects:[],
 tasks:[{id:'t1',title:'Decidir',kind:'decision',owner:'hugo',priority:1,due:'2030-05-10',project:'d1',status:'open'},{id:'t2',title:'Otra del deal',kind:'accion',priority:1,project:'d1',status:'open'},{id:'t3',title:'Leer',kind:'accion',priority:3,status:'open'},{id:'t4',title:'Hecha',kind:'accion',priority:1,status:'done'},{id:'t5',title:'Vieja',kind:'accion',priority:2,due:'2030-01-01',status:'open'}],
 links:[{id:'l1',a:'ana-2',b:'cy',level:'documentada',kind:'presentó'},{id:'l2',a:'cy',b:'di',level:'inferida',kind:'trabajo'}]});
const ctx=(db)=>({db,today:T,items:new Map([['m1',{s:'outlook',ref:'x',d:T}]])});
test('las correcciones manuales ganan siempre y los borrados no resucitan',()=>{
  const db=K.effective(raw(),{'people--ana':{fields:{impPersonal:2}},'people--di':{deleted:true}});
  assert.equal(db.people.get('ana').impPersonal,2); assert.deepEqual(db.people.get('ana')._locked,['impPersonal']); assert.equal(db.people.has('di'),false);
});
test('fusionar duplicados une datos y reescribe referencias',()=>{
  const db=K.effective(raw(),{'people--ana-2':{mergedInto:'ana'}}); const a=db.people.get('ana');
  assert.ok(a.phones.includes('+1')&&a.aliases.includes('Ana B.')); assert.equal(a.lastContact,'2030-05-01');
  assert.equal(db.deals.get('d1').parties[0].p,'ana'); assert.equal(db.links.get('l1').a,'ana'); assert.equal(K.related(db,'ana').deals.length,1);
});
test('tres prioridades: una por asunto, sin tareas hechas, con explicación',()=>{
  const r=K.topPriorities(K.effective(raw(),{}),T); assert.equal(r[0].t.id,'t1'); assert.match(r[0].why,/vence hoy/);
  assert.ok(!r.some(x=>['t2','t4'].includes(x.t.id)));
});
test('deals: estancamiento, reactivación y divisas sin mezclar',()=>{
  const db=K.effective(raw(),{}), d=db.deals.get('d1'); assert.equal(K.dealHealth(d,T).level,'estancado'); assert.match(K.reactivation(d,db,T),/Depende de ti/);
  assert.deepEqual(K.sumBy([d],'size'),[['USD',5e6]]); assert.deepEqual(K.sumBy([d],'revenue'),[['EUR',1e5]]);
  assert.equal(K.dealHealth({status:'activo'},T).level,'sin datos');
});
test('cuidar relaciones depende de importancia, no de frecuencia',()=>{ const c=K.careList(K.effective(raw(),{}),T); assert.deepEqual(c.map(x=>x.p.id),['ana']); });
test('explorer separa ruta documentada de inferida; compartir empresa no es vínculo',()=>{
  const db=K.effective(raw(),{}); let r=K.connect(db,'ana-2','di'); assert.equal(r.documented,null); assert.deepEqual(r.any,['ana-2','cy','di']);
  r=K.connect(db,'ana','ben'); assert.equal(r.any,null); assert.deepEqual(r.sameOrg,['o1']);
});
test('triage: sin evidencia real se descarta; lo inferido va a revisión; lo bloqueado se respeta',()=>{
  const db=K.effective(raw(),{'deals--d1':{fields:{stage:'cierre'}}});
  const r=K.triage({changes:[{coll:'tasks',id:'t1',fields:{status:'done'},certainty:'hecho',ev:['m1']},{coll:'tasks',id:'t3',fields:{status:'done'},certainty:'inferencia',ev:['m1']},{coll:'tasks',id:'t2',fields:{status:'done'},certainty:'hecho',ev:['falso']},{coll:'deals',id:'d1',fields:{stage:'interés'},certainty:'hecho',ev:['m1']},{coll:'people',id:'ana',fields:{impPersonal:0},certainty:'hecho',ev:['m1']}],
    new:[{coll:'tasks',fields:{title:'Enviar informe',project:'nope',owner:'fantasma'},certainty:'hecho',ev:['m1']},{coll:'people',fields:{name:'Ana'},ev:['m1']},{coll:'deals',fields:{name:'Nueva'},ev:['m1']},{coll:'overrides',fields:{name:'z'},ev:['m1']}]},ctx(db));
  assert.deepEqual(r.auto.map(x=>x.id),['t1','enviar-informe-300510']); assert.equal(r.auto[1].fields.kind,'inbox'); assert.equal(r.auto[1].fields.owner,undefined); assert.equal(r.auto[1].fields.project,undefined);
  assert.deepEqual(r.review.map(x=>x.type),['actualización','oportunidad']); assert.equal(r.dropped,5);
});
test('búsqueda por persona, empresa y ciudad; geografía bilingüe',()=>{
  const db=K.effective(raw(),{}); assert.equal(K.search(db,'ana')[0].d.id,'ana'); assert.ok(K.search(db,'org uno',['people']).length===2);
  assert.equal(cityKey('London'),cityKey('Londres')); assert.ok(cityXY('Nueva York')); assert.equal(countryKey('España'),countryKey('Spain'));
});
