const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function load(file,mocks={},globals={}){const module={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,jsx:ts.JsxEmit.ReactJSX}}).outputText,
  {module,exports:module.exports,Date,...globals,require(name){if(!(name in mocks))throw Error(name);return mocks[name];}});return module.exports;}
const model=load('src/models/HomeReservations.ts');
const now=new Date(2026,10,13,12).getTime();
const local=(id=7,hour='13:00:00')=>({id,status:'upcoming',date:'2026-11-13',start_time:hour,end_time:'15:00:00',charger:{station:{name:'Local '+id},connector_type:'Type 2'}});
const partner=(id='7',start=12.5,end=14)=>({id,status:'scheduled',station:{name:'Partner '+id},connector:'CCS2',
  starts_at:new Date(2026,10,13,0,Math.round(start*60)).toISOString(),ends_at:new Date(2026,10,13,0,Math.round(end*60)).toISOString()});
const flush=()=>new Promise(resolve=>setImmediate(resolve));

test('Home combines local and partner bookings in time order with distinct identities',()=>{
  const rows=model.upcomingHomeReservations([local()],[partner(),partner('active',11.5,12.25),partner('later',16,17)],now);
  assert.equal(rows.length,3);assert.equal(rows[0].id,'active');assert.equal(rows[0].active,true);
  assert.equal(rows[1].key,'ocpi:7');assert.equal(rows[2].key,'local:7');
  assert.equal(rows[1].active,false);assert.equal(rows[2].name,'Local 7');
});

test('Home hides cancelled, finished, past and invalid reservations without confusing UTC dates',()=>{
  const good={...local(),date:new Date(2026,10,13).toISOString()};
  const rows=model.upcomingHomeReservations([good,{...local(8),status:'cancelled'},{...local(9),status:'ongoing'},
    {...local(10),date:'2026-02-30'},{...local(11),start_time:'24:00:00'},{...local(12),end_time:'11:00:00'},null],
    [{...partner('cancelled'),status:'cancelled'},{...partner('finished'),status:'finished'},partner('past',9,10),{...partner('broken'),starts_at:'invalid'}],now);
  assert.equal(rows.length,1);assert.equal(rows[0].id,'7');assert.equal(rows[0].startsAt,new Date(2026,10,13,13).getTime());
});

function hooks(){const slots=[],effects=[];let cursor,effectCursor;return{begin(){cursor=effectCursor=0;},close(){effects.forEach(e=>e.cleanup?.());},api:{
  useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],value=>{slots[i]=typeof value==='function'?value(slots[i]):value;}];},
  useRef(initial){const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i];},
  useCallback(fn,deps){const i=cursor++;if(!(i in slots)||deps.some((value,j)=>value!==slots[i].deps[j]))slots[i]={fn,deps};return slots[i].fn;},
  useEffect(fn,deps){const i=effectCursor++,old=effects[i];if(!old||deps.some((value,j)=>value!==old.deps[j])){old?.cleanup?.();effects[i]={deps,cleanup:fn()};}},
}};}
function home(){const h=hooks(),reads=[],pushes=[],timers=new Map();let owner='A',focused=true,refreshes=0,timerId=0,serverTime=now;
  const users={A:{id:'A'},B:{id:'B'}};
  const partnerState={rows:[partner()],loading:false,error:'',refresh(){refreshes++;}};
  const demoState={session:null,loading:false,error:''};
  const feature=load('src/viewModels/useHomeViewModel.tsx',{
    react:h.api,'expo-router':{router:{push:value=>pushes.push(value)}},'@react-navigation/native':{useIsFocused:()=>focused},
    '~/context/AuthContext':{useAuth:()=>({user:owner?users[owner]:null,token:owner})},
    '~/api/client':{apiNow:()=>serverTime,get:path=>new Promise((resolve,reject)=>reads.push({path,resolve,reject}))},
    './useOngoingDemoSession':{useOngoingDemoSession:()=>demoState},
    './useHomeChargingStop':{useHomeChargingStop:()=>({stop(){},stopping:null,error:''})},'react-native':{Alert:{alert(){}},AppState:{currentState:'active'}},
    './useChargingDashboard':{useChargingDashboard:()=>({})},'./usePartnerReservations':{usePartnerReservations:()=>partnerState},
    '../services/BookmarkService':{BookmarkService:{destination:bookmark=>({pathname:'/partnerCharger',params:{station:bookmark.partner_station.id}})}},
  },{setTimeout:fn=>{timers.set(++timerId,fn);return timerId;},clearTimeout:id=>timers.delete(id)});
  return{reads,pushes,partnerState,demoState,close:h.close,render(){h.begin();return feature.useHomeViewModel();},
    owner(value){owner=value;},focus(value){focused=value;},time(value){serverTime=value;},tick(){for(const[id,fn]of[...timers]){timers.delete(id);fn();}},get refreshes(){return refreshes;}};
}

