const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, mocks = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText,
    { module, exports: module.exports, console, require(name) { if (name === '../models/ChargingStart') return load('src/models/ChargingStart.ts');
      if (!(name in mocks)) throw Error(name); return mocks[name]; } });
  return module.exports;
}
function hooks() {
  const slots = [], effects = []; let cursor, effectCursor;
  return {
    begin() { cursor = effectCursor = 0; },
    api: {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], n => { slots[i] = typeof n === 'function' ? n(slots[i]) : n; }]; },
      useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i]; if (!old || deps.some((d, j) => d !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    },
  };
}
const flush = () => new Promise(resolve => setImmediate(resolve));
const planning = load('src/models/TripPlanning.ts');
const geometry = load('src/models/RouteProgress.ts');

test('partner bookmark links retain exact provider identity and never open unavailable entries', () => {
  const roaming = load('src/services/RoamingService.ts', { '../api/client': {} });
  const service = load('src/services/BookmarkService.tsx', { '~/api/client': {}, './RoamingService': roaming }).BookmarkService;
  const station = { id: 'partner-id', name: 'Demo', operator: 'Simulated', address: 'Road', latitude: 3, longitude: 101,
    connectors: [], is_simulated: true, stale: false, synced_at: null, warning: null };
  const row = { id: 7, source: 'ocpi', partner_station: station, station: null, unavailable: false };
  const link = service.destination(row);
  assert.equal(link.pathname, '/partnerCharger');
  assert.equal(JSON.parse(link.params.station).id, station.id);
  assert.equal(service.destination({ ...row, unavailable: true }), null);
  assert.equal(service.destination({ ...row, partner_station: null }), null);
  assert.equal(service.destination({ source: 'local', station: { id: 7 } }).params.stationId, 7);
});

test('partner bookmarking checks status, saves once on repeated taps and removes only its bookmark ID', async () => {
  const h = hooks(), reads = [], writes = [], removals = [];
  const feature = load('src/viewModels/usePartnerBookmark.ts', {
    react: h.api, '../services/BookmarkService': { BookmarkService: {
      partnerStatus: id => new Promise((resolve, reject) => reads.push({ id, resolve, reject })),
      addPartner: id => new Promise(resolve => writes.push({ id, resolve })),
      remove: async id => { removals.push(id); },
    } },
  });
  const render = (owner = 'A', focus = true) => { h.begin(); return feature.usePartnerBookmark('partner-uuid', owner, focus); };
  render(); reads[0].reject({ response: { status: 404 } }); await flush();
  const save = render().toggle(); await render().toggle();
  assert.equal(writes.length, 1); assert.equal(writes[0].id, 'partner-uuid');
  writes[0].resolve({ data: { id: 12 } }); await save;
  assert.equal(render().id, 12);
  await render().toggle(); assert.equal(removals[0], 12); assert.equal(render().id, null);
  render('B'); reads[1].resolve({ data: { id: 99 } }); await flush();
  assert.equal(render('B').id, 99);
  render('B', false); const stale = render('B', false).toggle; await stale();
  assert.equal(removals.length, 1);
});

test('failed or late bookmark checks cannot claim a charger is saved for another account', async () => {
  const h = hooks(), reads = [];
  const feature = load('src/viewModels/usePartnerBookmark.ts', { react: h.api,
    '../services/BookmarkService': { BookmarkService: { partnerStatus: () => new Promise((resolve, reject) => reads.push({ resolve, reject })) } },
  });
  const render = (owner = 'A') => { h.begin(); return feature.usePartnerBookmark('partner', owner, true); };
  render(); render('B'); reads[0].resolve({ data: { id: 9 } }); await flush();
  assert.equal(render('B').id, null);
  reads[1].reject(Error('Offline')); await flush();
  assert.match(render('B').error, /Could not check/);
  render('B').refresh(); render('B'); reads[2].resolve({ data: { id: 0 } }); await flush();
  assert.match(render('B').error, /Could not check/);
});

