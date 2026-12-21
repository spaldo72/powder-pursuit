import { loadPublicPlan, plannedPosition, travelProgress } from './model.mjs';
import { expedition } from './expedition.mjs';
import { renderOverview } from './overview.mjs';
import { formatMst } from './mountain-time.mjs';
import { playbackWindows, playbackWindowIndex, clampPlayback } from './horizon.mjs';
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
  const updated = make('time', 'Updated ' + formatMst(plan.updatedAt, true));
  updated.dateTime = plan.updatedAt;
  $('meta').append(updated);
  const atlas = expedition(plan, typeName);
  const progressCells = [];
  const estimateFor = d => (plan.travelEstimates ?? []).find(e => e.date === d && e.status !== 'provisional');
  const placeName = id => plan.places.find(p=>p.id===id)?.name ?? id;
  let previewTime = null;
  const preview = $('preview');
  preview.disabled = $('live').disabled = false;
  const period = $('preview-period');
  const windows = playbackWindows(plan);
  const full = { start: windows[0].start, end: windows.at(-1).end };
  const dateLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Etc/GMT+7' });
  const rangeLabel = w => dateLabel.format(w.start) + ' – ' + dateLabel.format(w.end);
  for (const [index, w] of windows.entries()) {
    const option = make('option', rangeLabel(w));
    option.value = String(index);
    period.append(option);
  }
  const allOption = make('option', 'Entire expedition');
  allOption.value = 'all';
  period.append(allOption);
  const chosenWindow = () => period.value === 'all' ? full : windows[Number(period.value)];
  function setBounds() {
    const w = chosenWindow();
    preview.min = String(w.start);
    preview.max = String(w.end);
    $('preview-start').textContent = formatMst(w.start);
    $('preview-end').textContent = formatMst(w.end);
  }
  function selectCurrentWindow() {
    period.value = String(playbackWindowIndex(windows, Date.now()));
    setBounds();
  }
  period.disabled = false;
  selectCurrentWindow();
  period.addEventListener('change', () => {
    const t = previewTime ?? Date.now();
    setBounds();
    previewTime = clampPlayback(t, chosenWindow());
    update();
  });
  preview.addEventListener('input', () => {
    previewTime = Number(preview.value);
    update();
  });
  $('live').onclick = () => {
    previewTime = null;
    selectCurrentWindow();
    update();
  };
  function update() {
    const t = previewTime ?? Date.now();
    if (previewTime === null && period.value !== 'all' && Number(period.value) !== playbackWindowIndex(windows, t)) selectCurrentWindow();
    preview.value = String(clampPlayback(t, chosenWindow()));
    $('preview-time').textContent = (previewTime === null ? 'Now: ' : 'Preview: ') + formatMst(t);
    preview.setAttribute('aria-valuetext', formatMst(Number(preview.value)));
    const pos = plannedPosition(plan, t);
    const activeEstimate = (plan.travelEstimates ?? []).find(e => e.status !== 'provisional' && t >= Date.parse(e.start) && t < Date.parse(e.end));
    for (const {node, estimate} of progressCells) node.textContent = placeName(estimate.destinationId) + ' · model ' + travelProgress(estimate,t).percent + '%';
    if (pos) {
      $('position').textContent =
        ` ${previewTime === null ? 'Planned location' : 'Simulated location'}: ${pos.segment.label} · ${pos.segment.status} · estimated, not GPS`;
    } else if (activeEstimate) {
      const q = travelProgress(activeEstimate,t);
      $('position').textContent = 'Estimated drive to '+placeName(activeEstimate.destinationId)+' · '+q.percent+'% ('+q.miles+' of '+activeEstimate.miles+' mi) · '+activeEstimate.averageMph+' mph model, not GPS; mapped road path unavailable.';
    } else {
      $('position').textContent =
        (previewTime === null ? 'Planned location unavailable' : 'Preview location unavailable') +
        ': no selected timed segment covers this moment.';
    }
    atlas.update(pos, previewTime);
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
    const estimate = estimateFor(d.date);
    if (estimate) {
      const departure = formatMst(estimate.start, true);
      const arrival = formatMst(estimate.end, true);
      $('details').append(
        make('p', `Distance model: ${estimate.miles} mi at ${estimate.averageMph} mph. ${departure} to ${arrival}, excluding stops. ${estimate.source}`),
      );
    }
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
      const estimate = estimateFor(d.date);
      if (estimate) {
        const node = make('span', '', 'act travel');
        b.append(node); progressCells.push({node,estimate});
      }
      b.onclick = () => show(d, b);
      grid.append(b);
    }
    sect.append(grid);
    $('calendar').append(sect);
  }
  update();
  renderOverview(plan.overview);
} catch (e) {
  $('meta').textContent = 'Unable to load itinerary. Please try again later.';
  $('tools').hidden = true;
  $('map').hidden = true;
  $('places').hidden = true;
  $('position').textContent = 'No reliable planned position available.';
  $('preview').disabled = true;
  $('preview-period').disabled = true;
  $('live').disabled = true;
  $('story').textContent = 'Overview unavailable. Please try again later.';
}