test('local Home timer uses server time, preserves elapsed time and freezes a finished session',async()=>{
  const h=home();try{
    h.render();h.reads[0].resolve({data:[]});h.reads[1].resolve({data:{data:[]}});
    const start=new Date(now).toISOString();
    h.reads[2].resolve({data:{success:true,data:{id:55,status:'active',start_time:start}}});await flush();
    assert.equal(h.render().getSessionDuration(),'00:00m');
    h.time(now+125000);assert.equal(h.render().getSessionDuration(),'00:02m');
    h.time(now-1000);assert.equal(h.render().getSessionDuration(),'00:00m','never show negative elapsed time');
    h.time(now+3600000);h.tick();
    h.reads[3].resolve({data:{success:true,data:{id:55,status:'completed',start_time:start,end_time:new Date(now+125000).toISOString()}}});await flush();
    assert.equal(h.render().getSessionDuration(),'00:02m');
  }finally{h.close();}
});
test('Home opens the bill once when the provider automatically completes the current charging session',()=>{
  const h=home();try{
    h.render();h.demoState.session={id:'auto-stop',status:'active'};h.render();
    assert.equal(h.pushes.length,0);
    h.demoState.session={id:'auto-stop',status:'completed'};h.render();h.render();
    assert.equal(h.pushes.length,1);assert.equal(h.pushes[0].pathname,'/demoCheckout');
    assert.equal(h.pushes[0].params.id,'auto-stop');
    h.focus(false);h.demoState.session={id:'background',status:'completed'};h.render();
    assert.equal(h.pushes.length,1);
  }finally{h.close();}
});
function resolveSources(h,offset,bookmarks=[{id:1,source:'ocpi',partner_station:{id:'partner-location'}}],locals=[local()]){
  h.reads[offset].resolve({data:bookmarks});h.reads[offset+1].resolve({data:{data:locals}});h.reads[offset+2].resolve({data:{success:false}});
}

test('an unavailable local charging endpoint cannot block saved bookmarks and reservations on Home',async()=>{
  const h=home();try{
    h.render();assert.equal(h.reads.length,3);
    h.reads[0].resolve({data:[{id:1,source:'ocpi',partner_station:{id:'partner-location'}}]});
    h.reads[1].resolve({data:{data:[local()]}});h.reads[2].reject(Error('Unavailable'));await flush();
    const state=h.render();assert.equal(state.bookmarks.length,1);assert.equal(state.reservations.length,1);
    assert.equal(state.partnerReservations.length,1);assert.match(state.localSessionError,/local charging/);assert.equal(state.isLoading,false);
    state.navigateBookmarked(state.bookmarks[0]);assert.equal(h.pushes[0].pathname,'/partnerCharger');
    state.navigatePartnerReservation('booking-id');assert.equal(h.pushes[1].params.bookingId,'booking-id');
  }finally{h.close();}
});