test('map destination preserves the trip form, routes to exact charger coordinates and clears when manually edited', async () => {
  const h = hooks(), posts = [], pushes = [], geocoded = [];
  let vehicleLoads = 0;
  const charger = { source: 'ocpi', id: 'MY-SIM/HUB', name: 'Demo Hub', operator: 'Simulated provider',
    latitude: 3.123456, longitude: 101.654321, address: 'Test road', simulated: true, stale: false };
  const feature = load('src/viewModels/NewTripViewModel.tsx', {
    react: h.api,
    'expo-router': { router: { push: value => pushes.push(value) }, useLocalSearchParams: () => ({}), usePathname: () => '/tripPlanner' },
    '@react-navigation/native': { useIsFocused: () => true },
    '~/context/AuthContext': { useAuth: () => ({ token: 'member' }) },
    'expo-location': { getForegroundPermissionsAsync: async () => ({ granted: true }),
      geocodeAsync: async text => { geocoded.push(text); return [{ latitude: 3.2, longitude: 101.7 }]; } },
    '../services/TripLocationService': { currentTripOrigin: async () => ({ latitude: 3.1, longitude: 101.6 }) },
    '../models/TripPlanning': planning,
    '../models/RouteProgress': geometry,
    '~/api/client': {
      get: async () => { vehicleLoads++; return { data: { data: [{ id: 7, model: { battery_capacity: 60 } }] } }; },
      post: async (_url, payload) => {
        posts.push(payload);
        return { status: 200, data: { trip: { origin: { lat: payload.start_lat, lng: payload.start_lng },
          destination: { lat: payload.end_lat, lng: payload.end_lng }, polyline: 'route', total_distance_km: 4, total_duration_min: 10 } } };
      },
    },
  });
  const render = () => { h.begin(); return feature.useNewTripViewModel(); };
  render(); await flush();
  render().setSliderValue(27); render().setTargetSOC(85);
  render().handleWaypointChange('Original end', 2);
  render().setChargerPickerVisible(true); render().setChargerPickerVisible(false);
  assert.equal(render().waypoints[1].name, 'Original end', 'cancel retains the old destination');
  render().setChargerPickerVisible(true);
  render().selectDestinationCharger(charger);
  assert.equal(render().chargerPickerVisible, false);
  assert.equal(render().waypoints[1].name, charger.name);
  assert.equal(render().sliderValue, 27);
  assert.equal(render().targetSOC, 85);
  assert.equal(render().vehicle.id, 7);
  assert.equal(vehicleLoads, 1, 'opening the map must not reset vehicle selection');
  await render().onPlanTripPress();
  assert.equal(posts[0].end_lat, charger.latitude);
  assert.equal(posts[0].end_lng, charger.longitude);
  assert.equal(posts[0].current_soc, 27);
  assert.equal(posts[0].target_soc, 85);
  assert.equal('destination_connector_id' in posts[0], false, 'the backend chooses from the owned vehicle, without a manual connector choice');
  assert.equal('connector_standard' in posts[0], false);
  assert.deepEqual(JSON.parse(JSON.stringify(posts[0].destination_charger)), { source: 'ocpi', id: charger.id });
  assert.equal(geocoded.length, 0, 'charger coordinates must not be replaced by name geocoding');
  assert.equal(JSON.parse(pushes[0].params.apiData).trip.destination.name, charger.name);
  assert.deepEqual(JSON.parse(pushes[0].params.apiData).trip.destination.charger, { source: 'ocpi', id: charger.id });
  render().handleWaypointChange('Another destination', 2);
  assert.equal(render().destinationCharger, null);
  await render().onPlanTripPress();
  assert.equal(posts[1].end_lat, 3.2);
  assert.deepEqual(geocoded, ['Another destination']);
});

