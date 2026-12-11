const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, mocks, extra = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText,
    { module, exports: module.exports, ...extra, require(name) { if (!(name in mocks)) throw Error(name); return mocks[name]; } });
  return module.exports;
}

const service = client => load('src/services/ChargingRecordsService.ts', { '../api/client': client });
const row = (id='10000000-0000-4000-8000-000000000001') => ({ id:'ocpi:'+id, session_id:id, source:'ocpi', is_simulated:true,
 station:'Station',provider:'Provider',connector:'CCS2',vehicle:null,license_plate:null,
 started_at:'2026-10-31T01:00:00Z',ended_at:'2026-10-31T01:01:30Z',duration_seconds:90,kwh:0.5,
 bill:{status:'ready',currency:'MYR',total:0,record_id:'cdr'} });
const totals = () => ({currency:'MYR',completed_sessions:2,billed_sessions:2,pending_payments:0,pending_bills:0,unavailable_bills:0,
 pending_bill_session_ids:[],total_charging_seconds:180,total_energy_kwh:1,total_cost:3.56,
 simulated_sessions:1,simulated_cost:1.06,incomplete_sessions:0,estimated_co2_kg:0.58,co2_factor_kg_per_kwh:0.58});
test('mixed charging records preserve source, simulation labels, zero costs and missing readings',()=>{
 const api=service({});
 const local={...row(),id:'local:1',session_id:'1',source:'local',is_simulated:false,started_at:null,duration_seconds:null,kwh:null,bill:{...row().bill,record_id:null}};
 const page=api.parseChargingHistory({data:[row(),local],next_cursor:null});
 assert.equal(page.data.length,2);assert.equal(page.data[0].bill.total,0);assert.equal(page.data[1].kwh,null);
 for(const status of ['pending','unavailable']) assert.equal(api.parseChargingRecord({...row(),bill:{status,currency:null,total:null,record_id:null}}).bill.status,status);
 for(const change of [{id:'local:1'},{duration_seconds:60},{kwh:-1},{bill:{...row().bill,total:-1}},{bill:{...row().bill,status:'pending'}},{bill:{...row().bill,record_id:null}}]) assert.throws(()=>api.parseChargingRecord({...row(),...change}),/Invalid/);
 assert.throws(()=>api.parseChargingHistory({data:[row(),row()],next_cursor:null}),/Invalid/);
 assert.throws(()=>api.parseChargingHistory({data:[row()],next_cursor:'https://external.test'}),/Invalid/);
});
test('combined totals validate incomplete costs without interpreting them as free charging',()=>{
 const api=service({});assert.equal(api.parseChargingDashboard(totals()).total_cost,3.56);
 assert.equal(api.parseChargingDashboard({...totals(),billed_sessions:0,pending_bills:2,pending_bill_session_ids:['a','b'],total_cost:null,simulated_cost:null}).total_cost,null);
 assert.equal(api.parseChargingDashboard({...totals(),pending_payments:2}).pending_payments,2);
 for(const change of [{completed_sessions:3},{simulated_sessions:3},{simulated_cost:9},{total_cost:1.234},{incomplete_sessions:3},{pending_bill_session_ids:['a']},
   {pending_payments:-1},{pending_payments:0.5},{pending_payments:3},{pending_payments:undefined}]) assert.throws(()=>api.parseChargingDashboard({...totals(),...change}),/Invalid/);
});
test('history and detail fetches stay on fixed routes and reject mismatched record identity',async()=>{
 const calls=[]; const api=service({get:async(...args)=>{calls.push(args);return {data:{data:[row()],next_cursor:null}};}});
 await api.getChargingHistory('next-page');assert.equal(calls[0][0],'/charging/history');assert.equal(calls[0][1].params.cursor,'next-page');
 const repeated=service({get:async()=>({data:{data:[row()],next_cursor:'same'}})});
 await assert.rejects(repeated.getChargingHistory('same'),/did not advance/);
 const detail=service({get:async()=>({data:{data:row()}})});
 await assert.rejects(detail.getChargingRecord('local','1'),/Invalid/);
 assert.equal((await detail.getChargingRecord('ocpi',row().session_id)).id,row().id);
});
function harness() {
  const slots = [], effects = [], requests = []; let cursor, effectCursor;
  const hooks = load('src/viewModels/useChargingHistory.ts', {
    react: {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], next => { slots[i] = typeof next === 'function' ? next(slots[i]) : next; }]; },
      useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i]; if (!old || deps.some((d, j) => d !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    },
    '../services/ChargingRecordsService': { getChargingHistory: page => new Promise((resolve, reject) => requests.push({ page, resolve, reject })) },
  });
  return { requests, render(owner = 'A', focused = true) { cursor = effectCursor = 0; return hooks.useChargingHistory(owner, focused); } };
}
const flush = () => new Promise(resolve => setImmediate(resolve));
test('load more deduplicates entries and retains loaded history if the next page fails', async () => {
  const h = harness(); h.render(); h.requests[0].resolve({ data: [row()], next_cursor: 'page2' }); await flush();
  const first = h.render().loadMore(); h.render().loadMore(); assert.equal(h.requests.length, 2);
  h.requests[1].reject(Error('offline')); await first;
  assert.equal(h.render().rows.length, 1); assert.match(h.render().error, /older sessions/);
  const retry = h.render().loadMore(); h.requests[2].resolve({ data: [row(), row('b')], next_cursor: null }); await retry;
  assert.equal(h.render().rows.length, 2); assert.equal(h.render().next, null);
});
test('refresh and navigation ignore older pending requests, including across account changes', async () => {
  const h = harness(); h.render(); h.requests[0].resolve({ data: [row()], next_cursor: 'page2' }); await flush();
  const more = h.render().loadMore();
  h.render().refresh(); h.render();
  h.requests[2].resolve({ data: [row('new')], next_cursor: null }); await flush();
  h.requests[1].resolve({ data: [row('old')], next_cursor: null }); await more;
  assert.equal(h.render().rows[0].id, 'ocpi:new'); assert.equal(h.render().rows.length, 1);
  assert.equal(h.render('B').rows.length, 0);
  h.render('B', false); h.requests[3].resolve({ data: [row('private')], next_cursor: null }); await flush();
  assert.equal(h.render('B', false).rows.length, 0);
  h.render('B'); h.requests[4].resolve({ data: [row('B-session')], next_cursor: null }); await flush();
  assert.equal(h.render('B').rows[0].id, 'ocpi:B-session');
});
