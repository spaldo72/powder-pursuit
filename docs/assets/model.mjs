export const statuses = ['fixed', 'selected', 'provisional', 'unresolved'];
export const kinds = ['home', 'waypoint', 'maintenance', 'ski', 'lesson', 'heli', 'overnight', 'other'];
export const activities = ['travel', 'ski', 'lesson', 'heli', 'maintenance', 'rest', 'other'];
const dateRx = /^\d{4}-\d{2}-\d{2}$/;
export const dateOK = (d) =>
  typeof d === 'string' &&
  dateRx.test(d) &&
  Number.isFinite(Date.parse(d + 'T00:00:00Z')) &&
  new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;
const timed = (t) =>
  typeof t === 'string' &&
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/.test(
    t,
  ) &&
  dateOK(t.slice(0, 10)) &&
  Number.isFinite(Date.parse(t));
const coordinate = (p) =>
  Array.isArray(p) &&
  p.length === 2 &&
  p.every(Number.isFinite) &&
  Math.abs(p[0]) <= 90 &&
  Math.abs(p[1]) <= 180;
const nonempty = (t) => typeof t === 'string' && t.trim().length > 0;
export function dates(a, b) {
  const result = [];
  for (let t = Date.parse(a + 'T00:00:00Z'); t <= Date.parse(b + 'T00:00:00Z'); t += 86400000) {
    result.push(new Date(t).toISOString().slice(0, 10));
    if (result.length > 366) throw Error('Trip exceeds one year');
  }
  return result;
}
export function validate(p) {
  const check = (x, msg) => {
    if (!x) throw Error(msg);
  };
  check(p && p.schemaVersion === 1, 'Unsupported schema');
  check(
    nonempty(p.tripId) &&
      Number.isSafeInteger(p.revision) &&
      p.revision > 0 &&
      timed(p.updatedAt) &&
      nonempty(p.source),
    'Invalid metadata',
  );
  check(['private-draft', 'approved-public'].includes(p.publishClass), 'Invalid publication class');
  check(dateOK(p.startDate) && dateOK(p.endDate) && p.startDate <= p.endDate, 'Invalid trip dates');
  const expected = dates(p.startDate, p.endDate);
  check(
    Array.isArray(p.places) && Array.isArray(p.days) && Array.isArray(p.segments),
    'Missing collections',
  );
  const ids = new Set();
  for (const x of p.places) {
    check(
      nonempty(x.id) &&
        !ids.has(x.id) &&
        nonempty(x.name) &&
        kinds.includes(x.kind) &&
        statuses.includes(x.status) &&
        coordinate(x.coordinates) &&
        nonempty(x.coordinateNote),
      'Invalid place',
    );
    ids.add(x.id);
  }
  check(p.days.length === expected.length, 'Require one entry per trip date');
  p.days.forEach((d, i) => {
    check(
      d.date === expected[i] && statuses.includes(d.status) && Array.isArray(d.activities),
      'Invalid day ' + i,
    );
    check(d.activities.length || d.status === 'unresolved', 'Missing activity ' + d.date);
    for (const a of d.activities)
      check(
        activities.includes(a.type) &&
          nonempty(a.title) &&
          (a.placeId === undefined || ids.has(a.placeId)) &&
          (a.status === undefined || statuses.includes(a.status)),
        'Invalid activity ' + d.date,
      );
  });
  let prior = -Infinity;
  const nextDate = new Date(Date.parse(p.endDate + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
  const segmentIds = new Set();
  for (const s of p.segments) {
    check(
      nonempty(s.id) &&
        !segmentIds.has(s.id) &&
        nonempty(s.label) &&
        ['travel', 'stay'].includes(s.kind) &&
        ['fixed', 'selected', 'provisional'].includes(s.status) &&
        timed(s.start) &&
        timed(s.end) &&
        Date.parse(s.start) < Date.parse(s.end) &&
        nonempty(s.geometrySource),
      'Invalid segment',
    );
    check(
      s.start.slice(0, 10) >= p.startDate &&
        s.start.slice(0, 10) <= p.endDate &&
        s.end.slice(0, 10) >= p.startDate &&
        (s.end.slice(0, 10) <= p.endDate ||
          (s.end.slice(0, 10) === nextDate && /^T00:00:00(?:\.0+)?(?:Z|[+-])/.test(s.end.slice(10)))),
      'Segment outside trip window',
    );
    check(Date.parse(s.start) >= prior, 'Overlapping or unordered segments');
    prior = Date.parse(s.end);
    segmentIds.add(s.id);
    check(
      Array.isArray(s.path) &&
        s.path.every(coordinate) &&
        (s.kind === 'stay' ? s.path.length === 1 : s.path.length >= 2),
      'Missing segment geometry',
    );
    if (s.kind === 'travel')
      check(
        s.path.some((q, i) => i > 0 && distance(q, s.path[i - 1]) > 0),
        'Zero-length travel',
      );
  }
  check(
    p.overview &&
      nonempty(p.overview.title) &&
      nonempty(p.overview.subtitle) &&
      Array.isArray(p.overview.sections) &&
      p.overview.sections.every((s) => nonempty(s.title) && nonempty(s.body)) &&
      nonempty(p.overview.note),
    'Invalid overview',
  );
  return p;
}
const rad = (x) => (x * Math.PI) / 180;
export function distance(a, b) {
  let v =
    Math.sin(rad(b[0] - a[0]) / 2) ** 2 +
    Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, v))));
}
export function along(path, f) {
  if (f <= 0 || path.length === 1) return path[0];
  if (f >= 1) return path.at(-1);
  let lens = path.slice(1).map((p, i) => distance(path[i], p));
  let remaining = f * lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lens.length; i++) {
    if (lens[i] > 0 && remaining <= lens[i]) {
      let q = remaining / lens[i];
      return path[i].map((x, j) => x + (path[i + 1][j] - x) * q);
    }
    remaining -= lens[i];
  }
  return path.at(-1);
}
export function plannedPosition(plan, now) {
  let t = typeof now === 'number' ? now : Date.parse(now);
  if (!Number.isFinite(t)) return null;
  const s = plan.segments.find(
    (s) => s.status !== 'provisional' && t >= Date.parse(s.start) && t < Date.parse(s.end),
  );
  if (!s) return null;
  return {
    coordinates: along(s.path, (t - Date.parse(s.start)) / (Date.parse(s.end) - Date.parse(s.start))),
    segment: s,
  };
}

