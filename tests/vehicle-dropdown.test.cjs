const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const react = { createElement: (type, props, ...children) => ({ type, props, children }) };
const mocks = { react, 'react-native': { Text: 'Text', View: 'View' }, 'react-native-element-dropdown': { Dropdown: 'Dropdown' } };
const moduleValue = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/components/VehicleDropdown.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.React },
}).outputText, { module: moduleValue, exports: moduleValue.exports, require: name => { if (name in mocks) return mocks[name]; throw Error(name); } });
const Dropdown = moduleValue.exports.default;
test('vehicle dropdown displays only the car model and plate and selects the vehicle ID', () => {
  const selected = [];
  const tree = Dropdown({ vehicles: [{ id: 12, name: 'Test EV', licensePlate: 'CAR 123', isDefault: true }], selectedId: 12, onSelect: id => selected.push(id) });
  assert.equal(tree.type, 'Dropdown'); assert.equal(tree.props.value, 12); assert.equal(tree.props.data[0].label, 'Test EV · CAR 123');
  const item = tree.props.renderItem(tree.props.data[0]);
  assert.equal(item.children[0].children[0], 'Test EV'); assert.equal(item.children[1].children[0], 'CAR 123');
  assert.doesNotMatch(JSON.stringify(item), /Default|image|battery|capacity/);
  tree.props.onChange(tree.props.data[0]); assert.equal(selected[0], 12);
  assert.equal(Dropdown({ vehicles: [], selectedId: null, onSelect() {} }).props.disable, true);
});
