// Optional local qualification. No provider traffic or publication of test data.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium, webkit } = require('playwright');
const axe = require.resolve('axe-core/axe.min.js');
const snapshot = JSON.parse(fs.readFileSync('docs/data/trip.json'));
const origin = 'http://localhost:8080/';
const fixture = {
  ...snapshot,
  travelEstimates: [],
  startDate: '2026-12-18',
  endDate: '2026-12-26',
  places: ['ski', 'lesson', 'heli', 'waypoint', 'other'].map((kind, i) => ({
    id: kind,
    name: 'Test ' + kind,
    kind,
    coordinates: [0, i === 1 ? 0.001 : i],
    coordinateNote: 'Test only',
    status: ['fixed', 'provisional', 'selected', 'fixed', 'unresolved'][i],
  })),
  days: Array.from({ length: 9 }, (_, i) => ({
    date: '2026-12-' + (18 + i),
    status: 'selected',
    activities: [
      {
        title: '<b>Activity</b>',
        type: 'ski',
        placeId:
          i === 8 ? 'other' : i === 7 ? 'waypoint' : i === 6 ? 'heli' : i === 5 ? 'lesson' : 'ski',
      },
    ],
  })),
  segments: [
    [
      'travel',
      'selected',
      '09:00:00-05:00',
      '10:00:00-06:00',
      [
        [0, 0],
        [0, 1],
        [0, 4],
      ],
    ],
    ['stay', 'fixed', '10:00:00-06:00', '10:30:00-06:00', [[0, 4]]],
    [
      'travel',
      'provisional',
      '11:00:00-06:00',
      '12:00:00-06:00',
      [
        [0, 4],
        [0, 2],
      ],
    ],
  ].map(([kind, status, a, b, path], i) => ({
    id: String(i),
    label: 'Local sample',
    start: '2026-12-18T' + a,
    end: '2026-12-18T' + b,
    kind,
    status,
    path,
    geometrySource: 'Local browser test only',
  })),
};

