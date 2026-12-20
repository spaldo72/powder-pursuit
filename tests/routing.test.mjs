import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  along,
  checkRoad,
  plannedPosition,
  travelProgress,
  validatePublic,
} from '../docs/assets/model.mjs';
import { generate, timing } from '../routing/plan.mjs';
import { roadSource } from '../routing/osrm.mjs';
import { blob, replaceSnapshot, run } from '../routing/cli.mjs';
import { sample } from './drives.mjs';

const at = '2026-12-20T15:00:00Z';
const cache = fileURLToPath(new URL('roads/', import.meta.url));
const testRoads = roadSource({ cache });
const scratch = (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'pos01-'));
  t.after(() => rmSync(dir, { recursive: true }));
  return dir;
};
const atlanta = () =>
  JSON.parse(readFileSync(new URL('../routing/roads/atlanta-kuttawa.json', import.meta.url)));
const activity = (p) => p.days[0].activities[0];
function numeric() {
  const p = sample();
  delete activity(p).drive;
  p.travelEstimates = [
    {
      id: 'atlanta-kuttawa',
      date: p.startDate,
      status: 'selected',
      originId: 'atlanta',
      destinationId: 'kuttawa',
      start: '2026-12-18T12:40:00-05:00',
      end: '2026-12-18T17:05:00-06:00',
      miles: 352,
      averageMph: 65,
      source: 'Original planning estimate',
    },
  ];
  p.segments.push({
    id: 'overnight',
    kind: 'stay',
    status: 'selected',
    label: 'Overnight',
    start: p.travelEstimates[0].end,
    end: '2026-12-18T23:59:00-06:00',
    path: [[37.06, -88.12]],
    geometrySource: 'Public town reference',
  });
  return p;
}

// Independent references use exact tenths of a meter and rational half-up rounding.
// Midpoints use a separate local equirectangular sum across the source vertices.
const cases = [
  [
    sample(),
    undefined,
    5652467,
    4677,
    '12:40:00-05:00',
    '17:04:13-06:00',
    [33.750147, -84.390268],
    [35.38471, -85.983104],
    [37.0595, -88.122263],
  ],
  [
    sample('aurora', 'sandy', '2026-12-21', '2026-12-21T10:00:00-07:00'),
    undefined,
    8475465,
    10879,
    '10:00:00-07:00',
    '18:06:08-07:00',
    [39.730117, -104.829848],
    [39.122607, -108.678393],
    [40.558085, -111.839861],
  ],
  [
    sample('kansas-city', 'aurora', '2026-12-20', 'default'),
    testRoads,
    9529185,
    5316,
    '09:00:00-06:00',
    '17:06:34-07:00',
    [39.099833, -94.580009],
    [39.009808, -99.865789],
    [39.730117, -104.829848],
  ],
  [
    sample('blue-river', 'kamloops', '2026-12-20', 'default'),
    testRoads,
    2339270,
    1797,
    '09:00:00-07:00',
    '11:14:10-07:00',
    [52.109798, -119.298798],
    [51.588353, -120.128153],
    [50.669611, -120.340264],
  ],
];
for (const [p, lookup, dm, count, start, end, first, mid, last] of cases) {
  test(activity(p).drive.id + ' geometry, offsets, elapsed seconds, playback', async () => {
    const { plan } = await generate(p, { at, lookup });
    const [e] = plan.travelEstimates,
      [s] = plan.segments;
    assert.equal(s.path.length, count);
    assert(Math.abs(e.miles * 1609.344 - dm / 10) < 0.001);
    assert.equal(e.start, p.startDate + 'T' + start);
    assert.equal(e.end, p.startDate + 'T' + end);
    const divisor = 65n * 1609344n;
    const seconds = (BigInt(dm) * 100n * 3600n + divisor / 2n) / divisor;
    const a = Date.parse(s.start),
      b = Date.parse(s.end);
    assert.equal(b - a, Number(seconds) * 1000);
    assert.equal(plannedPosition(plan, a - 1), null);
    assert.deepEqual(plannedPosition(plan, a).coordinates, first);
    const half = plannedPosition(plan, (a + b) / 2).coordinates;
    assert(half.every((v, i) => Math.abs(v - mid[i]) < 0.000001));
    assert.equal(travelProgress(e, (a + b) / 2).percent, 50);
    assert.deepEqual(along(s.path, 1), last);
    assert(
      plannedPosition(plan, b - 1).coordinates.every((v, i) => Math.abs(v - last[i]) < 0.000001),
    );
    assert.equal(plannedPosition(plan, b), null);
    assert.equal(travelProgress(e, b + 1000).percent, 100);
  });
}

