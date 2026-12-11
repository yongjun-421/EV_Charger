const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function service(position, timers = { setTimeout, clearTimeout }) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/services/TripLocationService.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, { module, exports: module.exports, Date, ...timers,
    require(name) {
      assert.equal(name, 'expo-location');
      return { Accuracy: { High: 4 }, getCurrentPositionAsync: async () => position() };
    },
  });
  return module.exports;
}

test('trip origin accepts fresh accurate GPS and rejects stale, inaccurate or invalid positions', async () => {
  const fix = { timestamp: Date.now(), coords: { latitude: 3.1, longitude: 101.6, accuracy: 10 } };
  const point = await service(() => fix).currentTripOrigin();
  assert.equal(point.latitude, 3.1);
  for (const bad of [
    { ...fix, timestamp: Date.now() - 60000 },
    { ...fix, coords: { ...fix.coords, accuracy: 200 } },
    { ...fix, coords: { ...fix.coords, accuracy: null } },
    { ...fix, coords: { ...fix.coords, latitude: NaN } },
  ]) await assert.rejects(service(() => bad).currentTripOrigin(), /not accurate enough/);
});

test('GPS timeout releases planning with a useful retry or manual-address message', async () => {
  let timeout, cleared = false;
  const pending = service(() => new Promise(() => {}), {
    setTimeout(fn, ms) { assert.equal(ms, 15000); timeout = fn; return 1; },
    clearTimeout() { cleared = true; },
  }).currentTripOrigin();
  timeout();
  await assert.rejects(pending, /enter a starting address/);
  assert.equal(cleared, true);
});
