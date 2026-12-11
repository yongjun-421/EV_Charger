const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function load(file, mocks = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText,
    { module, exports: module.exports, require: name => { if (name in mocks) return mocks[name]; throw Error(name); } });
  return module.exports;
}
module.exports = load('src/models/ChargingProximity.ts', { './RouteProgress': load('src/models/RouteProgress.ts') });