test('protected evening, overnight and DST arithmetic', async () => {
  const p = cases[3][0],
    mixed = structuredClone(p);
  delete activity(mixed).drive.departure;
  assert.equal(
    (await generate(mixed, { lookup: testRoads, at })).plan.segments[0].start,
    '2026-12-20T09:00:00-07:00',
  );
  mixed.days[0].activities.push({ type: 'heli', title: 'Protected day' });
  await assert.rejects(generate(mixed, { lookup: testRoads, at }), /Explicit departure/);
  activity(mixed).drive.departure = '2026-12-20T18:30:00-07:00';
  const { plan } = await generate(mixed, { lookup: testRoads, at });
  assert.equal(plan.segments[0].end, '2026-12-20T20:44:10-07:00');
  const ny = 'America/New_York';
  assert.equal(
    timing('2026-03-08', '2026-03-08T01:30:00-05:00', ny, ny, 104607.36).end,
    '2026-03-08T03:30:00-04:00',
  );
  assert.equal(
    timing('2026-12-20', '2026-12-20T23:30:00-05:00', ny, ny, 104607.36).end,
    '2026-12-21T00:30:00-05:00',
  );
  assert.throws(
    () => timing('2026-12-20', '2026-12-20T09:00:00-04:00', ny, ny, 104607.36),
    /offset/,
  );
});

test('legacy numerical input, no mutation, preservation, gap and no-op replay', async () => {
  const input = numeric(),
    before = structuredClone(input);
  const { plan } = await generate(input, { at });
  assert.deepEqual(before, input);
  for (const key of ['places', 'days', 'overview']) assert.deepEqual(plan[key], before[key]);
  assert.deepEqual(plan.segments[1], before.segments[0]);
  assert.equal(plan.revision, before.revision + 1);
  assert.equal(plannedPosition(plan, plan.segments[0].end), null);
  assert.equal(plannedPosition(plan, plan.segments[1].start).segment.kind, 'stay');
  const repeat = await generate(plan, { at, lookup: () => assert.fail('network') });
  assert(!repeat.changed);
  assert.deepEqual(repeat.plan, plan);
  plan.segments[0].end = before.travelEstimates[0].end;
  assert.throws(() => validatePublic(plan), /disagree/);
});

test('unknowns, provisional inputs, invalid coordinates and time zones', async () => {
  for (const change of [
    (p) => delete activity(p).drive,
    (p) => (activity(p).status = 'provisional'),
    (p) => (p.places[1].status = 'unresolved'),
  ]) {
    const p = sample();
    change(p);
    const r = await generate(p, { at });
    assert(!r.changed && r.report[0].skipped);
    assert.deepEqual(r.plan, p);
  }
  for (const change of [
    (p) => (p.places[0].coordinates[0] = 91),
    (p) => (p.places[1].timeZone = 'America/Invalid'),
    (p) => (activity(p).drive.originId = 'unknown'),
    (p) => (activity(p).drive.secret = 'no'),
    (p) => (activity(p).drive.departure = '2026-12-18T09:00:00'),
  ]) {
    const p = sample();
    change(p);
    await assert.rejects(generate(p, { at }));
  }
});

test('overlap, competing estimates and large distance changes block updates', async () => {
  let p = numeric();
  p.segments[0].start = '2026-12-18T17:04:00-06:00';
  await assert.rejects(generate(p, { at }), /Overlapping/);
  p = numeric();
  p.travelEstimates[0].miles = 390;
  p.travelEstimates[0].end = '2026-12-18T17:40:00-06:00';
  await assert.rejects(generate(p, { at }), /over 5%/);
  p = sample();
  p.travelEstimates = numeric().travelEstimates;
  activity(p).drive.departure = 'default';
  await assert.rejects(generate(p, { at }), /conflicts/);
});

