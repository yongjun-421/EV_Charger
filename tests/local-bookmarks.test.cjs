const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function load(file, mocks) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText, { module, exports: module.exports, require(name) { if (name in mocks) return mocks[name]; throw Error(name); } });
  return module.exports;
}
const flush = () => new Promise(resolve => setImmediate(resolve));
const row = () => ({ id: 127, member_id: 7, station_id: '1427', source: 'local' });
function harness() {
  const slots = [], effects = [], reads = [], writes = [], deletes = []; let cursor = 0, effectCursor = 0;
  const request = (queue, args) => new Promise((resolve, reject) => queue.push({ args, resolve, reject }));
  const service = load('src/services/StationService.tsx', { '~/api/client': {
    get: (...args) => request(reads, args), post: (...args) => request(writes, args), delete: (...args) => request(deletes, args),
  } });
  const hook = load('src/viewModels/useLocalBookmark.ts', {
    '../services/StationService': service, react: {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial;
        return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
      useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i]; if (!old || deps.some((d, j) => d !== old.deps[j])) {
        old?.cleanup?.(); effects[i] = { deps, cleanup: fn() };
      } },
    },
  });
  return { reads, writes, deletes,
    render(owner = 'A', member = 7, station = '1427', focused = true) {
      cursor = effectCursor = 0; return hook.useLocalBookmark(station, member, owner, focused);
    }, close() { effects.forEach(effect => effect.cleanup?.()); },
  };
}
async function notSaved(h) {
  h.render(); h.reads[0].reject({ response: { status: 404 } }); await flush();
  assert.equal(h.render().loading, false); assert.equal(h.render().error, '');
}

test('Local Demo Charger A can be saved once, reopened as saved and removed using its bookmark ID', async () => {
  const h = harness(); try {
    await notSaved(h);
    assert.equal(h.reads[0].args[0], '/bookmarks/7/1427');
    const saving = h.render().toggle(); await h.render().toggle();
    assert.equal(h.writes.length, 1); assert.equal(h.writes[0].args[0], '/bookmarks');
    assert.equal(h.writes[0].args[1].station_id, 1427);
    assert.equal(h.render().saving, true);
    h.writes[0].resolve({ data: row() }); await saving;
    assert.equal(h.render().id, 127); assert.equal(h.render().saving, false);
    h.render().refresh(); h.render(); h.reads[1].resolve({ data: row() }); await flush();
    assert.equal(h.render().id, 127, 'refreshing preserves the saved bookmark');
    const deleting = h.render().toggle();
    assert.equal(h.deletes[0].args[0], '/bookmarks/127');
    h.deletes[0].resolve({ data: {} }); await deleting;
    assert.equal(h.render().id, null);
  } finally { h.close(); }
});

test('a failed or uncertain save shows an error and Retry checks the actual saved state', async () => {
  const h = harness(); try {
    await notSaved(h);
    const saving = h.render().toggle(); h.writes[0].reject(Error('Connection lost')); await saving;
    assert.equal(h.render().id, null); assert.match(h.render().error, /Retry bookmark/);
    await h.render().toggle(); assert.equal(h.writes.length, 1);
    h.render().refresh(); h.render(); h.reads[1].resolve({ data: row() }); await flush();
    assert.equal(h.render().id, 127); assert.equal(h.render().error, '');
  } finally { h.close(); }
});

test('changing the account or station ignores late bookmark results', async () => {
  const h = harness(); try {
    await notSaved(h);
    const saving = h.render().toggle(); h.render('B', 8);
    h.writes[0].resolve({ data: row() }); await saving;
    assert.equal(h.render('B', 8).id, null);
    h.reads[1].resolve({ data: null }); await flush();
    h.render('B', 8, '1428');
    assert.equal(h.render('B', 8, '1428').id, null);
    h.reads[2].resolve({ data: { ...row(), member_id: 8 } }); await flush();
    assert.match(h.render('B', 8, '1428').error, /Could not check/);
  } finally { h.close(); }
});
