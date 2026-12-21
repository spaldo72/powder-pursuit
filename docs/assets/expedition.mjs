import { mapWindow } from './horizon.mjs';
import { formatMst, mstDate } from './mountain-time.mjs';
import { mountMap } from './terrain.mjs';

const $ = (id) => document.getElementById(id);
const el = (tag, text, cls = '') => {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  return node;
};
const labels = {
  home: 'Home',
  waypoint: 'Travel',
  maintenance: 'Service',
  overnight: 'Overnight',
  heli: 'Heli-ski',
  ski: 'Ski',
  lesson: 'Lesson',
  other: 'Other',
  travel: 'Travel',
  rest: 'Rest',
};
const paths = {
  ski: 'M1 20 10 4l4 7 2-4 7 13ZM6 12l3 1 2-2 3 2m0-2 3 5',
  lesson: 'M1 9l11-6 11 6-11 5zM5 11v6q7 6 14 0v-6m3-1v7',
  heli: 'M4 3h14M11 3v5m-8 4h5V8h7q5 1 7 9H10l-2-5m6-4v5h6m-6 4v4m-4 0h11l2-2M2 9l2 6',
  travel: 'M3 17V11l3-6h12l3 6v6H3Zm0-6h18M5 17v3m14-3v3M6 14h1m10 0h1',
  overnight: 'M2 5v15m0-4h20v4m0-4v-5q0-2-2-2h-9v7M6 9a2 2 0 1 0 .1 0',
  maintenance: 'M21 5a6 6 0 0 1-7 8L6 21a2.8 2.8 0 0 1-4-4l9-8a6 6 0 0 1 8-7l-5 5 2 2Z',
  home: 'M2 11 12 2l10 9m-17-3v13h5v-7h4v7h5V8',
  other: 'M12 22S4 14 4 9a8 8 0 1 1 16 0q0 5-8 13ZM12 6a3 3 0 1 0 .1 0',
};
function icon(kind, status) {
  const badge = el('span', '', 'badge ' + status);
  // Only built-in SVG paths. Producer text always goes through textContent.
  const path = paths[kind === 'waypoint' ? 'travel' : kind] ?? paths.other;
  badge.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
  return badge;
}
const date = (iso) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
    new Date(iso),
  );
const span = (a, b) => (a === b ? date(a) : date(a) + ' – ' + date(b));

function pin(members) {
  const p = members[0];
  const button = el('button', '', 'pin');
  const grouped = members.length > 1;
  button.append(icon(p.kind, p.status));
  if (grouped) button.append(el('b', String(members.length), 'count'));
  else if (p.kind !== 'lesson' && p.entries.some((a) => a.type === 'lesson'))
    button.append(icon('lesson', p.entries.find((a) => a.type === 'lesson').status));
  button.append(el('span', p.name, 'pin-name'), el('span', '', 'sr-only'));
  return button;
}

