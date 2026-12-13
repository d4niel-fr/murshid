// Renders each .f in fragments.html to public/img/f-<id>.jpg at 2x.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
  await p.goto('file://' + path.join(__dirname, 'fragments.html'));
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(400);
  for (const el of await p.$$('.f')) {
    const id = await el.getAttribute('id');
    await el.screenshot({ path: path.join(__dirname, '..', 'public', 'img', `f-${id}.jpg`), type: 'jpeg', quality: 86 });
    console.log('rendered', id);
  }
  await b.close();
})();
