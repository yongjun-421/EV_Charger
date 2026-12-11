const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const react = { createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }), useCallback: fn => fn };
function load(file, mocks) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.React },
  }).outputText, { module, exports: module.exports, require(name) { if (name in mocks) return mocks[name]; throw Error(name); } });
  return module.exports;
}
const nodes = n => !n || typeof n !== 'object' ? [] : Array.isArray(n) ? n.flatMap(nodes) : [n, ...n.children.flatMap(nodes)];
const text = n => n == null || n === false ? '' : typeof n !== 'object' ? String(n) : Array.isArray(n) ? n.map(text).join('') : text(n.children);
const summary = load('src/components/trip/TripEstimateSummary.tsx', {
  '../../models/TripConnector': load('src/models/TripConnector.ts', {}),
  react, 'react-native': { Text: 'Text', View: 'View', StyleSheet: { create: v => v } },
}).default;
const estimate = () => ({ battery_capacity_kwh: 40, current_soc: 50, target_soc: 80, duration_minutes: 14.4, cost: 6,
  currency: 'MYR', energy_kwh: 12, stops: [{ station: 'Charger A', arrival_soc: 45, from_soc: 50, target_soc: 80,
    energy_kwh: 12, power_kw: 50, duration_minutes: 14.4, cost: 6 }] });

test('Plan Trip summary presents driving time, charging time, price and battery calculation together', () => {
  const tree = summary({ driveMinutes: 16.67, estimate: estimate() });
  const content = text(tree);
  assert.match(content, /40 kWh battery · Current 50% · Charge to 80%/);
  assert.match(content, /Driving time17 min/); assert.match(content, /Charging time15 min/);
  assert.match(content, /Charging costRM 6.00/); assert.match(content, /Total time32 min/);
  assert.match(content, /Charging range 50% → 80%/); assert.match(content, /Estimated battery on arrival: 45%/);
  assert.match(content, /12.00 kWh to add · 50 kW connector/);
});

test('missing prices and power remain unavailable while a route without charging has an explicit zero', () => {
  const unknown = estimate(); unknown.cost = unknown.duration_minutes = null;
  unknown.stops[0].unavailable_reason = 'Current pricing could not be verified.';
  const content = text(summary({ driveMinutes: 0, estimate: unknown }));
  assert.match(content, /Driving time0 min/); assert.match(content, /Charging timeUnavailableCharging costUnavailable/);
  assert.doesNotMatch(content, /RM 0.00|Total time/); assert.match(content, /Current pricing could not be verified/);
  const noCharge = { ...estimate(), cost: 0, duration_minutes: 0, energy_kwh: 0, stops: [] };
  const direct = text(summary({ driveMinutes: 12, estimate: noCharge }));
  assert.match(direct, /Charging time0 minCharging costRM 0.00/); assert.match(direct, /No charging stop is needed/);
});

test('a selected-range quote does not claim to include additional charging needed on the way', () => {
  const data = { ...estimate(), excludes_en_route_charging: true };
  const content = text(summary({ driveMinutes: 60, estimate: data }));
  assert.match(content, /Charging range 50% → 80%/);
  assert.match(content, /Driving \+ selected charge/);
  assert.match(content, /Additional charging needed on the way is not included/);
});

test('Trip Planner asks for current and target battery levels before Plan trip', () => {
  let planned = 0; const values = [];
  const screen = load('src/components/trip/NewTrip.tsx', {
    react, 'react-native': { View: 'View', Text: 'Text', TouchableOpacity: 'Button', ScrollView: 'Scroll', SafeAreaView: 'Safe', ActivityIndicator: 'Spinner' },
    '@expo/vector-icons': { MaterialIcons: 'Icon' }, '@react-native-community/slider': 'Slider',
    '~/components/TextField': 'Field', '../Modal/PopUpModal': 'Modal', './TripChargerPicker': 'Picker',
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
    '~/viewModels/NewTripViewModel': { useNewTripViewModel: () => ({
      token: 'member', waypoints: [{ id: 1, name: '' }, { id: 2, name: 'Charger A' }], useCurrentLocation: true,
      sliderValue: 50, targetSOC: 80, vehicle: { model: 'Test EV', license_plate: 'TEST', battery: 40, connectorType: 'Type 2' }, canPlanTrip: true,
      onPlanTripPress: () => planned++, setSliderValue: v => values.push(['current', v]), setTargetSOC: v => values.push(['target', v]),
    }) },
  }).default;
  const tree = screen(); const sliders = nodes(tree).filter(n => n.type === 'Slider');
  assert.match(text(tree), /Charger type: Type 2/);
  assert.equal(nodes(tree).some(n => n.props.accessibilityLabel === 'Choose charger type'), false);
  assert.equal(sliders.length, 2);
  assert.equal(sliders[0].props.accessibilityLabel, 'Current vehicle battery level');
  assert.equal(sliders[1].props.accessibilityLabel, 'Target battery level after charging');
  sliders[0].props.onValueChange(25); sliders[1].props.onValueChange(90);
  assert.deepEqual(values, [['current', 25], ['target', 90]]);
  assert.equal(planned, 0);
  const button = nodes(tree).find(n => n.type === 'Button' && text(n) === 'Plan trip');
  assert.equal(button.props.disabled, false, 'planning does not wait for a manual charger selection');
  button.props.onPress();
  assert.equal(planned, 1);
});