// The public pages and CI share a strict allowlist. Review free text and route provenance separately.
export function validatePublic(snapshot) {
  const p = validate(snapshot);
  if (p.publishClass !== 'approved-public') throw Error('Snapshot is not approved for publication');
  const exact = (obj, keys) => {
    if (Object.keys(obj).some((k) => !keys.includes(k))) throw Error('Unexpected public field');
  };
  exact(p, [
    'schemaVersion',
    'tripId',
    'revision',
    'updatedAt',
    'source',
    'startDate',
    'endDate',
    'publishClass',
    'places',
    'days',
    'segments',
    'overview',
    'travelEstimates',
  ]);
  const driveIds = new Set();
  const places = new Map(p.places.map(x => [x.id, x]));
  for (const x of p.places) {
    exact(x, ['id', 'name', 'kind', 'status', 'coordinates', 'coordinateNote', 'timeZone']);
    if (x.timeZone !== undefined) {
      if (!nonempty(x.timeZone) || !x.timeZone.startsWith('America/')) throw Error('Invalid time zone');
      new Intl.DateTimeFormat('en', { timeZone: x.timeZone });
    }
  }
  for (const x of p.days) {
    exact(x, ['date', 'status', 'activities']);
    for (const a of x.activities) {
      exact(a, ['type', 'title', 'placeId', 'status', 'drive']);
      if (a.drive === undefined) continue;
      exact(a.drive, ['id', 'originId', 'departure']);
      const { id, originId, departure = 'default' } = a.drive;
      if (a.type !== 'travel' || !nonempty(id) || driveIds.has(id) ||
          !places.has(originId) || !places.has(a.placeId) || originId === a.placeId ||
          (departure !== 'default' && (!timed(departure) || !departure.startsWith(x.date) ||
            departure.length !== 25)))
        throw Error('Invalid intercity drive');
      driveIds.add(id);
    }
  }
  for (const x of p.segments) {
    exact(x, ['id', 'kind', 'status', 'label', 'start', 'end', 'geometrySource', 'path']);
    if (/synthetic|fixture/i.test(x.geometrySource))
      throw Error('Synthetic geometry cannot be published');
  }
  if (p.travelEstimates !== undefined) {
    if (!Array.isArray(p.travelEstimates)) throw Error('Invalid travel estimates');
    const ids = new Set(), placeIds = new Set(p.places.map(x=>x.id)), dayIds = new Set(p.days.map(x=>x.date));
    let prior = -Infinity;
    for (const e of p.travelEstimates) {
      exact(e, ['id','date','originId','destinationId','status','start','end','miles','averageMph','source']);
      const elapsed = Date.parse(e.end) - Date.parse(e.start);
      if (!nonempty(e.id) || ids.has(e.id) || !dayIds.has(e.date) || !placeIds.has(e.originId) ||
          !placeIds.has(e.destinationId) || e.originId === e.destinationId ||
          !['fixed','selected','provisional'].includes(e.status) || !timed(e.start) || !timed(e.end) ||
          e.start.slice(0,10) !== e.date || elapsed <= 0 || Date.parse(e.start) < prior ||
          e.end.slice(0,10) > p.endDate || !Number.isFinite(e.miles) || e.miles <= 0 ||
          !Number.isFinite(e.averageMph) || e.averageMph <= 0 || !nonempty(e.source) ||
          Math.abs(elapsed - e.miles/e.averageMph*3600000) > 60000) throw Error('Invalid travel estimate');
      ids.add(e.id); prior=Date.parse(e.end);
    }
  }
  for (const segment of p.segments) {
    if (!segment.id.startsWith('pos01:')) continue;
    const e = p.travelEstimates?.find(item => 'pos01:' + item.id === segment.id);
    if (!e || segment.kind !== 'travel' || segment.start !== e.start || segment.end !== e.end ||
        segment.status !== e.status || e.averageMph !== 65 ||
        Math.abs(Date.parse(e.end) - Date.parse(e.start) - e.miles * 3600000 / 65) > 501)
      throw Error('Mapped drive and estimate disagree');
    checkRoad(segment.path, e.miles * 1609.344, places.get(e.originId).coordinates,
      places.get(e.destinationId).coordinates);
  }
  exact(p.overview, ['title', 'subtitle', 'sections', 'note', 'charts', 'comparisons', 'images']);
  const requireText = (o, fields) => { if (!fields.every(k => nonempty(o[k]))) throw Error('Invalid overview content'); };
  const arrays = ['charts','comparisons','images'];
  for (const k of arrays) if (p.overview[k] !== undefined && !Array.isArray(p.overview[k])) throw Error('Invalid overview collection');
  const chartIds = new Set();
  for (const c of p.overview.charts ?? []) {
    exact(c, ['id','title','unit','source','note','points']);
    requireText(c, ['id','title','unit','source','note']);
    if (chartIds.has(c.id) || !Array.isArray(c.points)) throw Error('Invalid chart');
    chartIds.add(c.id);
    for (const q of c.points) {
      exact(q,['label','value']); requireText(q,['label']);
      if (!Number.isFinite(q.value) || q.value < 0) throw Error('Invalid chart value');
    }
  }
  for (const c of p.overview.comparisons ?? []) {
    exact(c,['option','status','summary']); requireText(c,['option','status','summary']);
    if (!['selected','not selected','provisional'].includes(c.status)) throw Error('Invalid comparison status');
  }
  for (const i of p.overview.images ?? []) {
    exact(i,['title','file','credit','license','caption']); requireText(i,['title','file','credit','license','caption']);
    if (!/^[a-zA-Z0-9 _.,()'-]+\.(jpg|jpeg|png)$/i.test(i.file) || !/^(by|by-sa)\/(2\.0|2\.5|3\.0|4\.0)$/.test(i.license)) throw Error('Invalid image metadata');
  }
  for (const x of p.overview.sections) exact(x, ['title', 'body']);

  return p;
}

// Sanity checks for full-resolution intercity routes. Source review still matters.
export function checkRoad(path, meters, origin, destination) {
  if (!Number.isFinite(meters) || meters <= 0) throw Error('Invalid road distance');
  if (!Array.isArray(path) || path.length < 3 || !path.every(coordinate))
    throw Error('Invalid road geometry');
  if (distance(origin, path[0]) > 1 || distance(destination, path.at(-1)) > 1)
    throw Error('Road endpoints too far from public pins');
  const [a, b] = path[0], [c, d] = path.at(-1);
  if (!path.some(([x, y]) => Math.abs((x - a) * (d - b) - (y - b) * (c - a)) > 1e-10))
    throw Error('Straight-line geometry is not a road');
  let km = 0;
  for (let i = 1; i < path.length; ++i) {
    const step = distance(path[i - 1], path[i]);
    if (step > 10) throw Error('Gap in road geometry');
    km += step;
  }
  if (Math.abs(km * 1000 - meters) > meters * 0.02) throw Error('Inconsistent road distance');
}

// Distance-only playback is separate from mapped road geometry.
export function travelProgress(estimate, now) {
  const t = typeof now === 'number' ? now : Date.parse(now);
  if (!Number.isFinite(t)) return null;
  const f = Math.max(0, Math.min(1, (t - Date.parse(estimate.start)) / (Date.parse(estimate.end) - Date.parse(estimate.start))));
  return {percent: Math.round(100*f), miles: Math.round(estimate.miles*f)};
}

export async function loadPublicPlan() {
  const res = await fetch('data/trip.json', { cache: 'no-cache' });
  if (!res.ok) throw Error('Itinerary unavailable');
  return validatePublic(await res.json());
}
