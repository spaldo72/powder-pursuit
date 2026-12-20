import { validatePublic } from '../docs/assets/model.mjs';
import { roadSource } from './osrm.mjs';

// Backward compatibility for public places in the two structured v1.3 drives.
const zones = new Map([
  ['atlanta', 'America/New_York'],
  ['kuttawa', 'America/Chicago'],
  ['aurora', 'America/Denver'],
  ['sandy', 'America/Denver'],
]);

function local(ms, zone) {
  if (!zone) throw Error('Missing endpoint time zone');
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    timeZoneName: 'longOffset',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const p = Object.fromEntries(fmt.formatToParts(ms).map((x) => [x.type, x.value]));
  return (
    p.year +
    '-' +
    p.month +
    '-' +
    p.day +
    'T' +
    p.hour +
    ':' +
    p.minute +
    ':' +
    p.second +
    p.timeZoneName.slice(3)
  );
}

function departureTime(date, departure, zone) {
  const wall = date + 'T09:00:00';
  let start = departure;
  if (departure === 'default') {
    // Resolve the wall time again in case a transition occurred since 09:00 UTC.
    const guess = wall + local(Date.parse(wall + 'Z'), zone).slice(19);
    start = wall + local(Date.parse(guess), zone).slice(19);
  }
  if (!start.startsWith(date) || local(Date.parse(start), zone) !== start)
    throw Error('Wrong departure date or local UTC offset');
  return start;
}

export function timing(date, departure, fromZone, toZone, meters) {
  const start = departureTime(date, departure, fromZone);
  const miles = meters / 1609.344;
  const seconds = Math.round((miles * 3600) / 65);
  const end = local(Date.parse(start) + seconds * 1000, toZone);
  return { start, end, miles: Number(miles.toFixed(6)), averageMph: 65 };
}

const committed = (status) => ['fixed', 'selected'].includes(status);
const chronological = (a, b) => Date.parse(a.start) - Date.parse(b.start);

function identify(plan, report) {
  const drives = new Map();
  for (const e of plan.travelEstimates ?? []) {
    if (committed(e.status))
      drives.set(e.id, {
        id: e.id,
        date: e.date,
        originId: e.originId,
        destinationId: e.destinationId,
        status: e.status,
        departure: e.start,
        estimate: e,
      });
  }
  for (const day of plan.days) {
    for (const a of day.activities) {
      if (a.type !== 'travel') continue;
      if (!a.drive) {
        if (![...drives.values()].some((d) => d.date === day.date && d.destinationId === a.placeId))
          report.push({ date: day.date, skipped: 'No established intercity pair' });
        continue;
      }
      const { id, originId, departure = 'default' } = a.drive;
      const status = a.status ?? day.status;
      const estimate = plan.travelEstimates?.find((e) => e.id === id);
      if (
        estimate &&
        (estimate.date !== day.date ||
          estimate.originId !== originId ||
          estimate.destinationId !== a.placeId ||
          estimate.status !== status)
      )
        throw Error('Conflicting drive identity ' + id);
      if (!committed(status)) {
        report.push({ id, skipped: 'Unconfirmed drive' });
        continue;
      }
      drives.set(id, {
        id,
        date: day.date,
        originId,
        destinationId: a.placeId,
        status,
        departure,
        estimate,
      });
    }
  }
  return [...drives.values()];
}

export async function generate(
  input,
  { lookup = roadSource(), at = new Date().toISOString() } = {},
) {
  const plan = structuredClone(validatePublic(input));
  const report = [];
  const places = new Map(plan.places.map((p) => [p.id, p]));
  const drives = identify(plan, report);
  for (const d of drives) {
    const { id, date, status, originId, destinationId, departure, estimate } = d;
    const day = plan.days.find((x) => x.date === date);
    const from = places.get(originId),
      to = places.get(destinationId);
    const activity = day.activities.find(
      (a) =>
        a.type === 'travel' &&
        a.placeId === destinationId &&
        (!a.drive || a.drive.id === id) &&
        committed(a.status ?? day.status),
    );
    if (!activity || !committed(from.status) || !committed(to.status)) {
      report.push({ id, skipped: 'Unresolved endpoint or no matching committed travel activity' });
      continue;
    }
    if (
      departure === 'default' &&
      (status === 'fixed' ||
        day.status === 'fixed' ||
        day.activities.some((a) => !['travel', 'rest'].includes(a.type)) ||
        [from, to].some((p) => ['ski', 'lesson', 'heli', 'maintenance'].includes(p.kind)))
    )
      throw Error('Explicit departure required on protected or timed day ' + date);
    const fromZone = from.timeZone ?? zones.get(from.id);
    const toZone = to.timeZone ?? zones.get(to.id);
    const start = departureTime(date, departure, fromZone);
    if (!toZone) throw Error('Missing destination time zone for ' + id);
    if (
      estimate &&
      (estimate.start !== start ||
        estimate.averageMph !== 65 ||
        local(Date.parse(estimate.end), toZone) !== estimate.end)
    )
      throw Error('Existing timing conflicts with the drive ' + id);
    const segmentId = 'pos01:' + id;
    if (plan.segments.some((s) => s.id === segmentId)) {
      report.push({ id, reused: 'Already mapped' });
      continue;
    }
    let road;
    try {
      road = await lookup(from, to);
    } catch (err) {
      report.push({ id, unavailable: err.message, numericProgress: !!estimate });
      continue;
    }
    const model = timing(date, departure, fromZone, toZone, road.meters);
    const source =
      road.source +
      '. ' +
      (departure === 'default' ? 'Assumed 09:00 local' : 'Itinerary departure') +
      '. Public 65 mph visualization only. Excludes stops and delays. No speed recommendation.';
    const entry = { id, date, originId, destinationId, status, ...model, source };
    if (estimate) {
      if (Math.abs(entry.miles - estimate.miles) > estimate.miles * 0.05)
        throw Error('Road distance differs from estimate by over 5% for ' + id);
      plan.travelEstimates[plan.travelEstimates.indexOf(estimate)] = entry;
    } else (plan.travelEstimates ??= []).push(entry);
    plan.segments.push({
      id: segmentId,
      kind: 'travel',
      status,
      label: from.name + ' → ' + to.name + ' · 65 mph model',
      start,
      end: model.end,
      geometrySource: road.source,
      path: road.path,
    });
    report.push({
      id,
      ...model,
      points: road.path.length,
      source: road.source,
      previousArrival: estimate?.end,
      previousMiles: estimate?.miles,
      review: 'Check corridor, commitments, activity text and overview before publication',
    });
  }
  const changed = report.some((row) => row.points);
  if (changed) {
    plan.segments.sort(chronological);
    plan.travelEstimates.sort(chronological);
    plan.revision++;
    if (!(Date.parse(at) > Date.parse(plan.updatedAt))) throw Error('Generation time must advance');
    plan.updatedAt = at;
    const note =
      ' POS-01 road estimates from OSRM and OpenStreetMap. Public 65 mph model excludes stops.';
    if (!plan.source.includes(note)) plan.source += note;
  }
  return { plan: validatePublic(plan), report, changed };
}
