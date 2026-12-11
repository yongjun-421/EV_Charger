const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const jsx = (type, props) => ({ type, props });
const nodes = node => !node || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(nodes) : [node, ...nodes(node.props?.children)];
function harness(options = {}) {
  const states = [], refs = [], pushes = []; let cursor = 0, checks = 0;
  const vehicles = { rows: [{ id: 21, name: 'Demo EV', licensePlate: 'TEST 123' }], selected: { id: 21 }, blockReason: '', loading: false, select() {}, ...options.vehicles };
  const station = { id: 1427, name: 'Local Demo Charger A', chargers: [
    { id: 1105, status: 'available', availability: 'reserved', can_start: false },
    { id: 1106, status: 'available', can_start: true },
  ], ...options.station };
  const module = { exports: {} };
  const mocks = {
    react: {
      useState(initial) { const i = cursor++; if (!(i in states)) states[i] = initial; return [states[i], value => { states[i] = value; }]; },
      useRef(initial) { const i = cursor++; if (!(i in refs)) refs[i] = { current: initial }; return refs[i]; },
    },
    'react/jsx-runtime': { jsx, jsxs: jsx }, 'react-native': { Text: 'Text', TouchableOpacity: 'Button' },
    'expo-router': { router: { push: value => pushes.push(value) } }, '@react-navigation/native': { useIsFocused: () => true },
    '../context/AuthContext': { useAuth: () => ({ user: { id: 7 }, token: 'test' }) },
    '../viewModels/useChargingProximity': { useChargingProximity: () => ({ distance: 34, blockReason: options.block || '', checkNow: async () => {
      checks++; if (options.failCheck) throw Error('Moved away'); return {};
    } }) },
    '../models/ChargingProximity': { chargingPoint: () => ({ latitude: 3, longitude: 101 }) },
    '../viewModels/useChargingVehicles': { useChargingVehicles: () => vehicles },
    './LocalMapDetails': 'LocalDetails', './VehicleDropdown': 'Vehicles', './ChargerDetailsStyles': { chargerDetailsStyles: {} },
    './ChargingBatteryFields': 'BatteryFields', '../models/ChargingStart': require('./helpers/charging-start.cjs'),
  };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/components/LocalChargingDetails.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { module, exports: module.exports, require: name => { if (name in mocks) return mocks[name]; throw Error(name); } });
  const render = () => { cursor = 0; return module.exports.default({ station, ...options.trip }); };
  let entered = false;
  return { pushes, vehicles, get checks() { return checks; }, render() {
    let tree = render();
    if (!entered && !options.empty) {
      let fields = nodes(tree).find(n => n.type === 'BatteryFields');
      if (fields) { fields.props.onCurrentChange('50'); tree = render();
        fields = nodes(tree).find(n => n.type === 'BatteryFields'); fields.props.onTargetChange('80'); tree = render(); }
      entered = true;
    }
    return tree;
  } };
}

test('local charging forwards the trip battery only for the planned vehicle', async () => {
  for (const [vehicleId, expected] of [[21, '98'], [99, undefined]]) {
    const h = harness({ trip: { initialSoc: 98, initialVehicleId: vehicleId } });
    await nodes(h.render()).find(node => node.props?.accessibilityLabel === 'Start charging').props.onPress();
    if (expected === undefined) assert.equal(h.pushes.length, 0, 'a missing planned vehicle cannot be substituted');
    else assert.equal(h.pushes[0].params.initialSoc, expected);
  }
});

test('a local planned arrival shows read-only vehicle and battery details and preserves the target',async()=>{
  const h=harness({trip:{initialSoc:50,targetSoc:80,initialVehicleId:21}});
  const tree=h.render();assert.equal(nodes(tree).some(n=>n.type==='Vehicles'),false);
  await nodes(tree).find(n=>n.props?.accessibilityLabel==='Start charging').props.onPress();
  assert.equal(h.pushes[0].params.initialSoc,'50');assert.equal(h.pushes[0].params.targetSoc,'80');
});

test('a local map start requires both battery values and forwards the exact entered range',async()=>{
  const h=harness({empty:true});let tree=h.render();
  const field=()=>nodes(tree).find(n=>n.type==='BatteryFields');
  const button=()=>nodes(tree).find(n=>n.props?.accessibilityLabel==='Start charging');
  assert.equal(button().props.disabled,true);await button().props.onPress();assert.equal(h.pushes.length,0);
  field().props.onCurrentChange('50');tree=h.render();assert.equal(button().props.disabled,true);
  field().props.onTargetChange('50');tree=h.render();assert.equal(button().props.disabled,true);
  field().props.onTargetChange('80');tree=h.render();assert.equal(button().props.disabled,false);
  await button().props.onPress();assert.equal(h.pushes[0].params.initialSoc,'50');assert.equal(h.pushes[0].params.targetSoc,'80');
});

test('changing the selected map vehicle clears the previous vehicle battery entries',()=>{
  const h=harness();h.render();h.vehicles.selected={id:22};
  const tree=h.render(),fields=nodes(tree).find(n=>n.type==='BatteryFields');
  assert.equal(fields.props.current,'');assert.equal(fields.props.target,'');
  assert.equal(nodes(tree).find(n=>n.props?.accessibilityLabel==='Start charging').props.disabled,true);
});

test('a nearby local charger offers connector and vehicle selection and starts the selected local connector', async () => {
  const h = harness(), tree = h.render();
  assert.equal(tree.props.selectedChargerId, 1106, 'skip a connector reserved by someone else');
  const button = nodes(tree).find(node => node.props?.accessibilityLabel === 'Start charging');
  assert.equal(button.props.disabled, false);
  const pending = button.props.onPress(); await button.props.onPress(); await pending;
  assert.equal(h.checks, 1); assert.equal(h.pushes.length, 1);
  assert.equal(h.pushes[0].pathname, '/activate'); assert.equal(h.pushes[0].params.chargerId, '1106');
  assert.equal(h.pushes[0].params.vehicleId, '21');
});

test('far away, missing vehicle, fully reserved connectors and a failed fresh location check cannot start local charging', async () => {
  const far = harness({ block: 'You must be within 100 metres.' });
  assert.equal(nodes(far.render()).some(node => node.props?.accessibilityLabel === 'Start charging'), false);
  for (const options of [{ vehicles: { selected: null, blockReason: 'Choose your vehicle' } },
    { station: { chargers: [{ id: 1, status: 'available', can_start: false }] } }]) {
    const h = harness(options), button = nodes(h.render()).find(node => node.props?.accessibilityLabel === 'Start charging');
    assert.equal(button.props.disabled, true); await button.props.onPress(); assert.equal(h.pushes.length, 0);
  }
  const h = harness({ failCheck: true });
  await nodes(h.render()).find(node => node.props?.accessibilityLabel === 'Start charging').props.onPress();
  assert.equal(h.pushes.length, 0);
});

test('an owner can select their reserved connector when the backend confirms its booking window is usable', () => {
  const h = harness({ station: { chargers: [{ id: 1105, status: 'reserved', can_start: true, booking: { mine: true } }] } });
  const tree = h.render(); assert.equal(tree.props.selectedChargerId, 1105);
  assert.equal(nodes(tree).find(node => node.props?.accessibilityLabel === 'Start charging').props.disabled, false);
});
