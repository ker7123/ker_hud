const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: 1224, height: 780 }, deviceScaleFactor: 2 }), n = process.argv[2] || 'blank';
  p.on('pageerror', (e) => { console.log('ERR', e.message); process.exitCode = 1; }); await p.goto(`file://${__dirname}/${n}.html`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); await p.screenshot({ path: `${__dirname}/${n}.png`, fullPage: true }); await b.close(); })();