function nearbyChargerPlanner(source = 'ocpi') {
  const h = hooks(), posts = [], pushes = [];
  let focused = true;
  const charger = { source, id: source === 'local' ? '7' : 'arrival-location', name: 'Arrival charger',
    latitude: 3.146464, longitude: 101.695892, address: 'Test location', operator: 'Simulated', simulated: true, stale: false };
  let gpsReader = async () => ({ latitude: 3.146580, longitude: 101.695877 });
  const feature = load('src/viewModels/NewTripViewModel.tsx', {
    react: h.api,
    'expo-router': { router: { push: value => pushes.push(value) }, useLocalSearchParams: () => ({}), usePathname: () => '/tripPlanner' },
    '@react-navigation/native': { useIsFocused: () => focused },
    '~/context/AuthContext': { useAuth: () => ({ token: 'member' }) },
    'expo-location': { getForegroundPermissionsAsync: async () => ({ granted: true }),
      geocodeAsync: async () => [{ latitude: charger.latitude, longitude: charger.longitude }] },
    '../services/TripLocationService': { currentTripOrigin: () => gpsReader() },
    '../models/TripPlanning': planning, '../models/RouteProgress': geometry,
    '~/api/client': {
      get: async () => ({ data: { data: [{ id: 7, model: { battery_capacity: 40 } }] } }),
      post: async (_url, payload) => {
        posts.push(payload);
        if (payload.use_current_location && geometry.distanceMetres({ latitude: payload.start_lat, longitude: payload.start_lng }, charger) <= 40) {
          return { status: 200, data: { arrivalOnly: true, trip: { origin: { lat: payload.start_lat, lng: payload.start_lng },
            destination: { lat: charger.latitude, lng: charger.longitude, charger: payload.destination_charger },
            polyline: '', total_distance_km: 0, total_duration_min: 0,
            charging_estimate: { battery_capacity_kwh: 40, current_soc: payload.current_soc, target_soc: payload.target_soc,
              energy_kwh: 20, duration_minutes: 24, cost: 10, currency: 'MYR', stops: [] },
          } } };
        }
        return { status: 200, data: { trip: { origin: { lat: payload.start_lat, lng: payload.start_lng },
          destination: { lat: payload.end_lat, lng: payload.end_lng }, polyline: 'road', total_distance_km: 1, total_duration_min: 5 } } };
      },
    },
  });
  return { charger, posts, pushes, render() { h.begin(); return feature.useNewTripViewModel(); },
    gps(reader) { gpsReader = reader; }, blur() { focused = false; } };
}

test('planning to a nearby charger requests battery estimates and opens the arrival map before charging', async () => {
  for (const source of ['ocpi', 'local']) {
    const h = nearbyChargerPlanner(source);
    h.render(); await flush();
    h.render().selectDestinationCharger(h.charger);
    await h.render().onPlanTripPress();
    assert.equal(h.posts.length, 1, 'the server must calculate the charging estimate even when already nearby');
    assert.equal(h.posts[0].destination_charger.id, h.charger.id);
    assert.equal(h.pushes[0].pathname, 'maproute');
    const data = JSON.parse(h.pushes[0].params.apiData);
    assert.equal(data.arrivalOnly, true);
    assert.equal(data.trip.destination.charger.source, source);
    assert.equal(data.trip.destination.charger.id, h.charger.id);
    assert.equal(data.trip.destination.lat, h.charger.latitude);
    assert.equal(data.trip.polyline, '', 'the arrival map must not invent road geometry');
    assert.equal(data.trip.charging_estimate.cost, 10);
    h.gps(async () => ({ latitude: h.charger.latitude, longitude: h.charger.longitude }));
    await h.render().onPlanTripPress();
    assert.equal(h.posts.length, 2, 'identical coordinates still request charging estimates without a driving loop');
    assert.ok(h.pushes.every(value => value.pathname === 'maproute'), 'charging requires a separate Continue tap');
    assert.equal(h.render().loading, false);
  }
});

