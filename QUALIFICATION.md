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
