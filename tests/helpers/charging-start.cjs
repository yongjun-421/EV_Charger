const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const compiled = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/models/ChargingStart.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { module: compiled, exports: compiled.exports });
module.exports = compiled.exports;
