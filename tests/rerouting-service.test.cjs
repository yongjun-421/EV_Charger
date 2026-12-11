const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const polyline = require('@mapbox/polyline');
function load(file, mocks = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText, { module, exports: module.exports, require(name) { if (!(name in mocks)) throw Error(name); return mocks[name]; } });
  return module.exports;
}
const progress = load('src/models/RouteProgress.ts');
const guidance = load('src/models/NavigationGuidance.ts', { './RouteProgress': progress });
const points = [{ latitude: 3, longitude: 101 }, { latitude: 3.01, longitude: 101.01 }];
const road = path => ({ data: { data: { polyline: polyline.encode(path.map(p => [p.latitude, p.longitude])), distance_m: 1500, duration_s: 120 } } });
test('rerouting requests authenticated backend directions, forwards cancellation and decodes the road line', async () => {
  const calls = [], signal = new AbortController().signal;
  const service = load('src/services/ReroutingService.ts', {
    '@mapbox/polyline': polyline, '../models/RouteProgress': progress,
    '../models/NavigationGuidance': guidance,
    '../api/client': { post: async (...args) => { calls.push(args); return road(points); } },
  });
  const { path, durationSeconds } = await service.requestNavigationRoute(points, signal);
  assert.equal(durationSeconds, 120);
  assert.equal(path.length, 2);
  assert.equal(path[1].latitude, points[1].latitude);
  assert.equal(calls[0][0], '/trips/directions');
  assert.equal(calls[0][1].points, points);
  assert.equal(calls[0][2].signal, signal);
});
test('empty, oversized and unrelated road geometry cannot replace the current route', async () => {
  let response = road(points);
  const service = load('src/services/ReroutingService.ts', {
    '@mapbox/polyline': polyline, '../models/RouteProgress': progress,
    '../models/NavigationGuidance': guidance,
    '../api/client': { post: async () => response },
  });
  for (const geometry of ['', 'x'.repeat(500001), polyline.encode([[40, -73], [41, -72]])]) {
    response = road(points); response.data.data.polyline = geometry;
    await assert.rejects(service.requestNavigationRoute(points));
  }
  response = road(points); response.data.data.distance_m = 0;
  await assert.rejects(service.requestNavigationRoute(points));
  response = road(points);
  await assert.rejects(service.requestNavigationRoute([points[0], { latitude: 4, longitude: 102 }, points[1]]), /does not match/);
});
