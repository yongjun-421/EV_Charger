const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), ts=require('typescript');
function load(file,mocks){const module={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,jsx:ts.JsxEmit.ReactJSX}}).outputText,
  {module,exports:module.exports,Date,require(name){if(!(name in mocks))throw Error(name);return mocks[name];}});return module.exports;}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const roaming=load('src/services/RoamingService.ts',{'../api/client':{}});
const locationId='12345678-1234-4234-8234-123456789abc', id='22345678-1234-4234-8234-123456789abc';
const station={id:locationId,name:'Simulated charger',operator:'Demo',address:'Road',latitude:3,longitude:101,connectors:[],is_simulated:true,stale:false,synced_at:null,warning:null};
const booking=()=>({id,location_id:locationId,connector_id:'a'.repeat(64),station,connector:'CCS2',starts_at:'2026-12-01T10:00:00+08:00',ends_at:'2026-12-01T11:00:00+08:00',status:'scheduled',is_simulated:true,can_edit:true,can_cancel:true});

test('partner reservation requests preserve times, identity, explicit updates and cancellation',async()=>{
  const calls=[];let row=booking();
  const client={get:async(...args)=>{calls.push(['get',...args]);return {data:args[0].endsWith(id)?{data:row}:{data:[row],has_more:false}};},
    post:async(...args)=>{calls.push(['post',...args]);return {data:{data:row}};},put:async(...args)=>{calls.push(['put',...args]);return {data:{data:row}};}};
  const service=load('src/services/PartnerReservationService.ts',{'../api/client':client,'./RoamingService':roaming}).PartnerReservationService;
  assert.equal((await service.list()).rows[0].id,id);assert.equal((await service.get(id)).id,id);
  const body={location_id:locationId,connector_id:row.connector_id,starts_at:row.starts_at,ends_at:row.ends_at};
  await service.save(body);assert.equal(calls.at(-1)[2].starts_at,'2026-12-01T10:00:00+08:00');
  await service.save(body,id);assert.equal(calls.at(-1)[0],'put');
  row={...row,status:'cancelled',can_edit:false,can_cancel:false};
  await service.cancel(id);assert.match(calls.at(-1)[1],/\/cancel$/);
});

test('mismatched bookings and malformed reservation replies cannot appear successful',async()=>{
  let row=booking();
  const client={get:async()=>({data:{data:row}}),post:async()=>({data:{data:row}})};
  const service=load('src/services/PartnerReservationService.ts',{'../api/client':client,'./RoamingService':roaming}).PartnerReservationService;
  for(const change of [{id:'wrong'},{location_id:'32345678-1234-4234-8234-123456789abc'},{is_simulated:false},{starts_at:123},{ends_at:'2026-12-01T09:00:00+08:00'}]){
    row={...booking(),...change};await assert.rejects(service.get(id));
  }
  row=booking();await assert.rejects(service.save({location_id:'other',starts_at:row.starts_at,ends_at:row.ends_at}));
  await assert.rejects(service.cancel(id),'a response that still says scheduled cannot confirm cancellation');
});
test('vehicle-based reservations submit no connector choice and verify the saved vehicle',async()=>{
  let sent, vehicleId=12;
  const service=load('src/services/PartnerReservationService.ts',{'../api/client':{post:async(_url,data)=>{sent=data;return{data:{data:{...booking(),vehicle_id:vehicleId,vehicle:'Test EV',license_plate:'TEST 123'}}};}},'./RoamingService':roaming}).PartnerReservationService;
  const data={location_id:locationId,vehicle_id:12,starts_at:booking().starts_at,ends_at:booking().ends_at};
  assert.equal((await service.save(data)).vehicle_id,12);assert.equal(sent.connector_id,undefined);
  vehicleId=13;await assert.rejects(service.save(data),/Invalid reservation/);
});