test('chargers outside the arrival radius and manually specified origins still request genuine road directions', async () => {
  const h = nearbyChargerPlanner();
  h.render(); await flush(); h.render().selectDestinationCharger(h.charger);
  h.gps(async () => ({ latitude: h.charger.latitude + 0.0005, longitude: h.charger.longitude }));
  await h.render().onPlanTripPress();
  assert.equal(h.posts.length, 1);
  assert.equal(h.pushes[0].pathname, 'maproute');
  h.render().handleWaypointChange('Manual origin', 1);
  h.gps(async () => { throw Error('Manual origin must not use current GPS'); });
  await h.render().onPlanTripPress();
  assert.equal(h.posts.length, 2, 'a nearby address does not prove that the user is physically there');
  assert.equal(h.pushes[1].pathname, 'maproute');
});

test('failed or cancelled GPS checks cannot open the already-at-charger flow', async () => {
  const h = nearbyChargerPlanner();
  h.render(); await flush(); h.render().selectDestinationCharger(h.charger);
  h.gps(async () => { throw Error('GPS is not accurate'); });
  await h.render().onPlanTripPress();
  assert.equal(h.pushes.length, 0);
  assert.equal(h.posts.length, 0);
  assert.match(h.render().errorText, /GPS/);
  let finish;
  h.gps(() => new Promise(resolve => { finish = resolve; }));
  const pending = h.render().onPlanTripPress();
  await flush();
  h.blur(); h.render();
  finish({ latitude: h.charger.latitude, longitude: h.charger.longitude }); await pending;
  assert.equal(h.pushes.length, 0, 'leaving the planner must discard a delayed nearby result');
});