export function expedition(plan, typeName) {
  let today = mstDate(Date.now());
  let near = false; // Open with all known expedition destinations.
  let view, map, position, preview, active;
  const guide = $('guide'),
    list = $('place-list');
  const showActivities = (entries) => {
    for (const a of entries) {
      const card = el('div', '', 'entry');
      card.append(
        icon(a.type, a.status),
        el('strong', date(a.date) + ' · ' + typeName[a.type] + ' · ' + a.status),
        el('p', a.title),
      );
      list.append(card);
    }
  };
  function showPlace(p) {
    active = p;
    const back = el('button', '← Destinations', 'back');
    back.onclick = () => {
      showList();
      map?.fit();
      list.querySelectorAll('.destination')[view.places.indexOf(p)]?.focus({ preventScroll: true });
    };
    const title = el('h3', p.name);
    guide.replaceChildren(back, title);
    list.replaceChildren(el('strong', labels[p.kind] + ' · ' + p.status, 'kind'));
    showActivities(p.entries);
    if (!p.entries.length) list.append(el('p', 'No dates linked to this pin.'));
    list.append(el('p', p.coordinateNote, 'muted'));
    list.scrollTop = 0;
    map?.focus(p);
    if (
      map &&
      matchMedia('(max-width:800px)').matches &&
      !$('atlas').classList.contains('expanded')
    )
      document.querySelector('.frame').scrollIntoView({ block: 'start' });
    back.focus({ preventScroll: true });
  }
  function showList(places = view.places) {
    active = null;
    const subset = places !== view.places;
    const heading = el('h3', subset ? 'Nearby destinations' : 'Destinations');
    heading.append(el('span', String(places.length), 'total'));
    guide.replaceChildren(heading);
    if (subset) {
      const back = el('button', '← All destinations', 'back');
      back.onclick = () => {
        showList();
        map?.fit();
        list.querySelector('button')?.focus({ preventScroll: true });
      };
      guide.prepend(back);
    }
    list.replaceChildren();
    for (const p of places) {
      const row = el('button', '', 'destination');
      const info = el('span', '');
      const days = [...new Set(p.entries.map((a) => a.date))];
      const when = days.length
        ? days.length > 1 &&
          Date.parse(days.at(-1)) - Date.parse(days[0]) === (days.length - 1) * 86400000
          ? span(days[0], days.at(-1))
          : days.map(date).join(', ')
        : 'Undated';
      const types = [
        ...new Set([
          labels[p.kind],
          ...p.entries
            .filter((a) => ['ski', 'heli', 'lesson', 'travel'].includes(a.type))
            .map((a) => labels[a.type]),
        ]),
      ];
      info.append(el('strong', p.name), el('small', when + ' · ' + types.join(' / ')));
      const state = el('span', p.status, 'state ' + p.status);
      row.append(icon(p.kind, p.status), info, state);
      row.onclick = () => showPlace(p);
      list.append(row);
    }
    if (!places.length)
      list.append(
        el(
          'p',
          near
            ? 'No destinations linked to these dates. Try Full expedition.'
            : 'No destinations listed.',
        ),
      );
    if (!subset) {
      if (view.segments.length) {
        const details = el('details', '');
        details.append(el('summary', 'Timed segments'));
        for (const s of view.segments)
          details.append(
            el('p', s.label + ' · ' + s.status),
            el('small', formatMst(s.start, true) + ' to ' + formatMst(s.end, true) + ' · ' + s.geometrySource),
          );
        list.append(details);
      }
      if (view.unlinked.length) {
        const details = el('details', '');
        details.append(el('summary', 'Activities without pins (' + view.unlinked.length + ')'));
        list.append(details);

        for (const a of view.unlinked)
          details.append(el('p', date(a.date) + ' · ' + a.status + ' — ' + a.title));
      }
      list.append(
        el(
          'p',
          'Check each pin for location precision. ' +
            (view.segments.some((s) => s.kind === 'travel')
              ? 'Roads in blue are fixed, teal selected and dashed amber provisional.'
              : 'No mapped road segments in this view.'),
          'muted',
        ),
      );
    }
    list.scrollTop = 0;
    if (subset) list.querySelector('button')?.focus({ preventScroll: true });
  }
  function render() {
    view = mapWindow(plan, today, near);
    $('range').textContent =
      span(view.start, view.end) + ' · ' + (near ? 'Today + 7 days' : 'Entire trip');
    $('week').setAttribute('aria-pressed', String(near));
    $('all').setAttribute('aria-pressed', String(!near));
    $('unknown').hidden = !view.places.some((p) => p.status === 'unresolved');
    showList();
    map?.draw(view);
    map?.locate(position, preview);
  }
  for (const id of ['week', 'all']) {
    $(id).disabled = false;
    $(id).onclick = () => {
      near = id === 'week';
      render();
    };
  }
  render();
  mountMap(
    pin,
    (members) => {
      if (members.length === 1) showPlace(members[0]);
      else {
        showList(members);
        map.fit(members);
      }
    },
    () => {
      showList();
      map.fit();
    },
    () => {
      map = null;
    },
  ).then((result) => {
    if (!result) return;
    map = result;
    map.draw(view);
    if (active) map.focus(active);
    map.locate(position, preview);
  });
  return {
    update(pos, previewTime) {
      position = pos;
      preview = previewTime;
      const now = mstDate(Date.now());
      const previewDate = preview == null ? null : mstDate(preview);
      if (near && previewDate !== null && (previewDate < view.start || previewDate > view.end || (pos && !view.segments.includes(pos.segment)))) {
        near = false;
        today = now;
        render();
      } else if (now !== today) {
        today = now;
        if (near) render();
        else map?.locate(pos, preview);
      } else map?.locate(pos, preview);
    },
  };
}