test('no line substitution, endpoint drift, jumps and length mismatches', async () => {
  const [a, b] = sample().places.map((x) => x.coordinates);
  assert.throws(() => checkRoad([a, b], 565246.7, a, b), /geometry/);
  assert.throws(() => checkRoad([a, a, b], 565246.7, a, b), /Straight-line/);
  assert.throws(() => checkRoad([a, [34, -85], b], 565246.7, a, b), /Gap/);
  const road = await roadSource()(...sample().places);
  assert.throws(() => checkRoad(road.path, 400000, a, b), /Inconsistent/);
  assert.throws(() => checkRoad(road.path, road.meters, b, a), /endpoints/);
  const p = sample();
  p.places[1].coordinates[0] += 0.01;
  assert.match((await generate(p, { at })).report[0].unavailable, /cache mismatch/);
});

const osrm = 'https://roads.example.org';
test('missing data, outage, malformed geometry and rate limits preserve progress', async (t) => {
  const empty = scratch(t);
  const failures = [
    [undefined, /No cached/],
    [
      async () => {
        throw Error('outage');
      },
      /outage/,
    ],
    [async () => new Response('', { status: 429 }), /429/],
    [async () => Response.json({ code: 'NoRoute' }), /No OSRM/],
    [async () => Response.json({ code: 'Ok', routes: [{}] }), /Missing/],
    [async () => Response.json({ code: 'Ok', routes: [{ geometry: '_' }] }), /Malformed/],
  ];
  for (const [request, reason] of failures) {
    const lookup = roadSource({ cache: empty, osrm: request && osrm, request });
    const { plan, report } = await generate(numeric(), { at, lookup });
    assert.match(report[0].unavailable, reason);
    assert(report[0].numericProgress);
    assert.deepEqual(plan, numeric());
    assert.equal(travelProgress(plan.travelEstimates[0], '2026-12-18T20:22:30Z').percent, 50);
    assert.equal(plannedPosition(plan, '2026-12-18T20:22:30Z'), null);
    if (reason.test('429')) await assert.rejects(lookup(...sample().places), /suspended/);
  }
});

test('provider contract, reusable disk cache, demo exclusion and corridor filter', async (t) => {
  const dir = scratch(t),
    route = atlanta();
  assert.throws(() => roadSource({ osrm: 'https://router.project-osrm.org' }), /shared demo/);
  let requests = 0;
  const request = async (url, opts) => {
    requests++;
    assert(
      url.includes(
        '/route/v1/driving/-84.39,33.75;-88.12,37.06?overview=full&geometries=polyline6',
      ),
    );
    assert(opts.signal instanceof AbortSignal);
    return Response.json({
      code: 'Ok',
      routes: [{ distance: route.meters, geometry: route.polyline6, duration: 1 }],
    });
  };
  const lookup = roadSource({ osrm, cache: dir, request });
  const first = await lookup(...sample().places);
  assert.deepEqual(await roadSource({ cache: dir })(...sample().places), first);
  assert.equal(requests, 1);
  const other = JSON.parse(
    readFileSync(new URL('../routing/roads/aurora-sandy.json', import.meta.url)),
  );
  other.refs = ['I 80'];
  writeFileSync(join(dir, 'aurora-sandy.json'), JSON.stringify(other));
  await assert.rejects(lookup(...cases[1][0].places), /corridor/);
});

test('optimistic blob, lock and atomic local replacement', async (t) => {
  const file = join(scratch(t), 'trip.json'),
    before = JSON.stringify(numeric()) + '\n';
  const newer = JSON.stringify({ ...numeric(), revision: 7 });
  const args = ['--input', file, '--at', at, '--write', '--expect-blob', blob(before)];
  writeFileSync(file, newer);
  await assert.rejects(run(args), /Stale/);
  assert.throws(() => replaceSnapshot(file, before, 'stale'), /Concurrent/);
  assert.equal(readFileSync(file, 'utf8'), newer);
  writeFileSync(file, before);
  writeFileSync(file + '.lock', '');
  assert.throws(() => replaceSnapshot(file, before, 'stale'), /EEXIST/);
  rmSync(file + '.lock');
  await run(args);
  const result = validatePublic(JSON.parse(readFileSync(file)));
  assert.deepEqual(result, (await generate(numeric(), { at })).plan);
  await assert.rejects(run(args), /Stale/);
});
