const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, mocks = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText, { module, exports: module.exports, require(name) {
    if (!(name in mocks)) throw Error(name); return mocks[name];
  } });
  return module.exports;
}
const progress = load('src/models/RouteProgress.ts');
const model = load('src/models/NavigationGuidance.ts', { './RouteProgress': progress });
const path = [{ latitude: 3, longitude: 101 }, { latitude: 3.01, longitude: 101 }];
const step = (type, distance_m, duration_s, modifier = '', name = '') => ({
  ...path[0], type, distance_m, duration_s, modifier, name, exit: null,
});
const firstLeg = { distance_m: 500, duration_s: 100, steps: [
  step('depart', 200, 20), step('turn', 300, 80, 'left', 'Jalan Test'), step('arrive', 0, 0),
] };
const secondLeg = { distance_m: 500, duration_s: 200, steps: [
  step('depart', 100, 50), step('turn', 400, 150, 'right', 'Jalan Next'), step('arrive', 0, 0),
] };
const fixture = () => structuredClone({ distance_m: 1000, duration_s: 300, legs: [firstLeg, secondLeg] });

test('Google turn instructions are preserved while arrival remains specific to the charging stop', () => {
  const data = fixture();
  data.legs[0].steps[1].instruction = 'Turn left onto Leboh Pasar Besar';
  const guidance = model.parseGuidance(data, path);
  assert.ok(guidance);
  const turn = model.guidanceProgress(guidance, 100, 1000, true).upcomingTurn;
  assert.equal(turn.instruction, 'Turn left onto Leboh Pasar Besar');
  assert.equal(turn.icon, 'turn-left');
  assert.equal(model.guidanceProgress(guidance, 210, 1000, true).upcomingTurn.instruction, 'Arrive at the charging stop');
  for (const invalid of [123, 'x'.repeat(2001)]) {
    data.legs[0].steps[1].instruction = invalid;
    assert.equal(model.parseGuidance(data, path), null);
  }
});

test('turn distance and remaining driving time advance with position and switch legs after charging', () => {
  const data = model.parseGuidance(fixture(), path);
  assert.ok(data);
  const before = model.guidanceProgress(data, 100, 1000, true);
  assert.equal(before.upcomingTurn.instruction, 'Turn left onto Jalan Test');
  assert.equal(before.upcomingTurn.distance, 100);
  assert.equal(before.remainingSeconds, 90);
  const atTurn = model.guidanceProgress(data, 200, 1000, true);
  assert.equal(atTurn.upcomingTurn.distance, 0);
  const after = model.guidanceProgress(data, 210, 1000, true);
  assert.equal(after.upcomingTurn.instruction, 'Arrive at the charging stop');
  assert.ok(after.remainingSeconds < atTurn.remainingSeconds);
  assert.equal(model.guidanceProgress(data, 500, 1000, true).remainingSeconds, 0);
  const continued = model.guidanceProgress(data, 500, 1000, false);
  assert.equal(continued.upcomingTurn.instruction, 'Turn right onto Jalan Next');
  assert.equal(continued.upcomingTurn.distance, 100);
  assert.equal(continued.remainingSeconds, 200);
  assert.equal(model.guidanceProgress(data, 1000, 1000, false).remainingSeconds, 0);
});

test('invalid instructions fall back instead of inventing turns or travel times', () => {
  for (const modify of [
    value => { value.legs[0].steps[1].duration_s = -1; },
    value => { value.legs[0].steps[1].latitude = 40; },
    value => { value.legs[0].steps[1].exit = -1; },
    value => { value.legs[0].duration_s = 1000; },
    value => { value.legs[0].steps[0].type = 'turn'; },
  ]) {
    const value = fixture(); modify(value);
    assert.equal(model.parseGuidance(value, path), null);
  }
  const missing = model.guidanceProgress(null, 100, 1000, false);
  assert.equal(missing.upcomingTurn, null);
  assert.equal(missing.remainingSeconds, null);
});

test('roundabouts, U-turns, exits and travel-time labels are readable', () => {
  assert.equal(model.maneuverText({ ...step('roundabout', 100, 10), exit: 3 }), 'At the roundabout, take exit 3');
  assert.equal(model.maneuverText(step('turn', 100, 10, 'uturn')), 'Make a U-turn');
  assert.equal(model.maneuverText(step('off ramp', 100, 10, 'right')), 'Take the exit on the right');
  assert.equal(model.formatTurnDistance(10), 'Now');
  assert.equal(model.formatTurnDistance(200), 'In 200 m');
  assert.equal(model.formatTravelTime(61), '2 min');
  assert.equal(model.formatTravelTime(3660), '1 hr 1 min');
});

test('guidance card hides obsolete instructions while rerouting, off route, arrived or without reliable GPS', () => {
  const jsx = (type, props) => ({ type, props });
  const card = load('src/components/NavigationGuidanceCard.tsx', {
    react: {}, 'react/jsx-runtime': { jsx, jsxs: jsx }, 'react-native': { View: 'View', Text: 'Text' },
    '@expo/vector-icons': { MaterialIcons: 'Icon' }, '../models/NavigationGuidance': model,
  }).default;
  const navigation = { active: true, arrived: false, atCharger: false, offRoute: false,
    rerouting: false, loading: false, error: '', remainingSeconds: 120,
    upcomingTurn: { instruction: 'Turn left', distance: 200, icon: 'turn-left' } };
  assert.match(JSON.stringify(card({ navigation })), /Turn left/);
  const oriented = JSON.stringify(card({ navigation: { ...navigation, facingHint: 'Route direction: behind you' } }));
  assert.match(oriented, /Route direction: behind you/);
  assert.match(oriented, /Turn left/, 'compass orientation does not invert the road maneuver');
  for (const changed of [{ active: false }, { arrived: true }, { atCharger: true }, { offRoute: true },
    { rerouting: true }, { loading: true }, { error: 'GPS unavailable' }]) {
    assert.equal(card({ navigation: { ...navigation, ...changed } }), null);
  }
  assert.match(JSON.stringify(card({ navigation: { ...navigation, upcomingTurn: null } })), /Turn instructions unavailable/);
});