test('Home refreshes local charging progress and ignores a pending reading after an account change',async()=>{
  const h=home();try{
    h.render();h.reads[0].resolve({data:[]});h.reads[1].resolve({data:{data:[]}});
    h.reads[2].resolve({data:{success:true,data:{id:55,charging_percentage:30}}});await flush();h.render();
    h.tick();assert.equal(h.reads[3].path,'/charging-sessions/active');
    h.reads[3].resolve({data:{success:true,data:{id:55,charging_percentage:31}}});await flush();
    assert.equal(h.render().activeSession.charging_percentage,31);
    h.tick();h.owner('B');h.render();
    h.reads[4].resolve({data:{success:true,data:{id:55,charging_percentage:32}}});await flush();
    assert.equal(h.render().activeSession,null);
  }finally{h.close();}
});

test('a local automatic stop opens the completed session bill after it disappears from the active endpoint',async()=>{
  const h=home();try{
    h.render();h.reads[0].resolve({data:[]});h.reads[1].resolve({data:{data:[]}});
    h.reads[2].resolve({data:{success:true,data:{id:55,status:'active'}}});await flush();h.render();
    h.tick();h.reads[3].resolve({data:{success:false}});await flush();
    assert.equal(h.reads[4].path,'/sessions/55');
    h.reads[4].resolve({data:{id:55,status:'completed',payment_status:'pending'}});await flush();h.render();
    assert.equal(h.pushes[0].pathname,'/summary');assert.equal(h.pushes[0].params.sessionId,'55');
  }finally{h.close();}
});

test('partial Home outages retain same-account data while refresh includes partner reservations',async()=>{
  const h=home();try{
    h.render();resolveSources(h,0);await flush();h.render().onRefresh();assert.equal(h.refreshes,1);
    h.reads[3].reject(Error('Bookmarks offline'));h.reads[4].resolve({data:{data:[local(9)]}});h.reads[5].resolve({data:{success:false}});await flush();
    const state=h.render();assert.equal(state.bookmarks[0].id,1);assert.match(state.bookmarksError,/refresh bookmarks/);
    assert.equal(state.reservations[0].id,9);assert.equal(state.refreshing,false);
  }finally{h.close();}
});

test('Home refreshes on return and never reuses private data when an account changes or a screen closes',async()=>{
  const h=home();try{
    h.render();resolveSources(h,0);await flush();h.focus(false);h.render();h.focus(true);h.render();assert.equal(h.reads.length,6);
    h.owner('B');assert.equal(h.render().bookmarks.length,0);
    resolveSources(h,3,[{id:99,source:'ocpi'}]);await flush();assert.equal(h.render().bookmarks.length,0);
    h.reads[6].reject(Error('Offline'));h.reads[7].reject(Error('Offline'));h.reads[8].reject(Error('Offline'));await flush();
    assert.equal(h.render().bookmarks.length,0);assert.equal(h.render().reservations.length,0);
    h.focus(false);h.render();const before=h.reads.length;h.render().onRefresh();assert.equal(h.reads.length,before);
  }finally{h.close();}
});

test('reservation preview buttons use the correct source and keep incomplete loading distinct from empty',()=>{
  const fixed=load('src/models/HomeReservations.ts');const clicks=[];
  const jsx=(type,props)=>({type,props});
  const component=load('src/components/List/HomeReservationList.tsx',{
    react:{},'react/jsx-runtime':{jsx,jsxs:jsx},'react-native':{ActivityIndicator:'Spinner',Pressable:'Button',Text:'Text',View:'View'},
    '../../models/HomeReservations':{upcomingHomeReservations:(local,partners)=>fixed.upcomingHomeReservations(local,partners,now)},
  }).default;
  const tree=component({local:[local()],partner:[partner()],onLocal:id=>clicks.push('local:'+id),onPartner:id=>clicks.push('ocpi:'+id)});
  for(const button of tree.props.children)button.props.onPress();
  assert.deepEqual(clicks,['ocpi:7','local:7']);
  assert.match(JSON.stringify(component({local:[],partner:[],loading:true})),/Loading reservations/);
  assert.doesNotMatch(JSON.stringify(component({local:[],partner:[],incomplete:true})),/No upcoming/);
});
