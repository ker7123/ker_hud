const { chromium } = require('playwright');
const OUT = { view: 'tesla-view', sport: 'gauge-sport', eco: 'eco-pro', parking: 'parking', limit: 'speed-limit', danger: 'danger' };
(async () => { const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: 1224, height: 780 }, deviceScaleFactor: 2 }); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => console.log(m.text()));
  for (const look of process.argv[2] ? [process.argv[2]] : Object.keys(OUT)) { await p.goto('file://' + __dirname + '/view.html'); await p.evaluate((l) => sheet(l), look); await p.screenshot({ path: `${__dirname}/${process.env.OUT || 'final'}/${OUT[look]}.png`, fullPage: true }); }
  await b.close(); })();
