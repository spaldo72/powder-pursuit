import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validatePublic } from '../docs/assets/model.mjs';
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
