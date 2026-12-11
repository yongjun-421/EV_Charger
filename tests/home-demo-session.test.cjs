const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

// A small hook runner exercises focus/account cleanup and deferred requests without native UI.
function harness() {
  const states = [], effects = [], requests = [], timers = new Map();
  let stateIndex, effectIndex, timerId = 0, listener;
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync('src/viewModels/useOngoingDemoSession.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports,
    setTimeout(fn) { timers.set(++timerId, fn); return timerId; }, clearTimeout(id) { timers.delete(id); },
    require(name) {
      if (name === 'react') return {
        useState(initial) { const i = stateIndex++; if (!(i in states)) states[i] = initial; return [states[i], next => { states[i] = typeof next === 'function' ? next(states[i]) : next; }]; },
        useEffect(fn, deps) { const i = effectIndex++, old = effects[i]; if (!old || deps.some((d, j) => d !== old.deps[j])) {
          old?.cleanup?.(); effects[i] = { deps, cleanup: fn() };
        } },
      };
      if (name === 'react-native') return { AppState: { currentState: 'active', addEventListener(_, fn) { listener = fn; return { remove() {} }; } } };
      if (name === '../services/RoamingSessionService') return { getOngoingDemoSession: () => new Promise((resolve, reject) => requests.push({ resolve, reject })) };
      throw Error(name);
    },
  });
  return { requests, timers,
    render(owner = 'member-A', focused = true, revision = 0) { stateIndex = effectIndex = 0; return module.exports.useOngoingDemoSession(owner, focused, revision); },
    appState(next) { listener(next); },
    tick() { const [id, fn] = timers.entries().next().value; timers.delete(id); fn(); },
  };
}
const flush = () => new Promise(resolve => setImmediate(resolve));
test('home polling retains saved readings on failure, clears completed sessions and stops on blur', async () => {
  const h = harness(); h.render();
  assert.equal(h.requests.length, 1); assert.equal(h.timers.size, 0);
  h.requests[0].resolve({ id: 'charging', status: 'active', kwh: 1 }); await flush();
  assert.equal(h.render().session.kwh, 1); assert.equal(h.timers.size, 1);
  h.tick(); assert.equal(h.timers.size, 0);
  h.requests[1].reject(Error('offline')); await flush();
  assert.equal(h.render().session.kwh, 1); assert.match(h.render().error, /out of date/);
  h.tick(); h.requests[2].resolve(null); await flush();
  assert.equal(h.render().session, null);
  h.render('member-A', false); assert.equal(h.timers.size, 0);
  h.render(); assert.equal(h.requests.length, 4);
});
test('account switches and backgrounding ignore late responses and stop polling', async () => {
  const h = harness(); h.render();
  assert.equal(h.render('member-B').session, null);
  h.requests[0].resolve({ id: 'member-A-session' }); await flush();
  assert.equal(h.render('member-B').session, null);
  h.requests[1].resolve({ id: 'member-B-session' }); await flush();
  assert.equal(h.render('member-B').session.id, 'member-B-session');
  h.appState('background'); h.render('member-B'); assert.equal(h.timers.size, 0);
  h.appState('active'); h.render('member-B'); assert.equal(h.requests.length, 3);
  h.render(null); h.requests[2].resolve({ id: 'late-private-session' }); await flush();
  assert.equal(h.render(null).session, null); assert.equal(h.timers.size, 0);
});
