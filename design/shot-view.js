const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: 1224, height: 780 }, deviceScaleFactor: 2 }); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => console.log(m.text()));
  for (const [look, h, f] of [['view', '테슬라뷰', 'final/tesla-view.png'], ['close', '차량 확대', 'final/cars.png']]) {
    await p.goto('file://' + __dirname + '/view.html'); await p.evaluate(async ([l, t]) => { document.getElementById('h').textContent = t; await sheet4(l); }, [look, h]); await p.screenshot({ path: __dirname + '/' + f, fullPage: true }); }
  await b.close(); })();