function hooks(){const slots=[],effects=[];let cursor,effectCursor;return {begin(){cursor=effectCursor=0;},close(){effects.forEach(e=>e.cleanup?.());},api:{
  useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],value=>{slots[i]=typeof value==='function'?value(slots[i]):value;}];},
  useCallback(fn,deps){const i=cursor++;if(!(i in slots)||deps.some((value,j)=>value!==slots[i].deps[j]))slots[i]={fn,deps};return slots[i].fn;},
  useRef(initial){const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i];},
  useEffect(fn,deps){const i=effectCursor++,old=effects[i];if(!old||deps.some((d,j)=>d!==old.deps[j])){old?.cleanup?.();effects[i]={deps,cleanup:fn()};}},
}};}
function harness(){const h=hooks(),reads=[],cancels=[];const feature=load('src/viewModels/usePartnerReservations.ts',{react:h.api,
  '../services/PartnerReservationService':{reservationError:()=> 'Refresh to confirm the booking change',PartnerReservationService:{
    list:page=>new Promise((resolve,reject)=>reads.push({page,resolve,reject})),cancel:bookingId=>new Promise((resolve,reject)=>cancels.push({id:bookingId,resolve,reject})),
  }}});return {reads,cancels,close:h.close,render(owner='A',focus=true){h.begin();return feature.usePartnerReservations(owner,focus);}};}

test('reservation list deduplicates pagination and retains rows during failed refresh',async()=>{
  const h=harness();try{
    h.render();h.reads[0].resolve({rows:[booking()],hasMore:true});await flush();
    const more=h.render().loadMore();h.reads[1].resolve({rows:[booking(),{...booking(),id:'other'}],hasMore:false});await more;
    assert.equal(h.render().rows.length,2);assert.equal(h.render().page,2);
    h.render().refresh();h.render();h.reads[2].reject(Error('Offline'));await flush();
    assert.equal(h.render().rows.length,2);assert.match(h.render().error,/Refresh/);
  }finally{h.close();}
});

test('cancelling requires one explicit request, preserves failed bookings and blocks stale account updates',async()=>{
  const h=harness();try{
    h.render();h.reads[0].resolve({rows:[booking()],hasMore:false});await flush();
    const first=h.render().cancel(id);await h.render().cancel(id);assert.equal(h.cancels.length,1);
    h.cancels[0].reject(Error('Offline'));await first;assert.equal(h.render().rows[0].status,'scheduled');
    const second=h.render().cancel(id);h.render('B');h.cancels[1].resolve({...booking(),status:'cancelled'});await second;
    assert.equal(h.render('B').rows.length,0);
    h.reads[1].resolve({rows:[booking()],hasMore:false});await flush();
    const third=h.render('B').cancel(id);h.cancels[2].resolve({...booking(),status:'cancelled'});await third;
    assert.equal(h.render('B').rows[0].status,'cancelled');
  }finally{h.close();}
});

test('hidden and signed-out reservation pages reject late results',async()=>{
  const h=harness();try{
    h.render();h.render('A',false);h.reads[0].resolve({rows:[booking()],hasMore:false});await flush();
    assert.equal(h.render('A',false).rows.length,0);h.render(null);assert.equal(h.render(null).rows.length,0);
  }finally{h.close();}
});