test('new trips default to fresh GPS, allow a manual origin, and never submit after denied GPS access', async () => {
  const h = hooks(), posts = [], addresses = [];
  let granted = true, gpsReads = 0, prompts = 0;
  let origin = { latitude: 3.1234, longitude: 101.6543 };
  const feature = load('src/viewModels/NewTripViewModel.tsx', {
    react: h.api,
    'expo-router': { router: { push() {} }, useLocalSearchParams: () => ({}), usePathname: () => '/tripPlanner' },
    '@react-navigation/native': { useIsFocused: () => true },
    '~/context/AuthContext': { useAuth: () => ({ token: 'member' }) },
    'expo-location': {
      getForegroundPermissionsAsync: async () => ({ granted }),
      requestForegroundPermissionsAsync: async () => { prompts++; return { granted }; },
      geocodeAsync: async address => { addresses.push(address); return [{ latitude: 3.2, longitude: 101.7 }]; },
    },
    '../services/TripLocationService': { currentTripOrigin: async () => { gpsReads++; return origin; } },
    '../models/TripPlanning': planning,
    '../models/RouteProgress': geometry,
    '~/api/client': {
      get: async () => ({ data: { data: [{ id: 7, model: { battery_capacity: 60 } }] } }),
      post: async (_url, payload) => {
        posts.push(payload);
        return { status: 200, data: { trip: { origin: { lat: payload.start_lat, lng: payload.start_lng },
          destination: { lat: payload.end_lat, lng: payload.end_lng }, polyline: 'encoded', total_distance_km: 4, total_duration_min: 10 } } };
      },
    },
  });
  const render = () => { h.begin(); return feature.useNewTripViewModel(); };
  assert.equal(render().useCurrentLocation, true);
  await flush();
  assert.equal(gpsReads, 0, 'opening the form does not request GPS or permissions');
  render().handleWaypointChange('Destination', 2);
  await render().onPlanTripPress();
  assert.equal(posts[0].start_lat, origin.latitude);
  assert.deepEqual(addresses, ['Destination'], 'Current location must not be geocoded as an address');
  assert.equal(prompts, 0, 'existing permission does not open another prompt');
  origin = { latitude: 3.15, longitude: 101.65 };
  await render().onPlanTripPress();
  assert.equal(posts[1].start_lat, origin.latitude, 'planning again refreshes GPS');
  render().handleWaypointChange('Another start', 1);
  assert.equal(render().useCurrentLocation, false);
  await render().onPlanTripPress();
  assert.equal(gpsReads, 2);
  assert.ok(addresses.includes('Another start'));
  render().setUseCurrentLocation(true);
  granted = false;
  await render().onPlanTripPress();
  assert.equal(posts.length, 3, 'denied access cannot submit a guessed origin');
  assert.match(render().errorText, /Allow location access/);
  assert.equal(render().loading, false);
});
test('trip planning preserves fractional battery capacity and zero SOC and rejects missing data', () => {
  const start = { latitude: 3.12345678, longitude: 101.6 }, end = { latitude: 3.2, longitude: 101.7 };
  const payload = planning.recommendationPayload(start, end, '60.5', 0, 80);
  assert.equal(payload.battery_capacity_kwh, 60.5); assert.equal(payload.current_soc, 0);
  assert.equal(payload.start_lat, 3.123457);
  for (const capacity of [undefined, null, '', 0, 'unknown']) assert.throws(() => planning.recommendationPayload(start, end, capacity, 50, 80), /battery capacity/);
  assert.throws(() => planning.recommendationPayload({ ...start, latitude: 91 }, end, 60, 50, 80), /coordinates/);
});
test('saved trip navigation handles direct routes and routes with charging stops', () => {
  const a = { latitude: 3, longitude: 101 }, b = { latitude: 3.1, longitude: 101.1 }, c = { latitude: 3.2, longitude: 101.2 };
  const direct = planning.tripNavigationPoints([a, c]);
  assert.equal(direct.destination, c); assert.equal(direct.origin, a); assert.equal(direct.charger, null);
  const stopped = planning.tripNavigationPoints([a, b, c]);
  assert.equal(stopped.destination, c); assert.equal(stopped.charger, b);
  assert.throws(() => planning.tripNavigationPoints([a]), /incomplete/);
});
test('a successful HTTP response without a usable route is not shown as a planned trip', () => {
  const data = { trip: { origin: { lat: 3.1, lng: 101.6 }, destination: { lat: 3.2, lng: 101.7 },
    total_distance_km: 10, total_duration_min: 15, polyline: 'encoded-path' } };
  assert.equal(planning.requireUsableRecommendation(data), data);
  for (const change of [{ polyline: '' }, { total_distance_km: 0 }, { total_duration_min: 0 }, { origin: { lat: 100, lng: 101 } }]) {
    assert.throws(() => planning.requireUsableRecommendation({ trip: { ...data.trip, ...change } }), /usable driving route/);
  }
});
test('trip planner reloads selected vehicles on return and discards planning results from a previous account', async () => {
  const h = hooks(), requests = [], pushes = [];
  let focused = true, token = 'A', finishPlan, permissionRequests = 0;
  const selectedVehicle = JSON.stringify({ id: 7, model: { battery_capacity: 99 } });
  const feature = load('src/viewModels/NewTripViewModel.tsx', {
    react: h.api,
    'react-native': { Alert: { alert() {} } },
    'expo-router': { router: { push: value => pushes.push(value) },
      useLocalSearchParams: () => ({ selectedVehicle }), usePathname: () => '/tripPlanner' },
    '@react-navigation/native': { useIsFocused: () => focused },
    '~/context/AuthContext': { useAuth: () => ({ token }) },
    'expo-location': { getForegroundPermissionsAsync: async () => ({ granted: false }),
      requestForegroundPermissionsAsync: async () => { permissionRequests++; return { granted: true }; },
      geocodeAsync: async () => [{ latitude: 3.1, longitude: 101.6 }] },
    '~/api/client': {
      get: () => new Promise((resolve, reject) => requests.push({ resolve, reject })),
      post: () => new Promise(resolve => { finishPlan = resolve; }),
    },
    '../models/TripPlanning': planning,
    '../models/RouteProgress': geometry,
    '../services/TripLocationService': { currentTripOrigin: async () => { throw Error('Manual start must use its address'); } },
  });
  const render = () => { h.begin(); return feature.useNewTripViewModel(); };
  render();
  requests[0].resolve({ data: { data: [{ id: 7, license_plate: 'TEST', model: { battery_capacity: 42 } }] } });
  await flush();
  assert.equal(render().vehicle.battery, 42, 'vehicle details come from the current member API');
  render().handleWaypointChange('Start', 1);
  render().handleWaypointChange('End', 2);
  const pending = render().onPlanTripPress();
  await flush();
  assert.equal(typeof finishPlan, 'function');
  assert.equal(permissionRequests, 1);
  token = 'B';
  assert.equal(render().vehicle, null);
  finishPlan({ status: 200, data: { trip: { origin: { lat: 3.1, lng: 101.6 }, destination: { lat: 3.2, lng: 101.7 },
    polyline: 'encoded-path', total_distance_km: 10, total_duration_min: 15 } } });
  await pending;
  assert.equal(pushes.length, 0, 'a late route cannot navigate a different account');
  requests[1].resolve({ data: { data: [] } });
  await flush();
  assert.equal(render().vehicle, null);
  assert.match(render().vehicleError, /unavailable/);
  focused = false; render(); focused = true; render();
  assert.equal(requests.length, 3, 'returning from My Vehicles reloads the list');
  requests[2].reject(Error('offline'));
  await flush();
  assert.equal(render().vehicle, null);
  assert.match(render().vehicleError, /Could not load/);
});
test('bookmarks refresh on return, retain saved data on failure and ignore results from another account', async () => {
  const h = hooks(), requests = []; let owner = 'A', focused = true;
  const feature = load('src/viewModels/useBookmarkViewModel.tsx', {
    react: h.api, 'expo-router': { router: {} }, '@react-navigation/native': { useIsFocused: () => focused },
    '~/context/AuthContext': { useAuth: () => ({ user: owner ? { id: owner } : null, token: owner }) },
    '../services/BookmarkService': { BookmarkService: { getBookmarks: () => new Promise((resolve, reject) => requests.push({ resolve, reject })) } },
  });
  const render = () => { h.begin(); return feature.useBookmarkViewModel(); };
  render(); requests[0].resolve({ data: [{ id: 1, station: { id: 1 } }] }); await flush();
  assert.equal(render().state.bookmarks.length, 1);
  focused = false; render(); focused = true; render(); assert.equal(requests.length, 2);
  requests[1].reject(Error('offline')); await flush();
  assert.equal(render().state.bookmarks.length, 1); assert.match(render().state.error, /refresh/);
  render().actions.refresh(); render(); owner = 'B'; render();
  requests[2].resolve({ data: [{ id: 99, station: { id: 99 } }] }); await flush();
  assert.equal(render().state.bookmarks.length, 0);
  requests[3].resolve({ data: [{ id: 2, station: { id: 2 } }] }); await flush();
  assert.equal(render().state.bookmarks[0].id, 2);
  owner = null; render(); assert.equal(render().state.bookmarks.length, 0);
});
test('arrival-only map data preserves the planned charger and cannot save a zero-distance journey', async () => {
  const h = hooks(), calls = [];
  const feature = load('src/viewModels/DisplayRouteViewModel.tsx', {
    '../models/ChargerReference': load('src/models/ChargerReference.ts'),
    '../models/NavigationGuidance': { parseGuidance: () => null },
    react: h.api, 'react-native': { Alert: { alert() {} } },
    'expo-router': { useRouter: () => ({}), useLocalSearchParams: () => ({
      apiData: JSON.stringify({ arrivalOnly: true, trip: {
        origin: { lat: 3.146580, lng: 101.695877, name: 'Current location' },
        destination: { lat: 3.146464, lng: 101.695892, name: 'Demo Arrival Charger',
          charger: { source: 'ocpi', id: 'DEMO-ARRIVAL' } },
      } }),
    }) },
    'expo-location': { reverseGeocodeAsync: async () => { throw Error('Arrival needs no geocoding'); } },
    '@mapbox/polyline': { decode: () => { throw Error('Arrival needs no road geometry'); } },
    '~/api/client': { post: (...args) => { calls.push(args); } },
    '~/context/AuthContext': { useAuth: () => ({ user: { id: 1 }, token: 'A' }) },
  });
  const render = () => { h.begin(); return feature.useRouteViewModel(); };
  render(); await flush();
  const ready = render();
  assert.equal(ready.routeData.arrivalOnly, true);
  assert.equal(ready.routeData.destinationCharger.id, 'DEMO-ARRIVAL');
  assert.equal(ready.routeData.path.length, 0);
  await ready.handleSaveTrip();
  assert.equal(calls.length, 0);
});

