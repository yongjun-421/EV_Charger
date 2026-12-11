const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const path = require('node:path');

function load(file, mocks = {}) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } });
  const module = { exports: {} };
  vm.runInNewContext(compiled.outputText, {
    module, exports: module.exports,
    require(name) { if (!(name in mocks)) throw new Error(`Unexpected dependency ${name}`); return mocks[name]; },
  });
  return module.exports;
}
const models = load('src/models/TariffModel.ts');
const fixture = load('src/data/demoTariffs.ts');
const copy = () => JSON.parse(JSON.stringify(fixture.demoTariffLocation));

test('failed provider refresh counts cannot be reported as success even when the HTTP request succeeds', async () => {
  let payload = { data: { refreshed: 0, failed: 1 }, message: 'Could not refresh' };
  const api = load('src/services/RoamingService.ts', { '../api/client': {
    post: async url => { assert.equal(url, '/roaming/refresh'); return { data: payload }; },
  } });
  await assert.rejects(api.refreshRoamingCatalog(), error => {
    assert.match(api.roamingError(error), /local OCPI simulator is running/);
    return true;
  });
  payload = { data: { refreshed: 1, failed: 0 }, message: 'Provider refreshed' };
  assert.equal(await api.refreshRoamingCatalog(), 'Provider refreshed');
  payload = { data: { refreshed: 1, failed: 1 }, message: 'Some providers refreshed' };
  assert.equal(await api.refreshRoamingCatalog(), 'Some providers refreshed', 'healthy selected providers still use their own freshness checks');
  payload = { data: { refreshed: 0, failed: 0 }, message: 'No provider' };
  await assert.rejects(api.refreshRoamingCatalog(), /No simulated charging provider/);
  payload = { message: 'Unverified response' };
  await assert.rejects(api.refreshRoamingCatalog(), /verify the provider refresh/);
});
function service(get) {
  return load('src/services/TariffService.ts', {
    '../api/client': { get }, '../models/TariffModel': models, '../data/demoTariffs': fixture,
  });
}

test('demo prices are isolated from the network and support different connectors and missing tariffs', async () => {
  const api = service(() => { throw new Error('Demo must not call network'); });
  const first = await api.fetchTariffLocation({ mode: 'demo' });
  assert.equal(first.connectors[0].tariffs[0].elements[0].rates[0].price, 0.5);
  assert.equal(first.connectors[1].tariffs[0].elements[0].rates[0].price, 0.4);
  assert.equal(first.connectors[2].tariffs.length, 0);
  first.connectors[0].tariffs[0].elements[0].rates[0].price = 99;
  const next = await api.fetchTariffLocation({ mode: 'demo' });
  assert.equal(next.connectors[0].tariffs[0].elements[0].rates[0].price, 0.5);
});

test('live requests encode the location identity and use only API prices', async () => {
  const payload = copy();
  payload.connectors[0].tariffs[0].currency = 'EUR';
  payload.connectors[0].tariffs[0].elements[0].rates[0].price = 0.123456;
  let called;
  const api = service(async url => { called = url; return { data: { data: payload } }; });
  const result = await api.fetchTariffLocation({ mode: 'api', locationId: 'MY/ABC/station 1' });
  assert.equal(called, '/roaming/locations/MY%2FABC%2Fstation%201/tariffs');
  assert.equal(result.connectors[0].tariffs[0].currency, 'EUR');
  assert.equal(result.connectors[0].tariffs[0].elements[0].rates[0].price, 0.123456);
});

test('missing, negative and non-numeric prices cannot appear as free charging', () => {
  for (const invalid of [undefined, null, -1, NaN, Infinity, '0.50']) {
    const data = copy();
    data.connectors[0].tariffs[0].elements[0].rates[0].price = invalid;
    assert.throws(() => models.parseTariffLocation(data), /Invalid tariff response/);
  }
  const free = copy();
  free.connectors[0].tariffs[0].elements[0].rates[0].price = 0;
  assert.equal(models.parseTariffLocation(free).connectors[0].tariffs[0].elements[0].rates[0].price, 0);
});

