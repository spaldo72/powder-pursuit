# MAP-01 · December 18, 2026

Qualified the map software at `f4648dcb60bfd5f037c02551a79b1d67454d4755` on `develop/map-01`. The baseline was `17b755812c216bf8dc9fe62b325b068c26ffa300`, revision 4, updated `2026-12-18T00:38:44-05:00`, data blob `787463d597070e7a89f7529be147d71d6adbad07`. This snapshot has 34 dates, 16 approximate places and zero timed segments. The four linked destinations for December 18–25 were Aurora, Sandy, Alta and Snowbird. Unlinked activities were kept separate.

[Desktop relief](qualification/map-01/desktop.png) · [Full expedition](qualification/map-01/expedition.png) · [Mobile 3D](qualification/map-01/mobile.png)

These are local HTTP captures using revision 4 and actual provider tiles. [OpenFreeMap](https://openfreemap.org/) Liberty with adapted styling, [OpenMapTiles](https://openmaptiles.org/), © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and [Mapterhorn terrain](https://mapterhorn.com/attribution/). See [credits and controls](README.md).

## Qualification results

| Check | Result |
| --- | --- |
| Node 22.24.0 | Model, map and publication suites passed. Syntax checks passed for the application modules and test scripts. The Pages gate includes the new map tests and module checks. |
| Providers | Chrome 159.0.8154.107 and Playwright WebKit 27.2 rendered the real Liberty roads and labels, relief, satellite and 3D. Network responses included successful vector and elevation tiles in both engines. There were occasional numeric-expression warnings in the supplied style at close zoom with no visible failure. The earlier Leaflet raster map lacked equivalent interactive terrain. Mapterhorn covers both optional layers with one provider. |
| Layout and control checks | Both engines passed at 320×640, 390×844, 430×932, 768×1024 and 1440×960 with local substitutes. Checked viewport width, group activation, date switching, full-screen entry and Escape, list details, fit and calendar interaction. Also checked desktop zoom and keyboard pan. Real mobile capture used touch emulation. |
| Accessibility | Axe-core 4.14.1 returned no violations in the sampled WCAG 2 A/AA and 2.1 A/AA rules at the tested map sizes and mobile overview. Checked keyboard selection, mixed plan states and text rendering. Physical iPhones, iPads, assistive technology and real-world GPU performance were not tested. |
| Timing | In-memory tests checked unequal path lengths, cross-offset midpoint, stationary period, end exclusivity, gaps and provisional exclusion. Confirmed the map source contained travel paths only, plus the expected marker coordinates and disappearance. No position or inferred road line on revision 4. |
| Degradation and privacy | Blocked library, style and tile requests independently. The list and calendar remained usable. Tested escaped markup, private snapshot rejection, optional overview chart and image elements, and navigation back to the calendar. No browser test fixture is in the Pages artifact. |
| Concurrent data | In a disposable clone, created a competing data-only revision from the common base, merged the software, compared exact data blob IDs before and after, and reran all three Node suites successfully. Browser tests loaded a replacement revision across both pages. No rehearsal data was pushed. |

Run the [Node commands](README.md) from the repository root. Optional browser tests require Chrome, Playwright 1.66.1, axe-core 4.14.1 and Playwright WebKit. Install dependencies outside the site, set `NODE_PATH` to the test node_modules folder, and run `node tests/browser.cjs` and `node tests/browser.cjs --webkit`. These tests serve local assets through Playwright request interception. Use an ordinary browser and local HTTP preview for a limited real-provider check. The CI data path needs only Node.

Release through the [Pages workflow history](https://github.com/spaldo72/powder-pursuit/actions/workflows/pages.yml). Compare the current main data blob before integration. Verify validation and deployment for the released SHA and compare the live data, map and overview revision and timestamp.

---

# Powder Pursuit v0.2 · Qualification record

December 17, 2026, Eastern time. The supplied public snapshot is byte-for-byte unchanged. Revision 2 was generated at `2026-12-17T18:06:00-05:00`. Its Git blob is `913fcf3d3b42cbe34e79b97cecd2badeb15eca00`. The artifact is limited to the six files under `docs/`.

## Local results

| Check | Result | Evidence |
| --- | --- | --- |
| Model | Pass | Node 24.24.0 ran `tests/model.test.mjs`. Covered date continuity, leap dates, invalid offsets, trip boundaries, overlap, gaps, distance interpolation, stationary periods and provisional exclusion. Test intervals are isolated from changing published data. |
| Publication | Pass | `tests/publication.test.mjs` applied the same public schema as both pages. Private class, unexpected fields and expressly synthetic geometry were rejected. Manually reviewed revision 2 for public scope. |
| Syntax | Pass | `node --check docs/assets/app.mjs` succeeded. |
| Layout and links | Pass | Chromium 149.0.7827.0 over local HTTP at 320×640, 390×844, 430×932, 768×1024 and 1440×960. Checked width, 34 dates, Monday alignment, selected and unresolved details, six reachable pins, popups, fit control, both overview links, return link and revision on both pages. |
| Accessibility | Pass within scope | Keyboard activation, range value text and calendar state checked. Axe-core 4.14.1 reported zero violations in the selected WCAG A/AA rules on both pages at all five sizes. This is a browser simulation and automated sample. Physical devices and screen readers remain untested. |
| Map | Pass locally | Leaflet 1.9.4 CSS and JS matched the supplied integrity digests. One 1280×960 desktop viewport rendered six pins and 24 successful PNG responses through the development environment's HTTPS transport. Repeated tests used substitute tiles. Checked the [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/), visible attribution, standard endpoint, browser referrer, default tile caching and absence of bulk downloads. |
| Failures | Pass | Missing JS or CSS left a readable place list and calendar. Missing tiles produced a warning. Both pages rejected missing, malformed, private, unexpected-field and incomplete snapshots. Producer markup displayed as plain text. |
| Timeline | Pass locally | An in-memory test exercised automatic updates, travel across offsets, position interpolation, stationary transition, gaps, provisional exclusion, the last local evening, end exclusivity and return to now. The browser fixture stayed outside the site. |
| Workflow | Static check passed | YAML parsed with a main-branch gate, tests before artifact upload, and deploy dependent on validation. Only the deployment job requests write permissions. |

## Release checks and limits

[Initial deployment](https://github.com/spaldo72/powder-pursuit/actions/runs/50227637132) passed validation and deployment for commit `b4f6dce15cd97cfccd4191e7ad8a82ef51a0cdb4`. GitHub Pages confirmed GitHub Actions as source. Both public pages, the JSON, the stylesheet and both JS modules returned HTTP 200 and matched the qualified files byte-for-byte. The public browser showed all 24 tiles in view, six town pins, attribution, 34 dates and the expected revision and timestamp. The preview slider, return to now, January 13 details and overview round trip worked. No timed segments were added.

The first run reported two Node 20 deprecation annotations for the Pages actions. The workflow now targets configure-pages v6, upload-pages-artifact v5 and deploy-pages v5. These changes leave the published content unchanged. Refer to the [workflow history](https://github.com/spaldo72/powder-pursuit/actions/workflows/pages.yml) for subsequent runs.

The starter overview is derived from the original trip brief. Live Planning owns revisions. EVCI must supply accepted time windows with explicit offsets and mapped paths before planned position can be shown. Keep unknown periods blank. Review each publication for monotonic revision, fixed commitments, accuracy, provenance and privacy. Automated structural validation cannot establish those facts.
