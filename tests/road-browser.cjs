// Optional live basemap qualification. No routing requests and no deployed data.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');

async function run(browser, mobile) {
  const { sample } = await import('./drives.mjs');
  const { generate } = await import('../routing/plan.mjs');
  const { plan } = await generate(sample());
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1240, height: 1150 },
    isMobile: mobile,
    hasTouch: mobile,
    timezoneId: 'America/New_York',
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let tiles = 0;
  page.on('response', (r) => {
    if (r.ok() && r.url().includes('tiles.openfreemap.org/planet/')) tiles++;
  });
  await page.clock.setFixedTime(new Date('2026-12-18T17:40:00Z'));
  const root = 'http://localhost:8080/';
  await page.route(root + '**', (r) => {
    const file = r.request().url().slice(root.length) || 'index.html';
    if (file === 'data/trip.json') return r.fulfill({ json: plan });
    if (file.includes('maplibre-gl.js'))
      return r.fulfill({
        contentType: 'application/javascript',
        body:
          fs.readFileSync('docs/' + file, 'utf8') +
          '\n' +
          'maplibregl.Map = class extends maplibregl.Map {constructor(o){super(o);window.atlas=this}};' +
          'maplibregl.Marker = class extends maplibregl.Marker {constructor(o){super(o);if(o.element.classList.contains("estimate"))window.dot=this}};',
      });
    if (!fs.existsSync('docs/' + file)) return r.abort();
    return r.fulfill({
      path: 'docs/' + file,
      ...(file.endsWith('.mjs') ? { contentType: 'application/javascript' } : {}),
    });
  });
  await page.goto(root);
  await page.waitForSelector('#map .estimate');
  await page.waitForFunction(() => atlas.loaded() && atlas.areTilesLoaded());
  assert(tiles > 0, 'No live vector tiles');
  assert(await page.locator('#road-credit').isVisible());
  const path = await page.evaluate(
    async () => (await atlas.getSource('itinerary').getData()).features[0].geometry.coordinates,
  );
  assert.deepEqual(
    path,
    plan.segments[0].path.map(([lat, lng]) => [lng, lat]),
  );
  const slider = (t) =>
    page.locator('#preview').evaluate((input, t) => {
      input.value = Date.parse('2026-12-18T' + t + ':00Z');
      input.dispatchEvent(new Event('input'));
    }, t);
  const directory = 'qualification/pos-01/';
  fs.mkdirSync(directory, { recursive: true });
  for (const [time, lat, lng] of [
    ['17:40', 33.750147, -84.390268],
    ['19:00', 34.763722, -85.001681],
    ['20:22', 35.383397, -85.981782],
    ['21:43', 36.334429, -86.9062],
  ]) {
    await slider(time);
    await page.waitForFunction(
      ([lat, lng]) =>
        Math.abs(dot.getLngLat().lat - lat) < 1e-5 && Math.abs(dot.getLngLat().lng - lng) < 1e-5,
      [lat, lng],
    );
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.match(await page.innerText('#position'), /Simulated location/);
    console.log(browser.version(), time, await page.evaluate(() => dot.getLngLat().toArray()));
    if (mobile ? time === '20:22' : time !== '17:40') {
      await page.screenshot({
        path: directory + (mobile ? 'mobile' : time.replace(':', '')) + '.png',
      });
    }
  }
  await slider('23:05');
  assert.equal(await page.locator('#map .estimate').count(), 0);
  assert.deepEqual(errors, []);
  console.log('PASS live map, path, marker, gap, layout', tiles);
}

(async () => {
  const mobile = process.argv.includes('--webkit');
  const browser = mobile
    ? await webkit.launch()
    : await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    await run(browser, mobile);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
