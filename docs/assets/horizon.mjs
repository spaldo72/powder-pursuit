// Calendar arithmetic uses ISO dates, independent of UTC offsets and DST transitions.
export function localDate(t) {
  const d = new Date(t);
  return new Date(t - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function mapWindow(plan, today, near) {
  const start = near ? today : plan.startDate;
  const end = near
    ? new Date(Date.parse(start) + 7 * 86400000).toISOString().slice(0, 10)
    : plan.endDate;
  const linked = new Map();
  const unlinked = [];
  for (const day of plan.days) {
    if (day.date < start || day.date > end) continue;
    for (const a of day.activities) {
      const entry = { ...a, date: day.date, status: a.status ?? day.status };
      if (!a.placeId) unlinked.push(entry);
      else {
        if (!linked.has(a.placeId)) linked.set(a.placeId, []);
        linked.get(a.placeId).push(entry);
      }
    }
  }
  const places = plan.places
    .filter((p) => !near || linked.has(p.id))
    .map((p) => ({
      ...p,
      entries: linked.get(p.id) ?? [],
    }))
    .sort((a, b) => (a.entries[0]?.date ?? 'z').localeCompare(b.entries[0]?.date ?? 'z'));
  // Use the supplied local dates at each end. Midnight belongs to the next interval.
  const segments = plan.segments.filter(
    (s) =>
      !near ||
      (s.start.slice(0, 10) <= end &&
        (s.end.slice(0, 10) > start ||
          (s.end.slice(0, 10) === start && !/^T00:00:00(\.0+)?(Z|[+-])/.test(s.end.slice(10))))),
  );
  return { start, end, places, segments, unlinked };
}

// Screen-space grouping keeps adjacent resorts tappable without moving their anchors.
export function groups(points, project) {
  const result = [];
  for (const p of points) {
    const { x, y } = project(p);
    const hit = result.find((g) => Math.hypot(g.x - x, g.y - y) < 50);
    if (hit) hit.members.push(p);
    else result.push({ x, y, members: [p] });
  }
  return result;
}
