# POS-01 qualification · December 20, 2026

Candidate branch [develop/pos-01](https://github.com/spaldo72/powder-pursuit/tree/develop/pos-01). Controlled [main commit](https://github.com/spaldo72/powder-pursuit/commit/20edcfcc378d31c3cf07d090d7a9aa3e51cdc857) with revision 5 and blob `84b3563f7e63b2b38548cc717ada437f2b4cfaaf`. Public data unchanged. [Runbook, providers and licenses](../../routing/README.md) · [Actions history](https://github.com/spaldo72/powder-pursuit/actions/workflows/road-preview.yml).

## Model results

OSRM driving on public town references, retrieved December 20. The first two rows use the existing departure times. The last two are independent December 20 test cases using 09:00. None records travel observed on the ground.

| Pair | Road metres | Miles | Vertices | Start local | Seconds | End local |
| --- | ---: | ---: | ---: | --- | ---: | --- |
| Dec 18 Atlanta → Kuttawa | 565246.7 | 351.228016 | 4677 | 12:40:00 −05 | 19453 | 17:04:13 −06 |
| Dec 21 Aurora → Sandy | 847546.5 | 526.640979 | 10879 | 10:00:00 −07 | 29168 | 18:06:08 −07 |
| Kansas City, MO → Aurora | 952918.5 | 592.116104 | 5316 | 09:00:00 −06 | 32794 | 17:06:34 −07 |
| Blue River → Kamloops, BC | 233927.0 | 145.355499 | 1797 | 09:00:00 −07 | 8050 | 11:14:10 −07 |

The [BC time change](https://news.gov.bc.ca/releases/2026AG0013-000209) matters for the Canadian winter example. Its departure is unrelated to the protected January heli day and evening transfer. Revision 5 has no structured pair for December 19 or 20. Both await an accepted EVCI update. No attempt was made to fill either gap.

The default 854586.7 m Aurora route used I-80 through Wyoming. A second query with `alternatives=3&steps=true` returned alternative index 1 with I-70, US-6 and I-15 matching the proposed corridor. Only the latter is retained. Other records used index 0. Each query used `/route/v1/driving/lon,lat;lon,lat?overview=full&geometries=polyline6&generate_hints=false` on router.project-osrm.org. The retrieval times are in the compact records. No intermediate destinations were supplied. Route choice still needs operational review.

## Evidence

[19:00 UTC](1900.png) · [20:22 UTC](2022.png) · [21:43 UTC](2143.png) · [Mobile at 20:22 UTC](mobile.png)

![Atlanta to Kuttawa road preview at 20:22 UTC](2022.png)

The screenshots use the local site and an isolated one-day test with the sourced Atlanta path. Credits include [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/), [Mapterhorn](https://mapterhorn.com/attribution/), OSRM and © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). [Report map errors](https://www.openstreetmap.org/fixthemap).

- Node 22.24.0 with tzdata 2026e passed [12 routing tests](../../tests/routing.test.mjs). Each row above has exact vertex count, provider distance within 1 mm after miles rounding, local timestamps and elapsed seconds checked separately. The reference divides integer millimetres times 3600 by 104607360 mm per hour with half-up rounding. Atlanta starts at 17:40 UTC and ends at 23:04:13 UTC.
- Independently summing local equirectangular edges yielded 565351.5, 846687.1, 951003.5 and 233597.8 metres respectively. Deviations from OSRM were under 0.21%. Half-distance latitude/longitude references were [35.384710, −85.983104], [39.122607, −108.678393], [39.009808, −99.865789] and [51.588353, −120.128153]. Assertions compare the existing spherical interpolation within 0.000001° per axis. Exact first and final vertices match at fractions 0 and 1. One millisecond before arrival approaches the last vertex. At the exclusive end the isolated marker disappears.
- [Browser probe](../../tests/road-browser.cjs) checked all 4677 coordinates in the MapLibre source, vector tile responses, visible credits, page errors and viewport width. Chrome 159.0.8154.108 and touch-emulated WebKit 27.2 matched [33.750147, −84.390268] at departure, then [34.763722, −85.001681], [35.383397, −85.981782] and [36.334429, −86.906200] at the three screenshot times within 0.00001°. At 23:05 UTC there was no marker. The one-minute slider cannot select the precise second of arrival. Physical mobile hardware was not tested.
- Existing model, map and publication suites passed. The existing browser suite passed in both engines with local tile substitutes at 320×640, 390×844, 430×932, 768×1024 and 1440×960, including sampled accessibility checks. Fixtures clear inherited estimates when replacing places.
- Additional assertions cover spring DST, midnight, an explicit evening on a protected day, missing pairs, provisional exclusion, bad offsets and coordinates, corrupted geometry, incorrect road lengths, overlapping intervals, HTTP 429 suspension, outage, unchanged numerical progress, one mock request across two cache loads, preservation of days, places, overview, charts, images and stay, no-op replay, stale blobs, a lock conflict and a concurrent edit before rename. Provider failures use test doubles.

Reproduce from the repository root using the [Node instructions](../../README.md) and the [browser prerequisites](../../QUALIFICATION.md). Run `node tests/road-browser.cjs` and `node tests/road-browser.cjs --webkit` sparingly to capture live basemaps. No live routing is required.

## Review before integration

The draft changes two estimates and adds two mapped segments. It leaves the existing Kuttawa stay at 17:05 CST, creating an intentional 47-second unknown interval. The original prose still describes 352 miles and 17:05 CST, 18:18 MST and missing paths. Live Planning and EVCI should reconcile that text with accepted results before publishing. Retain the separate weather-dependent 22:00–23:30 MST operational arrival window unless EVCI changes it. The 65 mph visualization excludes stops and delays and gives no driving advice.

- POS-02 can reconcile the Kuttawa boundary and establish sourced stationary coverage without silently extending either interval.
- POS-03 can expose local offsets, second-level boundaries and route availability alongside slider and map state.
- POS-04 can rehearse connected dispatch, stale-base rejection, single-file guarded publication, Pages verification and recovery. Verify the approved sourcing path for new cache misses first.

Independent review and owner acceptance precede any production merge.
