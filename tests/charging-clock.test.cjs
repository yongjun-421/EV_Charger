const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const proximity = require('./helpers/charging-proximity.cjs');
function load(file, mocks, globals = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText, { module, exports: module.exports, ...globals,
    require: name => { if (name in mocks) return mocks[name]; throw Error(name); } });
  return module.exports;
}
const { ApiClock } = load('src/api/apiClock.ts', { '../models/ChargingProximity': proximity });
const serverNow = Date.parse('2026-11-23T15:30:00.500Z');
const fix = now => ({ latitude: 3.146464, longitude: 101.695892, accuracy: 5, timestamp: now - 2000 });

test('charging time starts at zero despite phone clock differences and resumes elapsed time', () => {
  const { chargingProgress } = load('src/models/ChargingProgress.ts', {});
  for (const difference of [81000, -81000, 3600000]) {
    const clock = new ApiClock(), phoneNow = serverNow + difference;
    clock.observe('Mon, 23 Nov 2026 15:30:00 GMT', phoneNow - 100, phoneNow + 100);
    const session = { status: 'active', started_at: new Date(serverNow).toISOString(), updated_at: new Date(serverNow).toISOString() };
    assert.equal(chargingProgress(session, clock.now(phoneNow)).duration, '00:00:00');
    assert.equal(chargingProgress(session, clock.now(phoneNow + 1000)).duration, '00:00:01');
    assert.equal(chargingProgress(session, clock.now(phoneNow + 125000)).duration, '00:02:05', 'reopening does not reset the start');
    assert.equal(chargingProgress(session, clock.now(phoneNow + 3661000)).duration, '01:01:01');
    assert.equal(chargingProgress(session, clock.now(phoneNow + 125000), true).duration, '00:00:00', 'offline uses the last reading');
    const finished = { ...session, status: 'completed', ended_at: new Date(serverNow + 30000).toISOString() };
    assert.equal(chargingProgress(finished, clock.now(phoneNow + 125000)).duration, '00:00:30');
  }
});

test('charging timestamps preserve GPS age with the phone clock ahead or behind the backend', () => {
  for (const difference of [81000, -81000, 0, 3600000]) {
    const clock = new ApiClock(), phoneNow = serverNow + difference;
    clock.observe('Mon, 23 Nov 2026 15:30:00 GMT', phoneNow - 100, phoneNow + 100);
    const original = fix(phoneNow + 1000), sent = clock.chargingFix(original, phoneNow + 1000);
    assert.equal(sent.timestamp, serverNow - 1000);
    assert.equal(original.timestamp, phoneNow - 1000, 'retain the original phone reading');
    assert.equal(sent.latitude, original.latitude); assert.equal(sent.accuracy, original.accuracy);
  }
});

test('clock alignment never makes an expired or inaccurate GPS reading valid', () => {
  const clock = new ApiClock(), phoneNow = serverNow + 81000;
  clock.observe('Mon, 23 Nov 2026 15:30:00 GMT', phoneNow - 100, phoneNow + 100);
  for (const bad of [{ ...fix(phoneNow), timestamp: phoneNow - 16000 }, { ...fix(phoneNow), timestamp: phoneNow + 6000 },
    { ...fix(phoneNow), accuracy: 51 }]) assert.throws(() => clock.chargingFix(bad, phoneNow), /location|GPS/);
});

test('missing, invalid, slow and expired clock samples do not shift GPS timestamps', () => {
  for (const args of [[null, serverNow, serverNow], ['invalid', serverNow, serverNow],
    ['Mon, 23 Nov 2026 15:30:00 GMT', serverNow, serverNow + 6000]]) {
    const clock = new ApiClock(); clock.observe(...args);
    const original = fix(serverNow + 10000); assert.equal(clock.chargingFix(original, serverNow + 10000), original);
  }
  const clock = new ApiClock(); clock.observe('Mon, 23 Nov 2026 15:30:00 GMT', serverNow + 81000, serverNow + 81000);
  for (const now of [serverNow + 81000 - 1, serverNow + 81000 + 61000]) {
    const original = fix(now); assert.equal(clock.chargingFix(original, now), original);
  }
});

test('the real API client aligns both charging start routes without changing other requests or hiding errors', async () => {
  let request, success, failure, now = serverNow + 81000;
  const client = load('src/api/client.tsx', {
    axios: { create: () => ({ interceptors: {
      request: { use: fn => { request = fn; } }, response: { use: (ok, fail) => { success = ok; failure = fail; } },
    } }) },
    'expo-secure-store': { getItemAsync: async () => 'test-token' }, 'expo-constants': { expoConfig: {} },
    './apiBaseUrl': { resolveApiBaseUrl: () => 'http://local.test/api/mobile' }, './apiClock': { ApiClock },
  }, { Date: class extends Date { static now() { return now; } }, process: { env: {} } });
  const catalog = await request({ url: '/roaming/locations', method: 'get', headers: {} });
  const response = { config: catalog, headers: { date: 'Mon, 23 Nov 2026 15:30:00 GMT' }, data: {} };
  assert.equal(success(response), response);
  assert.equal(client.apiNow(now), serverNow, 'display uses the same server alignment as charging requests');
  for (const url of ['/roaming/sessions', '/charging-sessions/start']) {
    const original = fix(now);
    const config = await request({ url, method: 'post', headers: {}, data: { driver_location: original } });
    assert.equal(config.data.driver_location.timestamp, serverNow - 2000);
    assert.equal(original.timestamp, now - 2000); assert.equal(config.headers.Authorization, 'Bearer test-token');
  }
  const original = fix(now), other = await request({ url: '/other', method: 'post', headers: {}, data: { driver_location: original } });
  assert.equal(other.data.driver_location, original);
  await assert.rejects(request({ url: '/roaming/sessions', method: 'post', headers: {}, data: { driver_location: { ...original, timestamp: now - 16000 } } }), /out of date/);
  const error = { response: { config: other, headers: {}, status: 422 } };
  await assert.rejects(failure(error), value => value === error);
});
