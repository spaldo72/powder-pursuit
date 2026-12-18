import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validate, plannedPosition, along, dates, dateOK } from '../docs/assets/model.mjs';
const seed = JSON.parse(fs.readFileSync(new URL('../docs/data/trip.json', import.meta.url)));
validate(seed);
// Keep the time simulation independent of the actual published plan.
assert.equal(seed.days.length, dates(seed.startDate, seed.endDate).length);
seed.startDate = '2026-12-18';
seed.endDate = '2027-01-20';
seed.days = dates(seed.startDate, seed.endDate).map((date) => ({
  date,
  status: 'unresolved',
  activities: [],
}));
seed.segments = [];
validate(seed);
assert.equal(plannedPosition(seed, '2026-12-18T12:00:00-05:00'), null);
assert.equal(dates('2026-12-18', '2027-01-20').length, 34);
const plan = structuredClone(seed);
plan.segments = [
  {
    id: 'test',
    kind: 'travel',
    status: 'selected',
    label: 'Synthetic test only',
    start: '2026-12-18T09:00:00-05:00',
    end: '2026-12-18T10:00:00-06:00',
    geometrySource: 'test fixture',
    path: [
      [0, 0],
      [0, 1],
      [0, 4],
    ],
  },
  {
    id: 'stay',
    kind: 'stay',
    status: 'selected',
    label: 'Synthetic stay',
    start: '2026-12-18T10:00:00-06:00',
    end: '2026-12-19T08:00:00-06:00',
    geometrySource: 'test fixture',
    path: [[0, 4]],
  },
];
validate(plan);
assert.deepEqual(plannedPosition(plan, '2026-12-18T14:00:00Z').coordinates, [0, 0]);
assert(Math.abs(plannedPosition(plan, '2026-12-18T15:00:00Z').coordinates[1] - 2) < 1e-12);
assert.equal(plannedPosition(plan, '2026-12-18T16:00:00Z').segment.id, 'stay');
assert.equal(plannedPosition(plan, '2026-12-19T14:00:00Z'), null);
assert.equal(plannedPosition(plan, '2026-12-18T13:59:59Z'), null);
assert.deepEqual(
  along(
    [
      [0, 0],
      [0, 0],
      [0, 4],
    ],
    0.5,
  ),
  [0, 2],
);
const provisional = structuredClone(plan);
provisional.segments[0].status = 'provisional';
assert.equal(plannedPosition(provisional, '2026-12-18T15:00:00Z'), null);
const overlap = structuredClone(plan);
overlap.segments[1].start = '2026-12-18T09:30:00-06:00';
assert.throws(() => validate(overlap), /Overlapping/);
const noOffset = structuredClone(plan);
noOffset.segments[0].start = '2026-12-18T09:00:00';
assert.throws(() => validate(noOffset));
const missingDay = structuredClone(seed);
missingDay.days.pop();
assert.throws(() => validate(missingDay));
assert.equal(dateOK('2027-02-29'), false);
assert.equal(dateOK('2028-02-29'), true);
assert.deepEqual(dates('2026-12-31', '2027-01-01'), ['2026-12-31', '2027-01-01']);
const gap = structuredClone(plan);
gap.segments[1].start = '2026-12-18T10:30:00-06:00';
assert.equal(plannedPosition(validate(gap), '2026-12-18T16:00:00Z'), null);
const last = structuredClone(plan);
last.segments[1].end = '2027-01-21T00:00:00-05:00';
assert.equal(plannedPosition(validate(last), '2027-01-21T04:59:59Z').segment.id, 'stay');
assert.equal(plannedPosition(last, '2027-01-21T05:00:00Z'), null);
for (const end of ['2027-01-21T00:00:01-05:00', '2027-01-20T24:00:00Z', '2027-01-20T19:00:00+15:00']) {
  last.segments[1].end = end;
  assert.throws(() => validate(last));
}
const empty = structuredClone(seed);
empty.days[0].status = 'fixed';
assert.throws(() => validate(empty), /Missing activity/);
console.log(
  'PASS: seed, 34-day calendar, timezone crossing, distance-weighted interpolation, stationary segment, boundaries, gaps, provisional exclusion, invalid data',
);
