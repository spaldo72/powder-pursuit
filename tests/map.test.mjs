import assert from 'node:assert/strict';
import { groups, mapWindow, playbackWindows, playbackWindowIndex, clampPlayback } from '../docs/assets/horizon.mjs';
import { formatMst, mstDate, mstMidnight } from '../docs/assets/mountain-time.mjs';
import { plannedPosition, validate } from '../docs/assets/model.mjs';
import { readFileSync } from 'node:fs';

const plan = JSON.parse(readFileSync(new URL('../docs/data/trip.json', import.meta.url)));
const original = JSON.stringify(plan);
const all = mapWindow(plan, plan.startDate, false);
assert.equal(all.places.length, plan.places.length);
assert.deepEqual(all.segments, plan.segments);
assert.equal(JSON.stringify(plan), original);
assert.equal(mstDate(Date.parse('2027-01-01T06:59:59Z')), '2026-12-31');
assert.equal(mstDate(Date.parse('2027-01-01T07:00:00Z')), '2027-01-01');
assert.equal(mstMidnight('2027-01-01'), Date.parse('2027-01-01T07:00:00Z'));
assert.equal(formatMst('2027-07-05T19:00:00Z'), 'Jul 5, 2027, 12:00 PM MST');
assert.equal(formatMst('2026-12-18T17:04:13-06:00', true), 'Dec 18, 2026, 4:04:13 PM MST');

const fixture = {
  ...plan,
  startDate: '2026-12-26',
  endDate: '2027-01-04',
  places: ['ski', 'lesson', 'heli', 'home'].map((kind, i) => ({
    kind,
    id: kind,
    name: kind,
    status: 'selected',
    coordinates: [0, i],
    coordinateNote: 'Test',
  })),
  days: Array.from({ length: 10 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 11, 26 + i)).toISOString().slice(0, 10),
    status: 'selected',
    activities: [
      {
        type: 'ski',
        title: 'Test',
        placeId: i === 9 ? 'heli' : i === 8 ? 'lesson' : i === 0 ? 'home' : 'ski',
        status: i === 8 ? 'provisional' : undefined,
      },
      { type: 'travel', title: 'Unlinked' },
    ],
  })),
  segments: [
    ['2026-12-26T23:00:00-06:00', '2026-12-27T01:00:00-06:00'],
    ['2026-12-27T01:00:00-06:00', '2026-12-27T02:00:00-06:00'],
    ['2027-01-03T23:00:00-06:00', '2027-01-04T01:00:00-06:00'],
    ['2027-01-04T02:00:00-06:00', '2027-01-04T03:00:00-06:00'],
  ].map(([start, end], i) => ({
    id: String(i),
    start,
    end,
    kind: 'travel',
    status: 'fixed',
    label: 'Test',
    path: [
      [0, 0],
      [0, 1],
    ],
    geometrySource: 'synthetic',
  })),
};
validate(fixture);
const near = mapWindow(fixture, '2026-12-27', true);
assert.deepEqual(
  near.places.map((p) => p.id),
  ['ski', 'lesson'],
);
assert.equal(near.places[1].status, 'selected');
assert.equal(near.places[1].entries[0].status, 'provisional');
assert.equal(near.unlinked.length, 8);
assert.deepEqual(
  near.segments.map((s) => s.id),
  ['1', '2'],
);
assert.equal(mapWindow(fixture, '2027-01-05', true).places.length, 0);
assert.throws(
  () => validate({ ...fixture, segments: [{ ...fixture.segments[0], path: [] }] }),
  /geometry/,
);
assert.equal(
  plannedPosition({ ...fixture, segments: [] }, Date.parse(fixture.segments[1].start)),
  null,
);
assert.deepEqual(
  groups([0, 1, 49, 80], (x) => ({ x, y: 0 })).map((g) => g.members),
  [[0, 1, 49], [80]],
);
console.log(
  'PASS: rolling MST horizon, offset boundaries, linkage, mixed status, empty dates, no mutation, overlapping markers',
);

const windows = playbackWindows({startDate:'2026-12-18',endDate:'2027-01-20'});
assert.equal(windows.length,5);
assert.deepEqual(windows.map(w=>[mstDate(w.start),mstDate(w.end)]),[
  ['2026-12-18','2026-12-24'],['2026-12-25','2026-12-31'],
  ['2027-01-01','2027-01-07'],['2027-01-08','2027-01-14'],['2027-01-15','2027-01-20']
]);
assert.equal(windows[0].end-windows[0].start,7*86400000-60000);
assert.equal(windows.at(-1).end-windows.at(-1).start,6*86400000-60000);
for(let j=1;j<windows.length;j++) {
  assert.equal(windows[j-1].end+60000,windows[j].start);
  assert.equal(playbackWindowIndex(windows,windows[j].start-1),j-1);
  assert.equal(playbackWindowIndex(windows,windows[j].start),j);
}
assert.equal(playbackWindowIndex(windows,windows[0].start-86400000),0);
assert.equal(playbackWindowIndex(windows,windows.at(-1).end+86400000),4);
assert.equal(clampPlayback(windows[0].start,windows[2]),windows[2].start);
assert.equal(clampPlayback(windows.at(-1).end,windows[2]),windows[2].end);
assert.equal(clampPlayback(windows[2].start+12345,windows[2]),windows[2].start+12345);
assert.equal(playbackWindows({startDate:'2027-01-01',endDate:'2027-01-01'}).length,1);
console.log('PASS: seven-day playback windows, clipped final week, MST boundaries, clamping, outside-trip handling');
