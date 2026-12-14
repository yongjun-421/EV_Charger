const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
for (const scenario of [
  { name: 'starting a nearby demo charge at the root navigator goes Home without a stack-pop action', block: '', failFresh: false, allowed: true },
  { name: 'a distant charger cannot send a start request even if its disabled button handler is called', block: 'Move within 100 metres.', failFresh: false, allowed: false },
  { name: 'leaving the charger before the fresh Start check prevents both charging and navigation', block: '', failFresh: true, allowed: false },
  { name: 'a distant map charger offers reservation while automatic location checking stays active', block: 'Move within 100 metres.', failFresh: false, allowed: false, mode: 'reserve' },
  { name: 'a nearby map charger allows immediate charger and vehicle selection without a booking', block: '', failFresh: false, allowed: true, mode: 'reserve' },
  { name: 'the map disables further reservations when all its chargers are reserved', block: 'Move within 100 metres.', failFresh: false, allowed: false, mode: 'reserve', reserved: true },
  { name: 'partner charger details use local-style cards and navigation actions when away from the charger', block: 'Move within 100 metres.', failFresh: false, allowed: false, fullPage: true },
  { name: 'partner charger details keep nearby charging and the scanned connector identity', block: '', failFresh: false, allowed: true, fullPage: true },
  { name: 'a trip charging start keeps the entered 98 percent instead of the demo default', block: '', failFresh: false, allowed: true, initialSoc: 98 },
  { name: 'arrival from a trip uses read-only vehicle and battery details and sends the 80 percent limit', block: '', failFresh: false, allowed: true, initialSoc: 50, targetSoc:80 },
]) test(scenario.name, async () => {
  const replaces = [], starts = [], pushes = [], tariffRequests = []; let locationWatches = 0;
  const station = { id: 'charger-c', latitude: 3.146464, longitude: 101.695892, is_simulated: true, connectors: [{ id: 'connector-1', availability: 'available', standard: 'CCS2', label: scenario.fullPage ? 'Arrival-CCS / 1' : 'Bay 1', power_kw: 50,
    tariffs: [{ id: 'DC', status: 'active', currency: 'MYR', elements: [{ label: 'Standard price', rates: [
      { type: 'ENERGY', price: 0.5 }, { type: 'FLAT', price: 1 },
    ] }] }],
  }], last_updated: '2026-11-13T00:00:00Z' };
  const states = []; let stateIndex = 0;
  const react = { createElement: (type, props, ...children) => ({ type, props: { ...props, children }, children }),
    useState: value => { const i = stateIndex++; if (!(i in states)) states[i] = value;
      return [states[i], next => { states[i] = typeof next === 'function' ? next(states[i]) : next; }]; },
    useRef: value => ({ current: value }), useEffect: fn => { fn(); } };
  const mocks = {
    './ChargingBatteryFields': 'BatteryFields',
    '../models/ChargingStart': require('./helpers/charging-start.cjs'),
    './ChargerDetailsStyles': { chargerDetailsStyles: {} },
    react, 'react-native': { ActivityIndicator: 'Spinner', Text: 'Text', View: 'View', TouchableOpacity: 'Button', StyleSheet: { create: value => value } },
    '@gorhom/bottom-sheet': { TouchableOpacity: 'Button' }, '@expo/vector-icons': { MaterialIcons: 'Icon' },
    // A root navigator supports replace; there is no stack to dismiss.
    'expo-router': { router: { replace: value => replaces.push(value), push: value => pushes.push(value) } },
    '../viewModels/useTariffViewModel': { useTariffViewModel: (...args) => { tariffRequests.push(args); return { location: station, connector: station.connectors[0], notice: 'Partner information refreshed.' }; } },
    '../models/DemoChargingAvailability': { demoStartBlockReason: () => '' },
    '../models/ChargingProximity': { chargingPoint: () => ({ latitude: station.latitude, longitude: station.longitude }) },
    '../viewModels/useChargingProximity': { useChargingProximity: () => { locationWatches++; return { blockReason: scenario.block, checkNow: async () => {
      if (scenario.failFresh) throw Error('Move within 100 metres.');
      return { latitude: 3, longitude: 101, accuracy: 5, timestamp: Date.now() };
    } }; } },
    '../viewModels/useChargingVehicles': { useChargingVehicles: () => ({ rows: [], selected: { id: 12 }, blockReason: '' }) },
    '../viewModels/useReservationAvailability': { useReservationAvailability: () => ({ loading: false, error: '', isReserved: () => !!scenario.reserved }) },
    '../context/QueueContext': { useQueue: () => ({ ticket: null, busy: false }) },
    '../context/AuthContext': { useAuth: () => ({ user: { id: 1 }, token: 'test' }) },
    '@react-navigation/native': { useIsFocused: () => true }, './PartnerBookmarkButton': 'Bookmark', './VehicleDropdown': 'VehicleDropdown',
    '../services/RoamingSessionService': { startDemoSession: async (...args) => { starts.push(args); return { id: 'session-1' }; }, sessionError: () => 'Failed' },
  };
  const model = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/models/DemoChargingAvailability.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, { module: model, exports: model.exports });
  mocks['../models/DemoChargingAvailability'] = model.exports;
  const cardModule = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/components/ChargerDetailsCard.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.React },
  }).outputText, { module: cardModule, exports: cardModule.exports, require: name => {
    if (name === 'react-native') return { ...mocks[name], TouchableOpacity: 'Button' };
    if (name in mocks) return mocks[name]; throw Error(name);
  } });
  mocks['./ChargerDetailsCard'] = cardModule.exports;
  const priceModule = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/components/ChargerTariffPrices.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.React },
  }).outputText, { module: priceModule, exports: priceModule.exports, require: name => {
    if (name in mocks) return mocks[name]; throw Error(name);
  } });
  mocks['./ChargerTariffPrices'] = priceModule.exports;
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/components/MapProviderDetails.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.React },
  }).outputText, { module, exports: module.exports, require: name => { if (name in mocks) return mocks[name]; throw Error(name); } });
  const outer = module.exports.default({ station, onRefresh: async () => {}, mode: scenario.mode,
    initialSoc: scenario.initialSoc, initialVehicleId: scenario.initialSoc !== undefined ? 12 : undefined,
    targetSoc: scenario.targetSoc,
    fullPage: scenario.fullPage, initialConnectorId: scenario.fullPage ? 'connector-1' : '' });
  const expand = node => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') return expand(node.type(node.props));
    return { ...node, children: node.children.map(expand) };
  };
  const nodes = value => !value || typeof value !== 'object' ? [] : Array.isArray(value) ? value.flatMap(nodes) : [value, ...value.children.flatMap(nodes)];
  const text = value => value == null || value === false ? '' : typeof value !== 'object' ? String(value) : Array.isArray(value) ? value.map(text).join('') : text(value.children);
  const render = () => { stateIndex = 0; return expand(outer); };
  let tree = render();
  if (!scenario.fullPage && scenario.initialSoc == null && !(scenario.mode === 'reserve' && scenario.block)) {
    station.connectors.push({ ...station.connectors[0], id: 'other', label: 'Bay 3', availability: 'occupied', waiting_count: 2, queue_open: true });
    tree = render();
    assert.doesNotMatch(text(tree), /Join queue/);
    assert.match(text(tree), /In use by another driver · 2 waiting/);
    nodes(tree).find(n => n.type === 'Button' && text(n) === 'Charge now · Bay 1').props.onPress();
    station.connectors.pop();
    tree = render();
  }
  const startLabel = scenario.fullPage || scenario.initialSoc != null ? 'Charge now' : 'Start charging';
  const fields = () => nodes(tree).find(node => node.type === 'BatteryFields');
  if (fields()) {
    const blankStart = nodes(tree).find(node => node.type === 'Button' && text(node) === startLabel);
    assert.equal(blankStart.props.disabled, true, 'both battery levels are required');
    fields().props.onCurrentChange('50'); tree = render();
    fields().props.onTargetChange('80'); tree = render();
  }
  assert.equal(nodes(tree).some(node => node.type === 'Button' && text(node) === 'Estimate charging cost'), false,
    'charging estimates belong in Trip Planner, not the map charger card');
  assert.doesNotMatch(text(tree), /Simulated provider · No real charging or payment|Partner information refreshed|Refresh provider information/);
  assert.match(text(tree), /Connectors \(1\)/, 'all charger cards show the connector list, including distant partner chargers');
  assert.match(text(tree), scenario.fullPage ? /Arrival-CCS \/ 1 · 50 kW/ : /Bay 1 · 50 kW/);
  assert.match(text(tree), /MYR 0.50 \/ kWh \+ MYR 1.00 \/ session/);
  assert.match(text(tree), /Prices exclude VAT/);
  assert.ok(nodes(tree).some(node => node.type === 'Icon' && node.props.name === 'ev-station'));
  const reservationOnly = (scenario.mode === 'reserve' || scenario.fullPage) && !!scenario.block;
  if (reservationOnly) {
    assert.doesNotMatch(text(tree), /Choose a connector|Start charging|Check my location/);
    assert.equal(locationWatches, 1);
  }
  const action=nodes(tree).find(node => node.type === 'Button' && text(node) === (reservationOnly ? 'Reserve for later' : startLabel));
  if(scenario.reserved){assert.equal(action.props.disabled,true);assert.match(text(tree),/All chargers are reserved/);}
  action.props.onPress();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(starts.length, scenario.allowed ? 1 : 0);
  if (scenario.allowed) assert.equal(starts[0][4], scenario.initialSoc ?? 50);
  if (scenario.allowed) assert.equal(starts[0][5], scenario.initialSoc != null ? scenario.targetSoc ?? 100 : 80);
  if (scenario.initialSoc != null) {
    assert.equal(nodes(tree).some(node=>node.type==='VehicleDropdown'||node.type==='BatteryFields'),false);
    assert.doesNotMatch(text(tree),/Choose your vehicle|Add vehicle|Adjust to match/);
    assert.match(text(tree),/Your planned vehicle/);
  }
  assert.equal(replaces.length, scenario.allowed ? 1 : 0);
  if (scenario.allowed) assert.equal(replaces[0], '/(tabs)');
  if (reservationOnly && !scenario.reserved) { assert.equal(pushes[0].pathname, '/schedulePartnerReservation'); assert.equal(pushes[0].params.connectorId, undefined); }
  if(scenario.reserved)assert.equal(pushes.length,0);
  if (scenario.mode === 'reserve') {
    nodes(tree).find(node => node.type === 'Button' && text(node) === 'View charger details').props.onPress();
    assert.equal(pushes.at(-1).pathname, '/partnerCharger');
    assert.equal(JSON.parse(pushes.at(-1).params.station).id, station.id);
  }
  if (scenario.fullPage) {
    assert.doesNotMatch(text(tree), /Standard price|View charger details/);
    assert.equal((text(tree).match(/Prices exclude VAT\./g) || []).length, 1);
    assert.equal(nodes(tree).find(node => node.type === 'Bookmark').props.appearance, 'button');
    assert.equal(tariffRequests[0][3], 'connector-1');
    nodes(tree).find(node => node.type === 'Button' && text(node) === 'Navigate to charger').props.onPress();
    assert.equal(pushes.at(-1).pathname, '/map/map');
    assert.equal(pushes.at(-1).params.stationLatitude, String(station.latitude));
    assert.equal(pushes.at(-1).params.stationLongitude, String(station.longitude));
    if (scenario.allowed) { assert.equal(starts[0][0], station.id); assert.equal(starts[0][1], 'connector-1'); }
  }
});
