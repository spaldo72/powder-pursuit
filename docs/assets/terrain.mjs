import { groups } from './horizon.mjs';

const $ = (id) => document.getElementById(id);
const lngLat = ([lat, lng]) => [lng, lat];
const dem = {
  type: 'raster-dem',
  tiles: ['https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'],
  encoding: 'terrarium',
  tileSize: 512,
  maxzoom: 12,
};
const empty = () => ({ type: 'FeatureCollection', features: [] });

async function outdoorStyle() {
  const response = await fetch('https://tiles.openfreemap.org/styles/liberty', {
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw Error('No basemap style');
  const style = await response.json();
  // Keep the provider's road shields and place labels above both backgrounds.
  style.layers = style.layers.filter((l) => !['natural_earth', 'building-3d'].includes(l.id));
  delete style.sources.ne2_shaded;
  Object.assign(style.sources, {
    relief: dem,
    imagery: {
      type: 'raster',
      tiles: ['https://tiles.mapterhorn.com/imagery/{z}/{x}/{y}.webp'],
      tileSize: 512,
      maxzoom: 13,
    },
    itinerary: { type: 'geojson', data: empty() },
  });
  for (const l of style.layers) {
    if (l.id === 'background') l.paint['background-color'] = '#f5f2e9';
    if (l.id === 'water') l.paint['fill-color'] = '#89cce7';
    if (l.id === 'landcover_wood') l.paint['fill-color'] = '#89c7a2';
    if (l.id === 'park') l.paint = { 'fill-color': '#bbdfc1', 'fill-opacity': 0.54 };
    if (l.id === 'road_motorway')
      l.paint['line-width'] = ['interpolate', ['linear'], ['zoom'], 5, 0.7, 7, 1.4, 12, 4, 20, 18];
  }
  const insertBefore = (match, ...layers) => {
    const index = style.layers.findIndex(match);
    style.layers.splice(index < 0 ? style.layers.length : index, 0, ...layers);
  };
  insertBefore(
    (l) => l.id === 'waterway_tunnel',
    {
      id: 'shade',
      type: 'hillshade',
      source: 'relief',
      paint: {
        'hillshade-exaggeration': 0.62,
        'hillshade-shadow-color': '#334d62',
        'hillshade-highlight-color': '#fffdf4',
        'hillshade-accent-color': '#465e65',
      },
    },
    { id: 'sat', type: 'raster', source: 'imagery', layout: { visibility: 'none' } },
  );
  insertBefore(
    (l) => l.type === 'symbol' && l.layout?.['text-field'],
    ...['outline', 'fixed', 'selected', 'provisional'].map((status, i) => ({
      id: 'route-' + status,
      type: 'line',
      source: 'itinerary',
      ...(i ? { filter: ['==', ['get', 'status'], status] } : {}),
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-width': i ? 5 : 8,
        'line-color': ['#fff', '#154197', '#007768', '#ac4904'][i],
        ...(i === 3 ? { 'line-dasharray': [1.5, 2] } : {}),
      },
    })),
  );
  return style;
}

// A fixed viewport also works on iPhone browsers without element fullscreen support.
function expanded(on) {
  $('atlas').classList.toggle('expanded', on);
  document.body.classList.toggle('locked', on);
  for (const e of document.querySelectorAll(
    'body > header, body > footer, main > section:not(#atlas)',
  ))
    e.inert = on;
  $('expand').setAttribute('aria-pressed', String(on));
  $('expand').title = on ? 'Exit full screen' : 'Full screen';
  $('expand').setAttribute('aria-label', $('expand').title);
}

export async function mountMap(makePin, select, reset, detach) {
  let map,
    watcher,
    timeout,
    stopped = false;
  const gl = window.maplibregl;
  const container = $('map');
  const credits = document.querySelector('.credits');
  const warn = (text) => {
    $('map-status').textContent = text;
  };
  function fail() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timeout);
    watcher?.disconnect();
    detach();
    expanded(false);
    $('tools').hidden = credits.hidden = container.parentNode.hidden = true;
    warn('Map unavailable. Browse the destination list or reload to retry.');
    map?.remove();
  }
  try {
    if (!gl || !$('map-style').sheet?.cssRules.length) throw Error('Missing map assets');
    warn('Loading terrain…');
    const style = await outdoorStyle();
    map = new gl.Map({
      container,
      style,
      center: [-108, 44],
      zoom: 4,
      maxZoom: 17,
      maxPitch: 55,
      attributionControl: false,
      renderWorldCopies: false,
      dragRotate: false,
      touchPitch: false,
      pixelRatio: Math.min(devicePixelRatio, 2),
      fadeDuration: 120,
    });
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.scrollZoom.disable();
    container.addEventListener(
      'wheel',
      (event) => {
        if (event.ctrlKey || event.metaKey || $('atlas').classList.contains('expanded'))
          map.scrollZoom.enable();
        else map.scrollZoom.disable();
      },
      { capture: true, passive: true },
    );
    let view,
      markers = [],
      point,
      lastSegment,
      satellite = false,
      tilted = false,
      fitted = true;
    let ready = false;
    const motion = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450);
    const paths = () => {
      const source = map.getSource('itinerary');
      if (!source || !view || !ready) return;
      const data = empty();
      for (const s of view.segments)
        if (s.kind === 'travel')
          data.features.push({
            type: 'Feature',
            properties: { status: s.status },
            geometry: { type: 'LineString', coordinates: s.path.map(lngLat) },
          });
      source.setData(data);
    };
    function pins() {
      if (!view || stopped) return;
      const sets = groups(
        [...view.places].sort(
          (a, b) =>
            Number(['ski', 'lesson', 'heli'].includes(b.kind)) -
            Number(['ski', 'lesson', 'heli'].includes(a.kind)),
        ),
        (p) => map.project(lngLat(p.coordinates)),
      );
      const occupied = sets.map(({ x, y }) => ({ x, y, w: 25, h: 26 }));
      occupied.push(
        { x: 107, y: 37, w: 107, h: 33 },
        { x: container.clientWidth - 34, y: 113, w: 34, h: 113 },
      );
      const options = [
        ['bottom', 0, 37],
        ['top', 0, -45],
        ['right', 85, 0],
        ['left', -85, 0],
      ];
      const previous = markers;
      markers = sets.map(({ x, y, members }) => {
        let marker = previous.find(
          (m) => m.members.length === members.length && m.members.every((p, i) => p === members[i]),
        );
        if (!marker) {
          const button = makePin(members);
          button.onclick = () => select(members);
          marker = new gl.Marker({ element: button, anchor: 'center' })
            .setLngLat(lngLat(members[0].coordinates))
            .addTo(map);
          marker.members = members;
        }
        const name = marker.getElement().querySelector('.pin-name');
        name.hidden = true;
        for (const [side, dx, dy] of options) {
          const a = x + dx,
            b = y + dy;
          if (
            a < 60 ||
            b < 34 ||
            a > container.clientWidth - 60 ||
            b > container.clientHeight - 38 ||
            occupied.some((r) => Math.abs(a - r.x) < r.w + 57 && Math.abs(b - r.y) < r.h + 10)
          )
            continue;
          name.dataset.side = side;
          name.hidden = false;
          occupied.push({ x: a, y: b, w: 57, h: 13 });
          break;
        }
        marker.getElement().tabIndex =
          x < 0 || y < 0 || x > container.clientWidth || y > container.clientHeight ? -1 : 0;
        marker.getElement().removeAttribute('aria-label');
        marker.getElement().querySelector('.sr-only').textContent =
          ' ' +
          members
            .map((p, i) => (i || name.hidden ? p.name + ' ' : '') + p.kind + ' ' + p.status)
            .join(', ');
        return marker;
      });
      previous.filter((m) => !markers.includes(m)).forEach((m) => m.remove());
    }
    function fit(subset) {
      fitted = !subset;
      const bounds = new gl.LngLatBounds();
      for (const p of subset ?? view.places) bounds.extend(lngLat(p.coordinates));
      if (!subset) for (const s of view.segments) for (const p of s.path) bounds.extend(lngLat(p));
      if (bounds.isEmpty()) return;
      const narrow = container.clientWidth < 480;
      map.fitBounds(bounds, {
        padding: { left: narrow ? 35 : 86, right: narrow ? 67 : 98, top: 78, bottom: 74 },
        maxZoom: subset ? 14 : 11,
        duration: subset ? motion() : 0,
      });
    }
    function draw(next) {
      view = next;
      $('road-credit').hidden = !view.segments.some(s => s.id.startsWith('pos01:'));
      paths();
      fit();
      pins();
    }
    function locate(pos, preview) {
      if (!pos || !view.segments.includes(pos.segment)) {
        point?.remove();
        point = lastSegment = null;
        return;
      }
      if (!point) {
        const dot = document.createElement('div');
        dot.className = 'estimate';
        dot.setAttribute('role', 'img');
        point = new gl.Marker({ element: dot });
      }
      const name = (preview === null ? 'Planned' : 'Preview') + ' · no GPS';
      point.getElement().setAttribute('aria-label', name + ' · ' + pos.segment.label);
      point.getElement().textContent = name;
      point.setLngLat(lngLat(pos.coordinates));
      if (!lastSegment) point.addTo(map);
      if (
        (lastSegment !== pos.segment || preview !== null) &&
        !map.getBounds().contains(lngLat(pos.coordinates))
      )
        fit();
      lastSegment = pos.segment;
    }
    function imagery(on) {
      satellite = on;
      $('imagery-note').hidden = !on;
      $('satellite').setAttribute('aria-pressed', String(on));
      map.setLayoutProperty('sat', 'visibility', on ? 'visible' : 'none');
      map.setLayoutProperty('shade', 'visibility', on ? 'none' : 'visible');
    }
    function terrain(on) {
      tilted = on;
      $('terrain').setAttribute('aria-pressed', String(on));
      if (on && !map.getSource('elevation')) map.addSource('elevation', dem);
      map.setTerrain(on ? { source: 'elevation', exaggeration: 1.25 } : null);
      map.easeTo({ pitch: on ? 48 : 0, duration: motion() });
    }
    $('satellite').onclick = () => imagery(!satellite);
    $('terrain').onclick = () => terrain(!tilted);
    $('fit').onclick = reset;
    $('plus').onclick = () => {
      fitted = false;
      map.zoomIn({ duration: motion() });
    };
    $('minus').onclick = () => {
      fitted = false;
      map.zoomOut({ duration: motion() });
    };
    $('expand').onclick = () => expanded(!$('atlas').classList.contains('expanded'));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && $('atlas').classList.contains('expanded')) {
        expanded(false);
        $('expand').focus();
      }
    });
    map.on('movestart', (e) => {
      if (e.originalEvent) fitted = false;
    });
    map.on('moveend', pins);
    watcher = new ResizeObserver(() => {
      map.resize();
      if (fitted && view) fit();
      pins();
    });
    watcher.observe(container);
    credits.hidden = false;
    timeout = setTimeout(fail, 22000);
    map.on('error', (e) => {
      if (stopped) return;
      const source = e.sourceId ?? e.tile?.source;
      if (source === 'imagery' && satellite) imagery(false);
      if (source === 'elevation' && tilted) terrain(false);
      if (source === 'openmaptiles' && !e.tile && !ready) {
        fail();
        return;
      }
      warn('Some map layers are unavailable. Check the destination list for details.');
    });
    map.on('webglcontextlost', fail);
    map.once('load', () => {
      clearTimeout(timeout);
      ready = true;
      $('tools').hidden = false;
      if ($('map-status').textContent === 'Loading terrain…') warn('');
      paths();
      pins();
    });
    return {
      draw,
      fit,
      locate,
      focus(p) {
        fitted = false;
        map.easeTo({
          center: lngLat(p.coordinates),
          zoom: Math.max(11.25, map.getZoom()),
          duration: motion(),
        });
      },
    };
  } catch {
    fail();
    return null;
  }
}