for(const [changeOwner,becomesReserved,editing] of [[true,false,false],[false,false,false],[false,true,false],[false,false,true]])test(editing?'editing a reservation keeps its booked connector and sends only changed times':becomesReserved?'a charger reserved while the form is open disables selection and submission':changeOwner?'future booking form submits the chosen type once and ignores success after an account switch':'booking saved shows a working Back to Home button',async()=>{
  const h=hooks(),writes=[],navigations=[];let owner='A',reserved=false;
  const jsx=(type,props)=>({type,props});
  const sharedMocks={react:h.api,'react/jsx-runtime':{jsx,jsxs:jsx},
    'react-native':{View:'View',Text:'Text',TouchableOpacity:'Button'},
    '@expo/vector-icons':{MaterialIcons:'Icon'},'expo-router':{router:{}},
    './ChargerDetailsStyles':{chargerDetailsStyles:{}},
  };
  const card=load('src/components/ChargerDetailsCard.tsx',sharedMocks).default;
  const prices=load('src/components/ChargerTariffPrices.tsx',sharedMocks).default;
  const timeFields=load('src/components/ReservationTimeFields.tsx',sharedMocks).default;
  const screen=load('app/schedulePartnerReservation.tsx',{
    '~/components/ChargerDetailsCard':{default:card,__esModule:true},
    '~/components/ChargerTariffPrices':{default:prices,__esModule:true},
    '~/components/ReservationTimeFields':{default:timeFields,__esModule:true},
    '~/components/ChargerDetailsStyles':{chargerDetailsStyles:{}},
    '@expo/vector-icons':{MaterialIcons:'Icon'},
    react:h.api,'react/jsx-runtime':{jsx,jsxs:jsx},
    'react-native':{ActivityIndicator:'Spinner',View:'View',Text:'Text',TouchableOpacity:'Button',ScrollView:'Scroll',Platform:{OS:'android'},
      AppState:{currentState:'active',addEventListener:()=>({remove(){}})}},
    '~/components/ReservationDateTimePicker':'Picker',
    'expo-router':{Stack:{Screen:'Header'},router:{replace:path=>navigations.push(path)},useLocalSearchParams:()=>editing?{id}:{locationId,stationName:'Test charger'}},
    '@react-navigation/native':{useIsFocused:()=>true},'react-native-safe-area-context':{useSafeAreaInsets:()=>({bottom:0})},
    '~/context/AuthContext':{useAuth:()=>({user:{id:owner},token:owner})},
    '~/viewModels/useReservationAvailability':{useReservationAvailability:()=>({loading:false,error:'',isReserved:()=>reserved,refresh(){}})},
    '~/viewModels/useTariffViewModel':{useTariffViewModel:()=>({location:{connectors:[{id:'a'.repeat(64),standard:'CCS2',label:'Arrival-CCS / 1',availability:'available',power_kw:50,
      tariffs:[{id:'DC',status:'active',currency:'MYR',elements:[{label:'Standard price',rates:[{type:'ENERGY',price:0.5},{type:'FLAT',price:1}]}]}]}]},loading:false})},
    '~/services/PartnerReservationService':{reservationError:()=> 'Could not confirm booking',PartnerReservationService:{
      get:async()=>booking(),
      save:(body,bookingId)=>new Promise(resolve=>writes.push({body,bookingId,resolve})),
    }},
  }).default;
  const expand=node=>{
    if(!node || typeof node!=='object')return node;
    if(Array.isArray(node))return node.map(expand);
    if(typeof node.type==='function')return expand(node.type(node.props));
    return {...node,props:{...node.props,children:expand(node.props?.children)}};
  };
  const render=()=>{h.begin();return expand(screen());};
  const find=(node,label=editing?'Save new time':'Reserve')=>{
    if(!node || typeof node!=='object')return null;
    if(node.type==='Button' && node.props.children?.props?.children===label)return node;
    for(const child of [node.props?.children].flat(Infinity)){const result=find(child,label);if(result)return result;}return null;
  };
  const radio=node=>{if(!node || typeof node!=='object')return null;if(node.props?.accessibilityRole==='radio')return node;for(const child of [node.props?.children].flat(Infinity)){const result=radio(child);if(result)return result;}return null;};
  const nodes=node=>!node || typeof node!=='object'?[]:Array.isArray(node)?node.flatMap(nodes):[node,...nodes(node.props?.children)];
  const selectTime=(label,value)=>{
    nodes(render()).find(node=>node.props?.accessibilityLabel===label).props.onPress();
    const picker=nodes(render()).find(node=>node.type==='Picker');
    picker.props.onChange({type:'set'},value);
  };
  try{
    render();
    if(editing)await flush();
    const initial=render(), text=JSON.stringify(initial);
    if(editing){
      assert.equal(nodes(initial).find(node=>node.type==='Header').props.options.title,'Edit reservation');
      assert.equal(nodes(initial).filter(node=>node.type==='Picker').length,0);
      assert.equal(radio(initial),null,'an existing booking keeps its original connector');
      assert.equal(find(initial).props.disabled,false);
      assert.doesNotMatch(text,/--:--/);
    }else{
    assert.equal(nodes(initial).find(node=>node.type==='Header').props.options.title,'Reservation');
    assert.equal(nodes(initial).filter(node=>node.type==='Text' && node.props.children==='--:--').length,2);
    assert.equal(find(initial).props.disabled,true);
    assert.doesNotMatch(text,/VehicleDropdown|Add vehicle|View partner reservations|Standard price|Arrival-CCS|Confirm simulated reservation|Same-day bookings/);
    assert.match(text,/Bay 1/);assert.match(text,/MYR 0.50 \/ kWh \+ MYR 1.00 \/ session/);
    assert.equal((text.match(/Prices exclude VAT\./g)||[]).length,1);
    radio(initial).props.onPress();
    }
    const chosen=new Date();chosen.setDate(chosen.getDate()+1);chosen.setHours(10,0,0,0);
    selectTime('Date',chosen);
    selectTime('Start time',chosen);
    if(!editing)assert.equal(find(render()).props.disabled,true,'both times must be selected');
    selectTime('End time',new Date(chosen.getTime()+3600000));
    nodes(render()).find(node=>node.props?.accessibilityLabel==='Start time').props.onPress();
    nodes(render()).find(node=>node.type==='Picker').props.onChange({type:'dismissed'},new Date());
    assert.equal(nodes(render()).some(node=>node.type==='Picker'),false,'Cancel closes the picker without replacing the chosen time');
    if(becomesReserved){reserved=true;const tree=render();assert.equal(radio(tree).props.disabled,true);assert.match(JSON.stringify(tree),/Reserved · unavailable until released/);const button=find(tree);assert.equal(button.props.disabled,true);button.props.onPress();assert.equal(writes.length,0);return;}
    const button=find(render());const pending=button.props.onPress();button.props.onPress();
    assert.equal(writes.length,1);assert.equal(writes[0].bookingId,editing?id:undefined);
    assert.equal(writes[0].body.location_id,editing?undefined:locationId);
    assert.equal(writes[0].body.connector_id,editing?undefined:'a'.repeat(64));assert.equal(writes[0].body.vehicle_id,undefined);
    assert.equal(writes[0].body.starts_at,chosen.toISOString());
    assert.ok(Date.parse(writes[0].body.starts_at)>Date.now());
    assert.equal(Date.parse(writes[0].body.ends_at)-Date.parse(writes[0].body.starts_at),3600000);
    if(changeOwner){owner='B';render();}writes[0].resolve(booking());await pending;await flush();
    if(changeOwner){const tree=render();assert.doesNotMatch(JSON.stringify(tree),/Booking saved/);assert.equal(nodes(tree).filter(node=>node.type==='Text' && node.props.children==='--:--').length,2);assert.equal(radio(tree).props.accessibilityState.checked,false);}
    else{find(render(),'Back to Home').props.onPress();assert.equal(navigations[0],'/(tabs)');}
  }finally{h.close();}
});

