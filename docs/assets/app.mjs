import { loadPublicPlan, plannedPosition } from './model.mjs';
const $ = (id) => document.getElementById(id);
const make = (tag, text, cls) => {
  let el = document.createElement(tag);
  el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
const typeName = {
  travel: 'Drive',
  ski: 'Ski',
  lesson: 'Lesson',
  heli: 'Heli-ski',
  maintenance: 'Tires / service',
  rest: 'Rest',
  other: 'Other',
};
try {
  const plan = await loadPublicPlan();
  $('meta').textContent =
    `${plan.startDate} to ${plan.endDate} · ${plan.days.length} days · Revision ${plan.revision}`;
  const updated = make('time', 'Updated ' + plan.updatedAt);
  updated.dateTime = plan.updatedAt;
  $('meta').append(updated);
  const placeText = (p) => `${p.name} · ${p.kind} · ${p.status}. ${p.coordinateNote}`;
  for (const place of plan.places) $('place-list').append(make('li', placeText(place)));
  for (const segment of plan.segments)
    $('place-list').append(
      make('li', `${segment.label} · ${segment.status} · ${segment.start} to ${segment.end}`),
    );
  if (!plan.places.length && !plan.segments.length) $('places').hidden = true;
  let map,
    marker,
    bounds = [];
  try {
    if (!window.L || !$('map-style').sheet?.cssRules?.length) throw Error('Map assets unavailable');
    map = L.map('map', { scrollWheelZoom: false, zoomSnap: 0.25 }).setView([44, -106], 4);
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    });
    tiles.on('tileerror', () => {
      $('map-status').textContent = 'Some map tiles are unavailable. See the places listed below.';
    });
    tiles.on('load', () => {
      const images = [...$('map').querySelectorAll('.leaflet-tile')];
      if (images.length && images.every((img) => img.naturalWidth > 0)) $('map-status').textContent = '';
    });
    const colors = {
      home: '#345a73',
      waypoint: '#627789',
      maintenance: '#bd5935',
      ski: '#127e73',
      lesson: '#b87818',
      heli: '#784db3',
      overnight: '#345a73',
      other: '#627789',
    };
    for (const p of plan.places) {
      bounds.push(p.coordinates);
      const pin = L.circleMarker(p.coordinates, {
        radius: p.kind === 'waypoint' ? 5 : 8,
        color: colors[p.kind],
        fillOpacity: ['provisional', 'unresolved'].includes(p.status) ? 0.18 : 0.85,
        dashArray: ['provisional', 'unresolved'].includes(p.status) ? '3 3' : null,
        weight: 2,
      })
        .bindPopup(make('span', placeText(p)), { maxWidth: Math.min(300, $('map').clientWidth - 70) })
        .addTo(map);
      const node = pin.getElement();
      node.setAttribute('role', 'button');
      node.setAttribute('tabindex', '0');
      node.setAttribute('aria-label', placeText(p));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          pin.openPopup();
        }
      });
    }
    for (const s of plan.segments) {
      for (const point of s.path) bounds.push(point);
      if (s.kind === 'stay') continue;
      L.polyline(s.path, {
        color: '#246e9a',
        dashArray: s.status === 'provisional' ? '6 6' : null,
        weight: 3,
      })
        .bindPopup(make('span', `${s.label} · ${s.status}`))
        .addTo(map);
    }
    const fit = () => {
      if (bounds.length)
        map.fitBounds(bounds, {
          paddingTopLeft: [60, 25],
          paddingBottomRight: [25, 40],
          maxZoom: 9,
          animate: false,
        });
    };
    $('fit').onclick = fit;
    $('fit').disabled = !bounds.length;
    if (bounds.length) fit();
    else map.setView([44, -106], 4);
    tiles.addTo(map);
  } catch {
    map?.remove();
    map = null;
    $('map').hidden = true;
    $('places').open = true;
    $('map-status').textContent = 'Map unavailable. The place list and calendar are still available.';
    $('fit').disabled = true;
  }
  let previewTime = null;
  const preview = $('preview');
  preview.disabled = $('live').disabled = false;
  // A local evening can fall on the following UTC date.
  const first = Date.parse(plan.startDate + 'T00:00:00Z');
  const last = Date.parse(plan.endDate + 'T00:00:00Z') + 86400000;
  preview.min = String(
    Math.floor(
      Math.min(first, plan.segments.length ? Date.parse(plan.segments[0].start) : first) / 60000,
    ) * 60000,
  );
  preview.max = String(
    Math.ceil(
      Math.max(last, plan.segments.length ? Date.parse(plan.segments.at(-1).end) : last) / 60000,
    ) * 60000,
  );
  const displayTime = (t) =>
    new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(t) + ' UTC';
  preview.addEventListener('input', () => {
    previewTime = Number(preview.value);
    update();
  });
  $('live').onclick = () => {
    previewTime = null;
    update();
  };
  function update() {
    const t = previewTime ?? Date.now();
    preview.value = String(Math.min(Number(preview.max), Math.max(Number(preview.min), t)));
    $('preview-time').textContent = (previewTime === null ? 'Now: ' : 'Preview: ') + displayTime(t);
    preview.setAttribute('aria-valuetext', displayTime(Number(preview.value)));
    const pos = plannedPosition(plan, t);
    if (pos) {
      $('position').textContent =
        ` ${previewTime === null ? 'Planned location' : 'Simulated location'}: ${pos.segment.label} · ${pos.segment.status} · estimated, not GPS`;
      if (map) {
        if (!marker)
          marker = L.circleMarker(pos.coordinates, {
            radius: 11,
            interactive: false,
            color: '#fff',
            weight: 3,
            fillColor: '#008cce',
            fillOpacity: 1,
          }).addTo(map);
        else marker.setLatLng(pos.coordinates);
        marker.bringToFront();
      }
    } else {
      $('position').textContent =
        (previewTime === null ? 'Planned location unavailable' : 'Preview location unavailable') +
        ': no selected timed segment covers this moment.';
      if (marker) {
        marker.remove();
        marker = null;
      }
    }
  }
  update();
  setInterval(update, 30000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) update();
  });
  function show(d, b) {
    document
      .querySelectorAll('.day[aria-pressed=true]')
      .forEach((e) => e.setAttribute('aria-pressed', 'false'));
    b.setAttribute('aria-pressed', 'true');
    $('details').replaceChildren(make('h3', `${d.date} · ${d.status}`));
    for (const a of d.activities)
      $('details').append(
        make('p', `${typeName[a.type]} — ${a.title}${a.status ? ' (' + a.status + ')' : ''}`),
      );
    if (!d.activities.length) $('details').append(make('p', 'No activity selected.'));
    b.closest('.week').after($('details'));
    $('details').scrollIntoView({ block: 'nearest' });
  }
  const groups = new Map();
  for (const d of plan.days) {
    const k = d.date.slice(0, 7);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(d);
  }
  for (const [month, ds] of groups) {
    const sect = make('section', '', 'month');
    sect.append(
      make(
        'h3',
        new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
          new Date(month + '-01T00:00:00Z'),
        ),
      ),
    );
    const grid = make('div', '', 'week');
    for (const w of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
      grid.append(make('div', w, 'weekday'));
    const offset = (new Date(ds[0].date + 'T00:00:00Z').getUTCDay() + 6) % 7;
    for (let i = 0; i < offset; i++) grid.append(make('div', ''));
    for (const d of ds) {
      let b = make('button', '', 'day');
      b.type = 'button';
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-controls', 'details');
      b.dataset.date = d.date;
      b.append(make('span', String(Number(d.date.slice(-2))), 'num'));
      for (const a of d.activities) {
        const label = make('span', '', 'act ' + a.type);
        label.append(
          make('span', typeName[a.type], 'wide'),
          make(
            'span',
            { maintenance: 'Tires', heli: 'Heli', lesson: 'Class' }[a.type] ?? typeName[a.type],
            'small',
          ),
        );
        b.append(label);
      }
      const status = make('span', '', 'status');
      status.append(
        make('span', d.status === 'unresolved' ? 'TBD' : d.status, 'wide'),
        make(
          'span',
          { provisional: 'Tent.', selected: 'Set', fixed: 'Fixed', unresolved: 'TBD' }[d.status],
          'small',
        ),
      );
      b.append(
        status,
        make(
          'span',
          ` ${d.date} · ${d.status}. ${d.activities.map((a) => a.title).join('. ')}`,
          'sr-only',
        ),
      );
      b.onclick = () => show(d, b);
      grid.append(b);
    }
    sect.append(grid);
    $('calendar').append(sect);
  }
} catch (e) {
  $('meta').textContent = 'Unable to load itinerary. Please try again later.';
  $('fit').disabled = true;
  $('map').hidden = true;
  $('places').hidden = true;
  $('position').textContent = 'No reliable planned position available.';
  $('preview').disabled = true;
  $('live').disabled = true;
}
