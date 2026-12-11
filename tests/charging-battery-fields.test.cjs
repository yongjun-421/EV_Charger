const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const model = require('./helpers/charging-start.cjs');
const jsx = (type, props) => ({ type, props });
const nodes = n => !n || typeof n !== 'object' ? [] : Array.isArray(n) ? n.flatMap(nodes) : [n, ...nodes(n.props?.children)];
const compiled = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/components/ChargingBatteryFields.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText, { module: compiled, exports: compiled.exports, require(name) {
  if (name === 'react') return {};
  if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
  if (name === 'react-native') return { View: 'View', Text: 'Text', TextInput: 'Input', StyleSheet: { create: x => x } };
  throw Error(name);
} });
test('battery fields use number keyboards and reject letters, signs, decimals and percentage symbols', () => {
  const changes = [], component = compiled.exports.default;
  const props = { current: '50', target: '80', onCurrentChange: v => changes.push(v), onTargetChange() {} };
  const inputs = nodes(component(props)).filter(n => n.type === 'Input');
  assert.equal(inputs.length, 2);
  for (const input of inputs) {
    assert.equal(input.props.keyboardType, 'number-pad'); assert.equal(input.props.inputMode, 'numeric');
    assert.equal(input.props.maxLength, 3); assert.equal(input.props.editable, true);
  }
  for (const value of ['51','0','','abc','50.5','-1','1e2','50%']) inputs[0].props.onChangeText(value);
  assert.deepEqual(changes, ['51','0','']);
  assert.ok(nodes(component({ ...props, disabled: true })).filter(n => n.type === 'Input').every(n => !n.props.editable));
});
test('both percentages are required and charging can only begin below a higher target of at most 100', () => {
  assert.equal(model.chargingRangeError(0,80), null); assert.equal(model.chargingRangeError(99,100), null);
  for (const range of [['','80'],['50',''],['101','100'],['50','101'],['80','80'],['80','50'],['100','100']]) {
    assert.equal(typeof model.chargingRangeError(...range), 'string');
  }
});
