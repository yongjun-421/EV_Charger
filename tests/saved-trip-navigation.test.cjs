const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, mocks = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText, { module, exports: module.exports, console,
    require(name) { if (name === '../models/ChargingStart') return load('src/models/ChargingStart.ts');
      if (!(name in mocks)) throw Error(name); return mocks[name]; } });
  return module.exports;
}
function hooks() {
  const slots = [], effects = [];
  let cursor, effectCursor;
  return {
    begin() { cursor = effectCursor = 0; },
    close() { effects.forEach(effect => effect.cleanup?.()); },
    api: {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial;
        return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
      useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i];
        if (!old || deps.some((dep, j) => dep !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    },
  };
}
const planning = load('src/models/TripPlanning.ts');
const response = () => ({ saved_trip_id: 7, vehicle_id: 4, start_battery_percent: 0, end_battery_percent: 25,
  trip: { origin: { lat: 3, lng: 101, name: 'Saved start' }, destination: { lat: 3.2, lng: 101.2, name: 'Saved end' },
    polyline: 'road-geometry', total_distance_km: 10, total_duration_min: 15 } });
const flush = () => new Promise(resolve => setImmediate(resolve));

test('saved-trip requests validate identity and road geometry instead of opening a different or empty route', async () => {
  const calls = [];
  let data = response();
  const service = load('src/services/SavedTripService.ts', {
    '../api/client': { get: async (...args) => { calls.push(args); return { data }; } },
    '../models/TripPlanning': planning,
  });
  assert.equal(await service.getSavedTripRoute(7), data);
  assert.equal(calls[0][0], '/trips/7/route');
  data = { ...response(), saved_trip_id: 8 };
  await assert.rejects(service.getSavedTripRoute(7), /verify the saved route/);
  data = response(); data.trip.polyline = '';
  await assert.rejects(service.getSavedTripRoute(7), /usable driving route/);
  const count = calls.length;
  await assert.rejects(service.getSavedTripRoute(-1));
  assert.equal(calls.length, count);
});

test('opening a saved trip prevents double taps and uses the app preview with the saved vehicle and zero battery value', async () => {
  const h = hooks(), pushes = [];
  let finish, requests = 0;
  const feature = load('src/viewModels/useSavedTripNavigation.ts', {
    react: h.api, 'expo-router': { router: { push: value => pushes.push(value) } },
    '../services/SavedTripService': { getSavedTripRoute: () => { requests++; return new Promise(resolve => { finish = resolve; }); } },
  });
  const render = () => { h.begin(); return feature.useSavedTripNavigation('A', true); };
  try {
    render();
    const pending = render().open(7);
    await render().open(7);
    assert.equal(requests, 1);
    assert.equal(render().openingId, 7);
    finish(response()); await pending;
    assert.equal(pushes[0].pathname, '/maproute');
    assert.equal(pushes[0].params.vehicleId, '4');
    assert.equal(pushes[0].params.startBattery, '0');
    assert.equal(JSON.parse(pushes[0].params.apiData).saved_trip_id, 7);
    assert.equal(render().openingId, null);
  } finally { h.close(); }
});

test('late saved routes cannot open after blur, unmount or an account switch, and failures can be retried', async () => {
  const h = hooks(), pushes = [], requests = [];
  let token = 'A', focused = true;
  const feature = load('src/viewModels/useSavedTripNavigation.ts', {
    react: h.api, 'expo-router': { router: { push: value => pushes.push(value) } },
    '../services/SavedTripService': { getSavedTripRoute: () => new Promise((resolve, reject) => requests.push({ resolve, reject })) },
  });
  const render = () => { h.begin(); return feature.useSavedTripNavigation(token, focused); };
  render(); let pending = render().open(7);
  focused = false; render(); requests[0].resolve(response()); await pending;
  assert.equal(pushes.length, 0);
  focused = true; render(); pending = render().open(7);
  token = 'B'; render(); requests[1].resolve(response()); await pending;
  assert.equal(pushes.length, 0);
  pending = render().open(7);
  requests[2].reject({ response: { data: { errors: { trip: ['Plan this journey again.'] } } } }); await pending;
  assert.equal(render().error, 'Plan this journey again.');
  pending = render().open(7); h.close(); requests[3].resolve(response()); await pending;
  assert.equal(pushes.length, 0);
});

test('reopened routes preserve saved place names, hide unknown energy estimates and cannot be saved as duplicates', async () => {
  const h = hooks();
  let writes = 0;
  const data = response();
  data.trip.charger_stop = { lat: 3.1, lng: 101.1, name: 'Saved stop', source: 'ocpi', location_id: 'saved-stop', kwh_est: null, cost_est: null };
  data.trip.destination.charger = { source: 'ocpi', id: 'saved-destination' };
  data.trip.charging_estimate = { current_soc: 98, target_soc: 100 };
  const feature = load('src/viewModels/DisplayRouteViewModel.tsx', {
    '../models/ChargerReference': load('src/models/ChargerReference.ts'),
    '../models/NavigationGuidance': { parseGuidance: value => value ?? null },
    react: h.api, 'react-native': { Alert: { alert() {} } },
    'expo-router': { useRouter: () => ({}), useLocalSearchParams: () => ({ apiData: JSON.stringify(data), vehicleId: '4' }) },
    'expo-location': { reverseGeocodeAsync: () => { throw Error('Saved names should be reused'); } },
    '@mapbox/polyline': { decode: () => [[3, 101], [3.2, 101.2]] },
    '~/api/client': { post: () => { writes++; } },
    '~/context/AuthContext': { useAuth: () => ({ user: { id: 1 }, token: 'A' }) },
  });
  const render = () => { h.begin(); return feature.useRouteViewModel(); };
  try {
    render(); await flush();
    const ready = render();
    assert.equal(ready.isSaved, true);
    assert.equal(ready.routeData.initialSoc, 98);
    assert.equal(ready.routeData.targetSoc, 100);
    assert.equal(ready.routeData.chargingVehicleId, 4);
    assert.equal(ready.routeData.waypoints[0].name, 'Saved start');
    assert.equal(ready.routeData.waypoints[1].name, 'Saved stop');
    assert.equal(ready.routeData.kwh_est, null);
    assert.equal(ready.routeData.chargingStopReference.id, 'saved-stop');
    assert.equal(ready.routeData.chargingStopReference.source, 'ocpi');
    assert.equal(ready.routeData.destinationCharger.id, 'saved-destination');
    assert.equal(ready.routeData.destinationCharger.source, 'ocpi');
    await ready.handleSaveTrip();
    assert.equal(writes, 0);
  } finally { h.close(); }
});

test('local destinations and stops save local station IDs without becoming OCPI references', async () => {
  const h = hooks(), calls = [];
  const data = response(); delete data.saved_trip_id;
  data.trip.destination.charger = { source: 'local', id: '7' };
  data.trip.charger_stop = { lat: 3.1, lng: 101.1, name: 'Local stop', source: 'local', station_id: 8 };
  data.trip.charging_estimate = { cost: 15, duration_minutes: 36, energy_kwh: 30, stops: [] };
  const feature = load('src/viewModels/DisplayRouteViewModel.tsx', {
    '../models/ChargerReference': load('src/models/ChargerReference.ts'),
    '../models/NavigationGuidance': { parseGuidance: () => null },
    react: h.api, 'react-native': { Alert: { alert() {} } },
    'expo-router': { useRouter: () => ({}), useLocalSearchParams: () => ({ apiData: JSON.stringify(data), vehicleId: '4' }) },
    'expo-location': { reverseGeocodeAsync: () => { throw Error('Saved names should be reused'); } },
    '@mapbox/polyline': { decode: () => [[3, 101], [3.2, 101.2]] },
    '~/api/client': { post: async (...args) => { calls.push(args); return { status: 200 }; } },
    '~/context/AuthContext': { useAuth: () => ({ user: { id: 1 }, token: 'A' }) },
  });
  const render = () => { h.begin(); return feature.useRouteViewModel(); };
  try {
    render(); await flush();
    await render().handleSaveTrip();
    assert.equal(render().routeData.chargingEstimate.duration_minutes, 36);
    assert.equal(calls[0][1].estimated_cost, 15, 'save the total across all charging stops, including the destination');
    const stops = calls[0][1].waypoints;
    assert.equal(stops[0].station_id, null);
    assert.equal(stops[1].station_id, '8');
    assert.equal(stops[1].ocpi_location_id, null);
    assert.equal(stops[2].station_id, '7');
    assert.equal(stops[2].ocpi_location_id, null);
  } finally { h.close(); }
});
