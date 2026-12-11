const fs = require('node:fs');
const path = require('node:path');
const QRCode = require('qrcode-terminal/vendor/QRCode');
const levels = require('qrcode-terminal/vendor/QRCode/QRErrorCorrectLevel');
const { PNG } = require('pngjs');

// Offline labels for our custom FYP simulation format; no credentials are encoded.
const catalogPath = process.argv[2] || path.resolve(__dirname, '../../evcms-web/ev-charging-backend/tools/ocpi-partner/catalog.json');
const directory = path.resolve(__dirname, '../output/ocpi-qr-labels');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const labels = [];
for (const location of catalog.locations) {
  const prefix = `FYP-OCPI:${location.country_code}:${location.party_id}:${location.id}`;
  labels.push({ code: prefix, name: location.name, detail: 'Choose a connector in the app', parts: [location.country_code, location.party_id, location.id] });
  for (const evse of location.evses) for (const connector of evse.connectors) {
    labels.push({ code: `${prefix}:${evse.uid}:${connector.id}`, name: location.name,
      detail: `${evse.physical_reference || evse.uid} / ${connector.id}`,
      parts: [location.country_code, location.party_id, location.id, evse.uid, connector.id] });
  }
}
fs.mkdirSync(directory, { recursive: true });
for (const label of labels) {
  const qr = new QRCode(-1, levels.M);
  qr.addData(label.code); qr.make();
  const quiet = 4, scale = 8, cells = qr.getModuleCount();
  const png = new PNG({ width: (cells + quiet * 2) * scale, height: (cells + quiet * 2) * scale });
  png.data.fill(255);
  for (let row = 0; row < cells; row++) for (let col = 0; col < cells; col++) {
    if (!qr.isDark(row, col)) continue;
    for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) {
      const offset = (((row + quiet) * scale + y) * png.width + (col + quiet) * scale + x) * 4;
      png.data[offset] = png.data[offset + 1] = png.data[offset + 2] = 0;
    }
  }
  label.file = label.parts.join('-').replace(/[^A-Za-z0-9_.-]/g, '_') + '.png';
  fs.writeFileSync(path.join(directory, label.file), PNG.sync.write(png));
}
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>FYP simulated charger QR labels</title><style>
body{font:16px/1.5 system-ui,sans-serif;color:#183024;background:#f6f8f6;margin:28px auto;padding:0 20px;max-width:1100px}
h1{line-height:1.2}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:20px}
article{background:white;border:1px solid #bdcebf;border-radius:12px;padding:20px;text-align:center;break-inside:avoid}
img{width:240px;max-width:100%;height:auto}h2{font-size:18px;margin:8px 0}p{margin:8px 0}code{display:block;font-size:12px;overflow-wrap:anywhere}
small{color:#536258}@media print{body{margin:0;background:white}main{grid-template-columns:repeat(2,1fr)}article{margin-bottom:12px}}
</style><h1>Simulated charger QR labels</h1>
<p>In EVCharger, open the centre QR tab and scan a label below. Or choose <b>Enter charger code</b>, paste its full code and tap <b>Open charger</b>.</p>
<p>The app opens the charger options. Select a vehicle and tap <b>Start charging</b> when ready. Availability and prices are checked in the app.</p>
<p><b>FYP simulation only.</b> Fictional chargers; no real charging or payment. These are custom application labels, not a universal OCPI QR format.</p><main>
${labels.map(label => `<article><h2>${escape(label.name)}</h2><p>${escape(label.detail)}</p><img src="${escape(label.file)}" alt="QR code for ${escape(label.detail)}"><code>${escape(label.code)}</code><small>Simulated provider · no real charging or payment</small></article>`).join('\n')}
</main></html>`;
fs.writeFileSync(path.join(directory, 'index.html'), html);
fs.writeFileSync(path.join(directory, 'labels.json'), JSON.stringify(labels, null, 2));
process.stdout.write(`Generated ${labels.length} simulated labels in ${directory}\n`);
