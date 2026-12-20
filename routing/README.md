# POS-01 · Road preview for producers

The [qualification record](../qualification/pos-01/README.md) covers four US and Canadian drives. The [public contract](../PUBLISHING_CONTRACT.md) governs acceptance. The CLI reads one sanitized snapshot and returns a report and, on material change, one validated draft. It has no publishing credentials. The browser only reads the published snapshot.

## Run from GitHub

[Road preview](../.github/workflows/road-preview.yml) runs on pushes to `develop/pos-01`. It checks the candidate, checks out current `main` separately, logs that commit, verifies the data blob and runs without routing network requests. Download `pos-01-review` from the run for the report and any draft. Artifacts expire after five days. Keep all inputs, service names and artifacts public-safe. Success means the process ran. Inspect `skipped`, `unavailable` and `review` before using any result.

[Workflow dispatch](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_dispatch) becomes available when the workflow exists on the default branch. After review and acceptance a connected producer with Actions access can dispatch `road-preview.yml` on `main` and read the artifact through GitHub, without the owner running a local process. The job has read-only repository permissions and no Pages or commit step. An optional public repository variable `POS01_OSRM_ORIGIN` enables cache misses on dispatch only. Set it only to a service authorized for this purpose and redistribution. No credentials or private hosts. The job includes a copy of the updated road cache for review in that case.

Live Planning and EVCI should read the current contract, itinerary and blob first. Reconcile proposed geometry, narrative and operational context within their respective scopes. If needed, rebuild against the latest accepted in-memory edits in a cloud checkout using `--input`. Never replace a newer source with the draft. Compare the report's base and revision to the current file again and use the prior SHA with GitHub's [update file API](https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents) or equivalent guarded commit. On conflict reread and regenerate. Keep any reviewed new road records outside the site in a separate software/cache change. POS-04 owns automated publication and deployed verification.

## Local or cloud CLI

Run at the repository root with current Node 22, full ICU and current time zone data. No npm install for generation or unit tests.

```sh
node --test tests/routing.test.mjs
node routing/cli.mjs
node routing/cli.mjs --input docs/data/trip.json --out draft.json
```

- Default is a JSON report on stdout. `--out` creates a new draft only when material changes exist. A partial draft preserves unavailable legs. Use a fresh output path.
- `--at` accepts an explicit offset timestamp later than the input for deterministic replay. Omit it for real generation time. Same input, road records, runtime and timestamp yield the same draft. A new network lookup records actual retrieval time.
- For a reviewed replacement in a clean local checkout use `node routing/cli.mjs --write --expect-blob SHA`, substituting the exact input Git blob from the report verified against the current approved base. `--input` can instead name a disposable copy. The tool normalizes CRLF for the Git SHA, takes an exclusive sibling lock, compares original bytes again and renames a sibling temporary file. It refuses unavailable routes, invalid data, stale input and overlapping intervals. No change means no revision. The lock coordinates CLI writers only. Remote concurrency requires GitHub's SHA guard.
- A cache miss can use `--osrm http://127.0.0.1:5000` with an authorized local OSRM car graph or an authorized HTTPS origin. Supply an existing operator service with the relevant region and a driving profile. No such server is provisioned by this candidate. `--cache DIRECTORY` replaces the default `routing/roads`. Keep US and Canadian extracts connected for cross-border routing. Requests contain only public endpoint coordinates and options. A 20-second timeout, transport error or HTTP failure suspends further misses for that run. Respect provider retry guidance. No retries or demo failover.
- Curate caches by directed public ID pair (`origin-destination.json`). Check the exact coordinate pair, car profile, provider, retrieval instant, route choice and license. Pin the compact record for replay. For changed roads, restrictions, endpoint edits or corridor decisions, regenerate in a fresh cache, review and replace the relevant record. Reuse has no automatic freshness guarantee. An already generated segment is preserved. To revise it, the producer must intentionally retire that paired segment and reconcile the structured input in a new draft.

## Why OSRM

| Option | Assessment |
| --- | --- |
| [OSRM](https://github.com/Project-OSRM/osrm-backend) driving on OpenStreetMap | Open-source engine. [Route API](https://project-osrm.org/docs/v5.24.0/api/#route-service) supplies distance in metres, full geometry, alternatives and step road references. Four routes checked across the US and Canada. Reviewed static results need no runtime service, key or subscription. Running continental graphs independently requires storage, memory and refresh work. |
| [Valhalla](https://github.com/valhalla/valhalla#demo-server) | Planet coverage and flexible costing. The shared demo also has fair-use limits and asks public client developers to identify and contact them. A separate graph pipeline or adapter would add maintenance without solving availability. |
| [openrouteservice](https://giscience.github.io/openrouteservice/hosted-api-restrictions) | Hosted driving distance limit of 6,000 km suits these legs. [Account keys and quotas](https://ask.openrouteservice.org/t/deprecating-api-openrouteservice-org-in-favour-of-api-heigit-org/7912) add operational dependencies. Self-hosting requires another graph service. |

The [OSRM demo](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server) allows reasonable noncommercial use without uptime, update or latency guarantees. [FOSSGIS conditions](https://www.fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/) and [service notes](https://routing.openstreetmap.de/about.html) specify an identifying user agent, referrer where possible, one script connection, at most one request per second, attribution and a correction link, with no bulk downloading. Requests are logged. Websites using the service must provide reachable operator email. Only a standalone qualification script contacted the demo, serially and below the limit. No website, Action or CLI here uses that service online. Do not enable direct website access without resolving all service conditions, including contact information. No paid routing service, new account or recurring routing fee. Future infrastructure costs would need separate evaluation.

Static OSRM route records in `routing/roads` and `tests/roads` contain data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), provided here under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Preserve attribution and licenses when redistributing. [Fix the map](https://www.openstreetmap.org/fixthemap). The records retain the OSRM full polyline6 and distance, with endpoint inputs, retrieval time, profile, alternative index and available step references. They omit directions, names, hints and provider durations. Neither live conditions nor actual driving paths are established.

## Boundaries

OSRM receives longitude first. The decoder emits latitude first for the existing distance-weighted model. Generated paths must have bends, valid coordinates, snaps within 1 km, no step over 10 km and cumulative spherical length within 2% of provider distance. A change over 5% from an existing model estimate stops generation for review. These are conservative candidate checks, not evidence of winter road suitability. Aurora–Sandy additionally requires the three proposed highway references. Revisit this check if EVCI changes the corridor. Missing or suspect geometry leaves prior numbers intact and unknowns blank. No routing from prose, new ski choices, inferred intermediate towns, GPS, or new stationary intervals.
