const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, mocks = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.React },
  }).outputText, { module, exports: module.exports, require: name => {
    if (name in mocks) return mocks[name];
    throw Error(name);
  } });
  return module.exports;
}
const { chargingProgress } = load('src/models/ChargingProgress.ts');
const { parseDemoSession } = load('src/services/RoamingSessionService.ts', { '../api/client': {}, '../models/ChargingProximity': require('./helpers/charging-proximity.cjs') });

test('progress shows remaining charge to the selected target and confirms reaching it', () => {
  const s = session(); s.battery.target_percent = 80;
  assert.equal(chargingProgress(s, Date.now()).remaining, '20.0% left to target 80%');
  s.battery.percent = 80; s.battery.remaining_percent = 20; s.status = 'completed';
  assert.equal(chargingProgress(s, Date.now()).remaining, 'Target 80% reached');
});
const start = '2026-11-13T10:00:00Z';
const session = () => ({ id: 'demo-1', location_id: 'charger-c', station: 'Charger C', provider: 'Simulated network',
  connector: 'CCS2', power_kw: 50, is_simulated: true, status: 'active', kwh: 6,
  started_at: start, updated_at: '2026-11-13T10:10:00Z', ended_at: null, created_at: start, warning: null,
  battery: { source: 'simulated', percent: 60, remaining_percent: 40, starting_percent: 50, capacity_kwh: 60, capacity_assumed: false },
});
test('Home and details use the same server percentage without advancing energy on the clock', () => {
  const s = parseDemoSession(session());
  const p = chargingProgress(s, Date.parse(start) + 660000);
  assert.equal(p.percent, '60.0%'); assert.equal(p.remaining, '40.0% left to full');
  assert.equal(p.duration, '00:11:00'); assert.equal(p.live, true);
  assert.equal(chargingProgress(s, Date.parse(start) + 3600000).percent, '60.0%');
});
test('stop, completion and stale readings freeze the timer and stop the charging animation', () => {
  const s = session(), now = Date.parse(start) + 3600000;
  for (const state of [{ ...s, status: 'pending_stop' }, { ...s, warning: 'Provider offline' }, { ...s, status: 'completed', ended_at: s.updated_at }]) {
    const p = chargingProgress(state, now);
    assert.equal(p.live, false); assert.equal(p.duration, '00:10:00');
  }
  assert.equal(chargingProgress(s, now, true).live, false);
  assert.equal(chargingProgress(s, now, true).duration, '00:10:00');
});
test('pending and older sessions stay unknown and full battery has zero left', () => {
  const s = session();
  const pending = chargingProgress({ ...s, status: 'pending_start', started_at: null, kwh: null, battery: null }, Date.now());
  assert.equal(pending.percent, '—%'); assert.equal(pending.duration, '—'); assert.equal(pending.live, false);
  assert.equal(chargingProgress({ ...s, battery: undefined }, Date.now()).percent, '—%');
  const full = chargingProgress({ ...s, battery: { ...s.battery, percent: 100, remaining_percent: 0 } }, Date.now());
  assert.equal(full.full, true); assert.equal(full.remaining, 'Battery full');
});
test('invalid percentages cannot enter either screen and legacy responses still parse', () => {
  const s = session();
  for (const b of [{ percent: 101 }, { remaining_percent: 99 }, { capacity_kwh: 0 }, { source: 'measured' }, { percent: NaN }, { capacity_assumed: 'false' }]) {
    assert.throws(() => parseDemoSession({ ...s, battery: { ...s.battery, ...b } }), /Invalid demo session/);
  }
  assert.equal(parseDemoSession({ ...s, battery: undefined }).battery, undefined);
});

test('the shared card sends integer native accessibility ranges while keeping fractional battery text and ring values', () => {
  const react = { createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useEffect() {}, useRef: value => ({ current: value }), useState: value => [value, () => {}] };
  const Card = load('src/components/OngoingDemoSessionCard.tsx', {
    react,
    'react-native': { View: 'View', Text: 'Text', TouchableOpacity: 'TouchableOpacity',
      AccessibilityInfo: {}, AppState: { currentState: 'active' }, Animated: { Value: class {}, View: 'AnimatedView' },
      useWindowDimensions: () => ({ width: 411, fontScale: 1 }) },
    '@react-navigation/native': { useIsFocused: () => true },
    '@expo/vector-icons': { MaterialIcons: 'MaterialIcons', MaterialCommunityIcons: 'MaterialCommunityIcons' },
    'react-native-circular-progress-indicator': { CircularProgressBase: 'Ring' },
    '../models/ChargingProgress': { chargingProgress },
    '../api/client': { apiNow: () => Date.parse(start) },
  }).default;
  const nodes = tree => !tree || typeof tree !== 'object' ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...tree.children.flatMap(nodes)];
  for (const percent of [0, 50.1, 50.2, 99.9, 100]) {
    const s = { ...session(), battery: { ...session().battery, percent, remaining_percent: Number((100 - percent).toFixed(1)) } };
    for (const onStop of [undefined, () => {}]) {
      const rendered = nodes(Card({ session: { ...s, cost_estimate: { currency: 'MYR', total: 1.23 } }, onStop, stopping: true }));
      const nativeValue = rendered.find(node => node.props.accessibilityRole === 'progressbar').props.accessibilityValue;
      for (const field of ['min', 'max', 'now']) assert.equal(Number.isInteger(nativeValue[field]), true);
      assert.equal(nativeValue.now / nativeValue.max * 100, percent);
      assert.match(nativeValue.text, new RegExp(percent.toFixed(1).replace('.', '\\.')));
      assert.equal(rendered.find(node => node.type === 'Ring').props.value, percent);
      const metrics = rendered.filter(node => node.props.label).map(node => node.props);
      assert.equal(metrics.find(metric => metric.label === 'Charging time').value, '00:00:00');
      assert.equal(metrics[metrics.length - 2].label, 'Connector power');
      assert.equal(metrics.at(-1).label, 'Cost'); assert.equal(metrics.at(-1).value, 'MYR 1.23');
      const stop = rendered.find(node => node.props.onPress === onStop && node.type === 'TouchableOpacity');
      if (onStop) assert.equal(stop.props.disabled, true);
    }
  }
});
test('the running estimate distinguishes zero from unavailable and rejects invalid money', () => {
  assert.equal(parseDemoSession({ ...session(), cost_estimate: { currency: 'MYR', total: 0 } }).cost_estimate.total, 0);
  assert.equal(parseDemoSession({ ...session(), cost_estimate: null }).cost_estimate, null);
  for (const cost of [{ currency: 'MYR', total: -1 }, { currency: 'MYR', total: 1.234 }, { currency: 'USD', total: 1 }, { currency: 'MYR', total: '1' }]) {
    assert.throws(() => parseDemoSession({ ...session(), cost_estimate: cost }), /Invalid demo session/);
  }
});
