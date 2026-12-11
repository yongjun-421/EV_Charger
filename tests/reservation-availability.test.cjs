const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function load(file,mocks,extra={}){const module={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText,
  {module,exports:module.exports,...extra,require:name=>{if(name in mocks)return mocks[name];throw Error(name);}});return module.exports;}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('availability uses the source-specific member endpoint and rejects mismatched, duplicate or malformed charger identities',async()=>{
  const calls=[];let data={location_id:'station',reserved_connector_ids:['a'.repeat(64)]};
  const api=load('src/services/ReservationAvailabilityService.ts',{'../api/client':{get:async(...args)=>{calls.push(args);return{data:{data}};}}});
  assert.equal((await api.getReservationAvailability('station'))[0],'a'.repeat(64));assert.equal(calls[0][0],'/roaming/reservations/availability');
  for(const bad of [{location_id:'other',reserved_connector_ids:[]},{location_id:'station',reserved_connector_ids:['wrong']},{location_id:'station',reserved_connector_ids:['a'.repeat(64),'a'.repeat(64)]}]){
    data=bad;await assert.rejects(api.getReservationAvailability('station'),/Invalid reservation availability/);
  }
  data={location_id:'7',reserved_connector_ids:['12']};assert.equal((await api.getReservationAvailability('7','local'))[0],'12');assert.equal(calls.at(-1)[0],'/reservations/availability');
});
function harness(){const states=[],effects=[],requests=[],timers=new Map();let cursor,effectCursor,timer=0,listener;
  const app={currentState:'active',addEventListener:(_event,fn)=>{listener=fn;return{remove(){}};}};
  const feature=load('src/viewModels/useReservationAvailability.ts',{
    react:{useState(initial){const i=cursor++;if(!(i in states))states[i]=initial;return[states[i],value=>{states[i]=typeof value==='function'?value(states[i]):value;}];},
      useEffect(fn,deps){const i=effectCursor++,old=effects[i];if(!old||deps.some((v,j)=>v!==old.deps[j])){old?.cleanup?.();effects[i]={deps,cleanup:fn()};}}},
    'react-native':{AppState:app},'../services/ReservationAvailabilityService':{getReservationAvailability:()=>new Promise((resolve,reject)=>requests.push({resolve,reject}))},
  },{setTimeout:fn=>{timers.set(++timer,fn);return timer;},clearTimeout:id=>timers.delete(id)});
  return{requests,timers,render(owner='A',focused=true){cursor=effectCursor=0;return feature.useReservationAvailability(owner,'location',focused);},
    tick(){const[id,fn]=timers.entries().next().value;timers.delete(id);fn();},background(){app.currentState='background';listener('background');},close(){effects.forEach(e=>e.cleanup?.());}};
}
test('live availability retains a reservation on outages and releases it after a fresh cancellation or expiry response',async()=>{
  const h=harness();try{assert.equal(h.render().loading,true);h.requests[0].resolve(['bay']);await flush();assert.equal(h.render().isReserved('bay'),true);
    h.tick();h.requests[1].reject(Error('offline'));await flush();assert.equal(h.render().isReserved('bay'),true);assert.match(h.render().error,/Could not check/);
    h.tick();h.requests[2].resolve([]);await flush();assert.equal(h.render().isReserved('bay'),false);assert.equal(h.render().error,'');
  }finally{h.close();}
});
test('availability polling stops on blur/background and ignores late data after account switches',async()=>{
  const h=harness();try{h.render();h.render('B');h.requests[0].resolve(['private-old']);await flush();assert.equal(h.render('B').isReserved('private-old'),false);
    h.requests[1].resolve(['new']);await flush();h.render('B',false);assert.equal(h.timers.size,0);h.render('B');assert.equal(h.requests.length,3);
    h.background();h.render('B');h.requests[2].resolve([]);await flush();assert.equal(h.render('B').isReserved('new'),true);assert.equal(h.timers.size,0);
  }finally{h.close();}
});