test('saving a route sends all stops in one request and prevents double taps', async () => {
  const h = hooks(), calls = []; let finish;
  const feature = load('src/viewModels/DisplayRouteViewModel.tsx', {
    '../models/ChargerReference': load('src/models/ChargerReference.ts'),
    '../models/NavigationGuidance': { parseGuidance: () => null },
    react: h.api, 'react-native': { Alert: { alert() {} } },
    'expo-router': { useRouter: () => ({}), useLocalSearchParams: () => ({ vehicleId: '1', startBattery: 0, endBattery: 80,
      apiData: [JSON.stringify({ trip: { origin: { lat: 3, lng: 101 }, destination: { lat: 3.2, lng: 101.2,
        charger: { source: 'ocpi', id: 'end-location' } },
        charger_stop: { source: 'ocpi', id: 'connector-hash', location_id: 'partner-location', name: 'External provider', lat: 3.1, lng: 101.1 } } })] }) },
    'expo-location': { reverseGeocodeAsync: async () => [{ name: 'Location' }] },
    '@mapbox/polyline': { decode: () => [] },
    '~/api/client': { post: (...args) => { calls.push(args); return new Promise(resolve => { finish = resolve; }); } },
    '~/services/navigationService': { showNavigationOptions() {} },
    '~/context/AuthContext': { useAuth: () => ({ user: { id: 1 }, token: 'A' }) },
  });
  const render = () => { h.begin(); return feature.useRouteViewModel(); };
  render(); await flush(); const ready = render();
  assert.equal(ready.routeData.destinationCharger.id, 'end-location');
  assert.equal(ready.routeData.chargingStopReference.id, 'partner-location', 'arrival selects the location, never its connector hash');
  const saving = ready.handleSaveTrip(); await ready.handleSaveTrip();
  assert.equal(calls.length, 1); assert.equal(calls[0][0], '/trips');
  assert.equal(calls[0][1].waypoints.length, 3); assert.equal(calls[0][1].start_battery_percent, 0);
  assert.equal(calls[0][1].waypoints[1].station_id, null, 'external station IDs must not be confused with local IDs');
  assert.equal(calls[0][1].waypoints[0].ocpi_location_id, null, 'the origin cannot inherit the destination charger');
  assert.equal(calls[0][1].waypoints[1].ocpi_location_id, 'partner-location', 'save the location ID instead of the connector hash');
  assert.equal(calls[0][1].waypoints[2].station_id, null);
  assert.equal(calls[0][1].waypoints[2].ocpi_location_id, 'end-location', 'save the selected destination separately from the stop');
  assert.equal(render().saving, true);
  finish({ status: 200, data: { data: { id: 1 } } }); await saving;
  assert.equal(render().isSaved, true); assert.equal(render().saving, false);
  await render().handleSaveTrip(); assert.equal(calls.length, 1);
});
