import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validatePublic, travelProgress } from '../docs/assets/model.mjs';
const p = validatePublic(
  JSON.parse(fs.readFileSync(new URL('../docs/data/trip.json', import.meta.url))),
);
assert.throws(() => validatePublic({ ...p, publishClass: 'private-draft' }), /not approved/);
for (const item of [
  p,
  p.places[0],
  p.days[0],
  p.days.flatMap((d) => d.activities)[0],
  p.overview,
  p.overview.sections[0],
  p.segments[0],
].filter(Boolean)) {
  item.extra = true;
  assert.throws(() => validatePublic(p), /Unexpected public field/);
  delete item.extra;
}
for (const geometrySource of ['Synthetic', 'test fixture']) {
  const invalid = structuredClone(p);
  invalid.segments = [
    {
      id: 'reject',
      kind: 'stay',
      status: 'fixed',
      label: 'Test',
      start: p.startDate + 'T00:00:00Z',
      end: p.startDate + 'T01:00:00Z',
      geometrySource,
      path: [[0, 0]],
    },
  ];
  assert.throws(() => validatePublic(invalid), /Synthetic geometry/);
}
console.log(
  'PASS: approved public class, strict field allowlist, no explicitly synthetic route geometry. Human/producer review still required for text and coordinate privacy.',
);


// Independent fixture so a later valid snapshot may omit any optional overview collection.
const fixture=structuredClone(p);
fixture.overview.charts=[{id:'fixture',title:'Test',unit:'days',source:'Test',note:'Test',points:[{label:'Test',value:1}]}];
fixture.overview.images=[{title:'Test',file:'Test.jpg',credit:'Test',license:'by/2.0',caption:'Test'}];
validatePublic(fixture);
const clone=()=>structuredClone(fixture);
let q=clone();q.overview.charts[0].points[0].value=-1;assert.throws(()=>validatePublic(q),/Invalid chart value/);
q=clone();q.overview.charts[0].extra=true;assert.throws(()=>validatePublic(q),/Unexpected public field/);
q=clone();q.overview.images[0].file='https://example.com/private.jpg';assert.throws(()=>validatePublic(q),/Invalid image metadata/);
q=clone();q.overview.images[0].license='unknown';assert.throws(()=>validatePublic(q),/Invalid image metadata/);
q=clone();delete q.overview.charts;delete q.overview.images;delete q.overview.comparisons;validatePublic(q);
console.log('PASS: overview chart and image validation; optional fields remain backward compatible');

const timedFixture=structuredClone(p);
timedFixture.segments=[];
timedFixture.travelEstimates=[{id:'model',date:p.startDate,originId:p.places[0].id,destinationId:p.places[1].id,status:'selected',start:p.startDate+'T09:00:00-05:00',end:p.startDate+'T10:00:00-06:00',miles:130,averageMph:65,source:'test'}];
validatePublic(timedFixture);
assert.deepEqual(travelProgress(timedFixture.travelEstimates[0],p.startDate+'T15:00:00Z'),{percent:50,miles:65});
assert.equal(travelProgress(timedFixture.travelEstimates[0],p.startDate+'T16:00:00Z').percent,100);
assert.equal(travelProgress(timedFixture.travelEstimates[0],p.startDate+'T13:00:00Z').percent,0);
const badEstimate=structuredClone(timedFixture);badEstimate.travelEstimates[0].miles=0;assert.throws(()=>validatePublic(badEstimate),/Invalid travel estimate/);
badEstimate.travelEstimates[0].miles=130;badEstimate.travelEstimates[0].end=p.startDate+'T11:00:00-06:00';assert.throws(()=>validatePublic(badEstimate),/Invalid travel estimate/);
console.log('PASS: distance-only progress, offset conversion and duration validation');