async function run(browser) {
  const page = await browser.newPage({ timezoneId: 'America/New_York', reducedMotion: 'reduce' });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-18T15:00:00Z'));
  let mode = '',
    plan = fixture;
  await page.route('**/*', (r) => {
    const url = r.request().url();
    if (url.startsWith('blob:')) return r.continue();
    if (url.includes('/styles/liberty') && mode !== 'offline')
      return r.fulfill({
        json: {
          version: 8,
          sources: {},
          layers: [{ id: 'background', type: 'background', paint: {} }],
        },
      });
    if (url.includes('tiles.mapterhorn.com') && mode !== 'tiles')
      return r.fulfill({
        contentType: 'image/png',
        body: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
          'base64',
        ),
      });
    if (!url.startsWith(origin)) return r.abort();
    const file = url.slice(origin.length) || 'index.html';
    if (file === 'data/trip.json') return r.fulfill({ json: plan });
    if (file.includes('maplibre-gl.js')) {
      if (mode === 'missing') return r.abort();
      const capture =
        ';maplibregl.Map = class extends maplibregl.Map {constructor(opts){super(opts);window.testMap=this}};' +
        'maplibregl.Marker = class extends maplibregl.Marker {constructor(opts){super(opts);if(opts.element.classList.contains("estimate"))window.dot=this}};';
      return r.fulfill({
        contentType: 'application/javascript',
        body: fs.readFileSync('docs/' + file, 'utf8') + '\n' + capture,
      });
    }
    if (!fs.existsSync('docs/' + file)) return r.abort();
    return r.fulfill({
      path: 'docs/' + file,
      ...(file.endsWith('.mjs') ? { contentType: 'application/javascript' } : {}),
    });
  });
  const audit = async () => {
    await page.addScriptTag({ path: axe });
    const findings = await page.evaluate(async () =>
      (
        await axe.run({
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
        })
      ).violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary])]),
    );
    assert.deepEqual(findings, []);
  };
  const fits = async () =>
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1440, 960],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(origin);
    await page.waitForSelector('#expand:visible');
    await fits();
    await audit();
    assert.equal(await page.locator('.destination').count(), 5);
    assert.equal(await page.locator('#all').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#preview-period option').count(), 3);
    assert.equal(await page.locator('#preview').getAttribute('min'), String(Date.parse('2026-12-18T07:00:00Z')));
    assert.equal(await page.locator('#preview').getAttribute('max'), String(Date.parse('2026-12-25T06:59:00Z')));
    await page.selectOption('#preview-period','1');
    assert.equal(await page.locator('#preview').getAttribute('min'), String(Date.parse('2026-12-25T07:00:00Z')));
    assert.equal(await page.locator('#preview').getAttribute('max'), String(Date.parse('2026-12-27T06:59:00Z')));
    assert.equal(await page.locator('#map .estimate').count(), 0);
    await page.click('#live');
    assert.equal(await page.locator('#preview-period').inputValue(), '0');
    await page.selectOption('#preview-period','all');
    assert.equal(await page.locator('#preview').getAttribute('max'), String(Date.parse('2026-12-27T06:59:00Z')));
    await page.click('#live');
    for (const state of ['fixed', 'selected', 'provisional'])
      assert(await page.locator('.destination .' + state).count());
    assert.equal(await page.locator('#map .estimate').count(), 1);
    assert(Math.abs((await page.evaluate(() => dot.getLngLat().lng)) - 2) < 1e-8);
    assert.equal(
      await page.evaluate(
        async () => (await testMap.getSource('itinerary').getData()).features.length,
      ),
      2,
    );
    const slider = async (time) =>
      page.locator('#preview').evaluate((e, t) => {
        e.value = Date.parse('2026-12-18T' + t + 'Z');
        e.dispatchEvent(new Event('input'));
      }, time);
    await slider('16:05');
    assert.equal(await page.evaluate(() => dot.getLngLat().lng), 4);
    for (const t of ['16:30', '17:15', '18:00']) {
      await slider(t);
      assert.equal(await page.locator('#map .estimate').count(), 0);
    }
    await page.click('#live');
    await page.click('#all');
    assert.equal(await page.locator('.destination').count(), 5);
    await page.click('#week');
    assert.equal(await page.locator('.destination').count(), 4);
    if (width === 1440) {
      await page.click('#plus');
      await page.waitForFunction(() => !testMap.isMoving());
      const before = await page.evaluate(() => testMap.getCenter().lng);
      await page.locator('canvas').press('ArrowLeft');
      await page.waitForFunction((old) => testMap.getCenter().lng !== old, before);
      await page.click('#minus');
      await page.click('#fit');
    }
    await page.click('#expand');
    await fits();
    assert(await page.locator('.expanded').count());
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.expanded').count(), 0);
    await page
      .locator('.pin')
      .filter({ has: page.locator('.count') })
      .first()
      .press('Enter');
    await page.locator('.destination').filter({ hasText: 'Test ski' }).press('Enter');
    assert.match(await page.innerText('#place-list'), /<b>Activity/);
    assert.equal(await page.locator('#place-list b').count(), 0);
    await page.click('#fit');
    await page.click('.day');
    assert.match(await page.innerText('#details'), /<b>Activity/);
    await fits();
    console.log('PASS', width, height);
  }
  for (mode of ['offline', 'missing', 'tiles']) {
    await page.goto(origin);
    await page.waitForFunction(() =>
      /unavailable/.test(document.getElementById('map-status').textContent),
    );
    await page.click('.destination');
    assert(await page.locator('.entry').count());
    assert.equal(await page.locator('.day').count(), 9);
  }
  mode = 'offline';
  for (plan of [
    snapshot,
    {
      ...snapshot,
      revision: snapshot.revision + 1,
      travelEstimates: [],
      places: [],
      segments: [],
      days: snapshot.days.map((d) => ({
        ...d,
        activities: d.activities.map(({ placeId, drive, ...a }) => a),
      })),
    },
  ]) {
    await page.goto(origin);
    await page.click('#all');
    if (!plan.segments.length) assert.equal(await page.locator('#map .estimate').count(), 0);
    assert.equal(await page.locator('.destination').count(), plan.places.length);
    assert.equal(await page.locator('.day').count(), plan.days.length);
    assert((await page.innerText('#meta')).includes('Revision ' + plan.revision));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click('nav a[href="#overview"]');
    await page.waitForURL(origin + '#overview');
    await page.waitForSelector('#overview #story p');
    assert.equal(await page.innerText('#overview-title'), plan.overview.title);
    assert.equal(await page.locator('#dates + #overview').count(), 1);
    assert.equal(await page.locator('.chart-panel').count(), plan.overview.charts?.length ?? 0);
    assert.equal(await page.locator('.gallery figure').count(), plan.overview.images?.length ?? 0);
    await audit();
    await page.click('nav a[href="#dates"]');
    await page.waitForURL(origin + '#dates');
    await page.waitForSelector('.day');
  }
  await page.goto(origin + 'overview.html');
  await page.waitForURL(origin + 'index.html#overview');
  await page.waitForSelector('#overview #story p');
  plan = { ...snapshot, publishClass: 'private-draft' };
  await page.goto(origin);
  assert.equal(await page.locator('.day').count(), 0);
  assert.match(await page.innerText('#meta'), /Unable/);
  assert.deepEqual(errors, []);
  console.log(
    'PASS browser interaction, accessibility sample, timed paths, failures, atomic replacement, overview and privacy',
  );
}
(async () => {
  const browser = process.argv.includes('--webkit')
    ? await webkit.launch()
    : await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    await run(browser);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