test('Home bookmarks cannot be overwritten by a previous account request',async()=>{
  const h=hooks(),reads=[];let owner='A';
  const users={A:{id:'A'},B:{id:'B'}};
  const feature=load('src/viewModels/useHomeViewModel.tsx',{
    react:h.api,'expo-router':{router:{}},'@react-navigation/native':{useIsFocused:()=>true},
    '~/context/AuthContext':{useAuth:()=>({user:users[owner],token:owner})},
    '~/api/client':{get:path=>path==='/charging-sessions/active'?Promise.resolve({data:{success:false}}):new Promise(resolve=>reads.push({path,resolve}))},
    './useOngoingDemoSession':{useOngoingDemoSession:()=>({session:null,loading:false,error:''})},
    './useHomeChargingStop':{useHomeChargingStop:()=>({stop(){},stopping:null,error:''})},'react-native':{Alert:{alert(){}},AppState:{currentState:'active'}},
    './useChargingDashboard':{useChargingDashboard:()=>({})},'../services/BookmarkService':{BookmarkService:{}},
    './usePartnerReservations':{usePartnerReservations:()=>({rows:[],loading:false,error:'',refresh(){}})},
  });
  const render=()=>{h.begin();return feature.useHomeViewModel();};
  try{
    render();owner='B';assert.equal(render().bookmarks.length,0);
    reads[0].resolve({data:[{id:1,source:'ocpi'}]});reads[1].resolve({data:{data:[]}});await flush();
    assert.equal(render().bookmarks.length,0);
    reads[2].resolve({data:[{id:2,source:'ocpi'}]});reads[3].resolve({data:{data:[]}});await flush();
    assert.equal(render().bookmarks[0].id,2);
  }finally{h.close();}
});
