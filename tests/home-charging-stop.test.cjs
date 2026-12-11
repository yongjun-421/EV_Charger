const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const flush = () => new Promise(resolve => setImmediate(resolve));
function harness() {
  const slots = [], effects = [], requests = [], navigations = [];
  let cursor, effectCursor, owner = 'A', focused = true, demo = { id: 'demo-1', status: 'active' };
  const app = { currentState: 'active' };
  const request = (source, id) => new Promise((resolve, reject) => requests.push({ source, id, resolve, reject }));
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/viewModels/useHomeChargingStop.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText, { module, exports: module.exports, require(name) {
    if (name === 'react-native') return { AppState: app };
    if (name === '../api/client') return { post: (url, body) => request('local', body.session_id) };
    if (name === '../services/RoamingSessionService') return { stopDemoSession: id => request('ocpi', id), sessionError: () => 'Check the charging status before trying again.' };
    if (name === 'react') return {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
      useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i]; if (!old || deps.some((v, j) => v !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    };
    throw Error(name);
  } });
  return { requests, navigations, app, render() { cursor = effectCursor = 0; return module.exports.useHomeChargingStop(owner, focused, demo, { id: 12 }, (source, id) => navigations.push({ source, id })); },
    owner: value => { owner = value; }, focus: value => { focused = value; }, demo: value => { demo = value; },
    close: () => effects.forEach(e => e.cleanup?.()),
  };
}
test('Home stops once, disables repeat taps, and opens checkout only after an accepted response', async () => {
  const h = harness(); const first = h.render();
  void first.stop('ocpi', 'demo-1'); void first.stop('ocpi', 'demo-1');
  assert.equal(h.requests.length, 1); assert.equal(h.render().stopping, 'ocpi'); assert.equal(h.navigations.length, 0);
  h.requests[0].resolve({ status: 'pending_stop' }); await flush();
  assert.equal(h.navigations[0].id, 'demo-1'); assert.equal(h.render().stopping, null); h.close();
});
test('failed or unconfirmed stopping keeps Home available without inventing completion', async () => {
  const h = harness(); void h.render().stop('ocpi', 'demo-1');
  h.requests[0].reject(Error('offline')); await flush();
  assert.match(h.render().error, /Check/); assert.equal(h.navigations.length, 0);
  void h.render().stop('ocpi', 'demo-1'); h.requests[1].resolve({ status: 'active' }); await flush();
  assert.equal(h.navigations.length, 0); assert.equal(h.render().stopping, null); h.close();
});
test('stale confirmation, account switches, blur and background cannot stop or navigate another session', async () => {
  const h = harness(); const old = h.render(); h.demo({ id: 'new-session', status: 'active' }); h.render();
  await old.stop('ocpi', 'demo-1'); assert.equal(h.requests.length, 0);
  void h.render().stop('ocpi', 'new-session'); h.owner('B'); h.render();
  h.requests[0].resolve({ status: 'completed' }); await flush(); assert.equal(h.navigations.length, 0);
  void h.render().stop('ocpi', 'new-session'); h.focus(false); h.render(); h.focus(true); h.render();
  h.requests[1].resolve({ status: 'completed' }); await flush(); assert.equal(h.navigations.length, 0);
  h.app.currentState = 'background'; await h.render().stop('ocpi', 'new-session'); assert.equal(h.requests.length, 2); h.close();
});
test('local charging uses its own stop and checkout identity', async () => {
  const h = harness(); void h.render().stop('local', '12');
  assert.equal(h.requests[0].source, 'local'); h.requests[0].resolve({}); await flush();
  assert.equal(h.navigations[0].source, 'local'); assert.equal(h.navigations[0].id, '12'); h.close();
});
