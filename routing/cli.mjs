import { parseArgs } from 'node:util';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { generate } from './plan.mjs';
import { roadSource } from './osrm.mjs';

// Match the repository's LF Git blobs on Windows checkouts as well as Linux.
export function blob(text) {
  const bytes = Buffer.from(text.replaceAll('\r\n', '\n'));
  return createHash('sha1')
    .update('blob ' + bytes.length + '\0')
    .update(bytes)
    .digest('hex');
}

export function replaceSnapshot(file, before, after) {
  const lock = file + '.lock',
    temp = file + '.' + randomUUID();
  writeFileSync(lock, '', { flag: 'wx' });
  try {
    writeFileSync(temp, after, { flag: 'wx' });
    try {
      if (readFileSync(file, 'utf8') !== before) throw Error('Concurrent snapshot update');
      renameSync(temp, file);
    } catch (err) {
      unlinkSync(temp);
      throw err;
    }
  } finally {
    unlinkSync(lock);
  }
}

export async function run(args) {
  const { values } = parseArgs({
    args,
    options: {
      input: { type: 'string', default: 'docs/data/trip.json' },
      out: { type: 'string' },
      write: { type: 'boolean' },
      'expect-blob': { type: 'string' },
      at: { type: 'string' },
      cache: { type: 'string' },
      osrm: { type: 'string' },
    },
  });
  const { input, out, write, at, cache, osrm } = values;
  const expected = values['expect-blob'];
  if (write && (!expected || out)) throw Error('Use --write with --expect-blob and without --out');
  const before = readFileSync(input, 'utf8');
  const sha = blob(before);
  if (expected !== undefined && expected !== sha)
    throw Error('Stale itinerary blob. Reread and reapply');
  const snapshot = JSON.parse(before);
  const { plan, report, changed } = await generate(snapshot, {
    at,
    lookup: roadSource({ cache, osrm }),
  });
  console.log(JSON.stringify({ base: sha, revision: snapshot.revision, changed, report }, null, 2));
  if (write && report.some((row) => row.unavailable))
    throw Error('Incomplete routing. Retaining previous snapshot');
  if (!changed) return;
  const after = JSON.stringify(plan, null, 2) + '\n';
  if (write) {
    replaceSnapshot(input, before, after);
  }
  if (out) {
    if (readFileSync(input, 'utf8') !== before) throw Error('Concurrent snapshot update');
    writeFileSync(out, after, { flag: 'wx' });
  }
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  run(process.argv.slice(2)).catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
