import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkRoad } from '../docs/assets/model.mjs';

// OSRM geometry=polyline6 encodes signed deltas, latitude first, in millionths.
function decode(text) {
  if (typeof text !== 'string' || text.length > 2000000)
    throw Error('Missing or oversized geometry');
  let index = 0,
    lat = 0,
    lon = 0;
  function delta() {
    let value = 0;
    for (let shift = 0; shift <= 25; shift += 5) {
      const c = text.charCodeAt(index++) - 63;
      if (!(c >= 0 && c < 64)) break;
      value += (c & 31) * 2 ** shift;
      if (c < 32) return value % 2 ? -(value + 1) / 2 : value / 2;
    }
    throw Error('Malformed polyline6');
  }
  const path = [];
  while (index < text.length) path.push([(lat += delta()) / 1e6, (lon += delta()) / 1e6]);
  return path;
}

function unpack(record, origin, destination) {
  if (
    record.profile !== 'driving' ||
    !/^[a-z0-9.-]+$/.test(record.provider) ||
    !Number.isFinite(Date.parse(record.retrieved)) ||
    JSON.stringify(record.origin) !== JSON.stringify(origin.coordinates) ||
    JSON.stringify(record.destination) !== JSON.stringify(destination.coordinates)
  )
    throw Error('Route cache mismatch. Review endpoints and source');
  const path = decode(record.polyline6);
  checkRoad(path, record.meters, origin.coordinates, destination.coordinates);
  if (
    origin.id === 'aurora' &&
    destination.id === 'sandy' &&
    !['I 70', 'US 6', 'I 15'].every((ref) => record.refs.includes(ref))
  )
    throw Error('OSRM route differs from the proposed Utah corridor');
  return {
    path,
    meters: record.meters,
    source:
      'OSRM driving via ' +
      record.provider +
      ' (' +
      record.retrieved.slice(0, 10) +
      '), © OpenStreetMap contributors, ODbL',
  };
}

export function roadSource({
  cache = fileURLToPath(new URL('./roads/', import.meta.url)),
  osrm,
  request = fetch,
} = {}) {
  const server = osrm && new URL(osrm);
  if (
    server &&
    (server.href !== server.origin + '/' ||
      (server.protocol !== 'https:' &&
        !['http://localhost', 'http://127.0.0.1'].includes(
          server.protocol + '//' + server.hostname,
        )) ||
      /(^|\.)(project-osrm\.org|openstreetmap\.de)\.?$/.test(server.hostname))
  )
    throw Error('Use an authorized OSRM origin, not a shared demo');
  let suspended = false;
  return async (from, to) => {
    if (![from.id, to.id].every((id) => /^[a-z0-9][a-z0-9-]*$/.test(id)))
      throw Error('Invalid road key');
    const file = join(cache, from.id + '-' + to.id + '.json');
    try {
      return unpack(JSON.parse(readFileSync(file, 'utf8')), from, to);
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
    if (!server) throw Error('No cached route and no authorized OSRM service configured');
    if (suspended) throw Error('OSRM requests suspended for this run');
    const coords = [from, to].map((p) => [...p.coordinates].reverse().join(',')).join(';');
    const url =
      server.origin +
      '/route/v1/driving/' +
      coords +
      '?overview=full&geometries=polyline6&generate_hints=false&steps=true&alternatives=3';
    let data;
    try {
      const response = await request(url, {
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
        headers: {
          'User-Agent': 'PowderPursuit-POS01/1.0 (+https://github.com/spaldo72/powder-pursuit)',
        },
      });
      if (!response.ok)
        throw Error(
          'OSRM HTTP ' +
            response.status +
            (response.status === 429 ? ' rate limit. Respect Retry-After before retrying' : ''),
        );
      data = await response.json();
    } catch (err) {
      suspended = true;
      throw err;
    }
    if (data.code !== 'Ok' || !Array.isArray(data.routes) || !data.routes.length)
      throw Error('No OSRM route');
    let last;
    for (const [alternative, route] of data.routes.entries()) {
      const refs = route.legs?.[0]?.steps?.flatMap((s) => s.ref?.split('; ') ?? []) ?? [];
      const record = {
        origin: from.coordinates,
        destination: to.coordinates,
        retrieved: new Date().toISOString(),
        provider: server.hostname,
        profile: 'driving',
        alternative,
        refs: [...new Set(refs.filter(Boolean))],
        meters: route.distance,
        polyline6: route.geometry,
      };
      let road;
      try {
        road = unpack(record, from, to);
      } catch (err) {
        last = err;
        continue;
      }
      mkdirSync(cache, { recursive: true });
      writeFileSync(file, JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
      return road;
    }
    throw last;
  };
}
