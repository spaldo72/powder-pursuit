import { mstMidnight } from './mountain-time.mjs';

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
  const firstInstant = mstMidnight(start);
  const afterLastInstant = mstMidnight(end) + 86400000;
  const segments = plan.segments.filter(
    (s) => !near || (Date.parse(s.start) < afterLastInstant && Date.parse(s.end) > firstInstant),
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

// Playback ranges are independent of the map filter and use fixed MST.
const dayMs = 86400000;
const minuteMs = 60000;
export function playbackWindows(plan) {
  const first = mstMidnight(plan.startDate);
  const afterLast = mstMidnight(plan.endDate) + dayMs;
  const windows = [];
  for (let start = first; start < afterLast; start += 7 * dayMs) {
    windows.push({ start, end: Math.min(start + 7 * dayMs, afterLast) - minuteMs });
  }
  return windows;
}
export function playbackWindowIndex(windows, instant) {
  const index = windows.findIndex((w, i) => instant < w.end + minuteMs && (i === 0 || instant >= w.start));
  return index < 0 ? windows.length - 1 : index;
}
export function clampPlayback(instant, window) {
  return Math.min(window.end, Math.max(window.start, instant));
}