test('incomplete pricing and ambiguous connector identities are rejected', () => {
  for (const change of [
    data => { data.last_updated = 'not a date'; },
    data => { data.connectors[0].tariffs[0].elements = []; },
    data => { data.connectors[0].tariffs[0].elements[0].rates[0].type = 'UNSUPPORTED'; },
    data => { data.connectors[1].id = data.connectors[0].id; },
  ]) {
    const data = copy(); change(data);
    assert.throws(() => models.parseTariffLocation(data), /Invalid tariff response/);
  }
});

test('live failures never silently fall back to the sample station', async () => {
  const failure = { response: { status: 404 } };
  const api = service(async () => { throw failure; });
  await assert.rejects(api.fetchTariffLocation({ mode: 'api', locationId: 'missing' }), error => error === failure);
  assert.match(api.tariffErrorMessage(failure), /not available/);
  assert.match(api.tariffErrorMessage({ response: { status: 401 } }), /sign in again/);
  assert.match(api.tariffErrorMessage(new Error('Network Error')), /connection/);
});

test('backend simulation and stale metadata, VAT and missing-power information are preserved', () => {
  const data = copy();
  Object.assign(data, { is_simulated: true, stale: true, synced_at: '2026-10-29T00:00:00Z', warning: 'Partner unavailable' });
  data.connectors[0].power_kw = null;
  data.connectors[0].pricing_warning = 'Some tariffs are missing';
  data.connectors[0].tariffs[0].elements[0].label = '22:00–06:00 (next day) · Asia/Kuala_Lumpur';
  data.connectors[0].tariffs[0].elements[0].rates[0].tax_note = 'Excludes VAT; 6% applies';
  const parsed = models.parseTariffLocation(data);
  assert.equal(parsed.is_simulated, true);
  assert.equal(parsed.stale, true);
  assert.equal(parsed.warning, 'Partner unavailable');
  assert.equal(parsed.connectors[0].power_kw, null);
  assert.equal(parsed.connectors[0].pricing_warning, 'Some tariffs are missing');
  assert.equal(parsed.connectors[0].tariffs[0].elements[0].label, '22:00–06:00 (next day) · Asia/Kuala_Lumpur');
  assert.match(parsed.connectors[0].tariffs[0].elements[0].rates[0].tax_note, /6%/);
});

test('station list rejects malformed metadata and duplicate identities', () => {
  const api = load('src/services/RoamingService.ts', { '../api/client': {} });
  const station = { id: 'one', name: 'Demo', operator: 'Provider', address: 'Address', latitude: 3.1, longitude: 101.6,
    connectors: [{ standard: 'CCS2', power_kw: 50, availability: 'available' }], is_simulated: true, stale: false, synced_at: null, warning: null };
  assert.equal(api.parseStations({ data: [station], warnings: [] }).data[0].id, 'one');
  assert.throws(() => api.parseStations({ data: [station, station], warnings: [] }), /Invalid station response/);
  assert.throws(() => api.parseStations({ data: [{ ...station, stale: 'false' }], warnings: [] }), /Invalid station response/);
  for (const latitude of [undefined, null, '3.1', 91, NaN]) {
    assert.throws(() => api.parseStations({ data: [{ ...station, latitude }], warnings: [] }), /Invalid station response/);
  }
  assert.throws(() => api.parseStations({ data: [{ ...station, longitude: 181 }], warnings: [] }), /Invalid station response/);
});

test('map partner filters require matching connector availability, power and type without inventing reviews', () => {
  const api = load('src/services/RoamingService.ts', { '../api/client': {} });
  const station = { id: 'partner-id', connectors: [
    { standard: 'CCS2', power_kw: 50, availability: 'occupied' },
    { standard: 'Type 2', power_kw: 22, availability: 'available' },
  ] };
  const filters = { available: false, maxPower: 100, connector: 'CCS/SAE', minRating: 0 };
  assert.equal(api.filterRoamingStations([station], filters).length, 1);
  assert.equal(api.filterRoamingStations([station], { ...filters, available: true }).length, 0);
  assert.equal(api.filterRoamingStations([station], { ...filters, maxPower: 22 }).length, 0);
  assert.equal(api.filterRoamingStations([station], { ...filters, connector: 'All', available: true }).length, 1);
  assert.equal(api.filterRoamingStations([station], { ...filters, minRating: 1 }).length, 0);
});
