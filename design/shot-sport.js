const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1224, height: 780 }, deviceScaleFactor: 2 }); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => console.log(m.text()));
  for (const [look, h, f] of [['smooth', '3차 시안. 기울어진 유리 게이지', 'final/gauge-sport.png']]) {
    await p.goto('file://' + __dirname + '/sport.html'); await p.evaluate(async ([l, t]) => { document.getElementById('h').textContent = t; await sheet3(); }, [look, h]); await p.screenshot({ path: __dirname + '/' + f, fullPage: true }); }
  await b.close(); })();
