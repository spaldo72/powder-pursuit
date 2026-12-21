# Powder Pursuit · Winter 2026–27

[Map and calendar](https://spaldo72.github.io/powder-pursuit/) · [Overview](https://spaldo72.github.io/powder-pursuit/#overview) · [Public snapshot](docs/data/trip.json) · [Deployment history](https://github.com/spaldo72/powder-pursuit/actions/workflows/pages.yml)

## POS-01 road preview

[Producer instructions and routing terms](routing/README.md) · [Timing assertions and browser captures](qualification/pos-01/README.md) · [Read-only cloud preview](.github/workflows/road-preview.yml)

Run `node routing/cli.mjs` to model established intercity drives using reviewed OSRM paths. Default execution prints a report and leaves the site untouched. The candidate changes no accepted itinerary data. Independent review and owner acceptance are pending.

## MAP-01 expedition map

The map, calendar, overview, charts and image gallery use a single validated public snapshot. The map opens in Full expedition, showing every known location, including those with no linked dates. The optional Next 7 days filter uses the existing Mountain Standard Time calendar window. Tap a numbered group to zoom or choose a destination from the list. A marker represents the named place and its status. Its count includes nearby pins, which may have different statuses. The guide shows linked activities and their own certainty. Unlinked activities stay separate. No place is inferred from narrative text.

- Drag or pinch, use the zoom buttons, or focus the map and use the arrow and +/- keys. Use Ctrl or Command with the scroll wheel in the embedded map. Fit returns to the current date window. Full screen fills the browser viewport. Escape exits it.
- Satellite shows archive imagery. 3D adds terrain with 1.25× vertical exaggeration. Both are optional and can use more bandwidth and graphics memory. Coverage, age and resolution vary. Use the itinerary for planning only. The map provides no current snow, avalanche, road or navigation information.
- Playback opens on the seven-day block containing the current date, anchored to the expedition start. Select another block or Entire expedition; the final block is clipped to the trip end. Return to now restores the current block. The map filter is independent; a preview outside the near-term map window restores Full expedition. The Mountain Standard Time preview uses only supplied timed paths. A highlighted estimate appears for fixed or selected intervals. Provisional travel, gaps and missing geometry cannot drive it. No location permission, tracking or booking checks. A preview outside the near-term window can switch to the full expedition.
- A missing renderer, WebGL or map style leaves the destination guide, timeline and calendar usable. Partial tile failures show a warning. Reload to retry.

### Technology and credits

[MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) 5.24.2 is served locally from the npm distribution with its [BSD-3-Clause license and bundled notices](docs/assets/maplibre/LICENSE.txt). For a renderer upgrade copy the two matching dist assets and license together and repeat qualification. No build step is needed for Pages.

[OpenFreeMap](https://openfreemap.org/) supplies Liberty vector cartography. MAP-01 adjusts colors and road widths, replaces the background relief, omits extruded buildings and adds imagery and itinerary layers. [OpenMapTiles and Liberty license credits](https://github.com/hyperknot/openfreemap/blob/main/LICENSE.md) include BSD-3-Clause code and [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) design. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. [Mapterhorn](https://mapterhorn.com/data-access/) supplies Terrarium elevation and imagery under [source-specific licenses](https://mapterhorn.com/attribution/). Retain the visible attribution and links, including in screenshots.

The public endpoints require no subscription, account or API key. [OpenFreeMap](https://openfreemap.org/) offers no free-service SLA. [Mapterhorn usage terms](https://mapterhorn.com/faq/) allow interactive use. Neither source is under our control. Browser requests disclose ordinary network information and the viewed tile area to providers. Use on-demand loading, normal browser caching and local test doubles for repeated checks. No tile archiving, analytics or prefetch jobs.

## Local preview and validation

Run these commands from the repository root with Node 22 or compatible and Python 3.

```sh
node tests/model.test.mjs
node tests/map.test.mjs
node tests/publication.test.mjs
node --test tests/routing.test.mjs
node --check docs/assets/app.mjs
node --check docs/assets/terrain.mjs
node --check docs/assets/expedition.mjs
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [the preview](http://127.0.0.1:8000/). See [MAP-01 qualification](QUALIFICATION.md) for the separate browser tests and screenshots.

## Publishing

The owner authorized public access on December 17, 2026. The [contract](PUBLISHING_CONTRACT.md) sets the scope. Public history can be copied. Keep private data out of every commit, including addresses, lodging details, reservation references, actual positions, finances, work and leave records, private source documents and credentials. Review narrative text and coordinates manually.

For accepted itinerary changes, read the current contract, snapshot and blob SHA first. Update only `docs/data/trip.json`, advance its revision, validate, and use the previous SHA to guard against concurrent edits. Preserve uncertainty. GitHub Pages must use GitHub Actions. Only a successful validation on `main` can release the `docs/` artifact. Check the run, the map, the overview and the live data revision after each publication.

See the [development rules](AGENTS.md), [deployment assignment](CODEX_ASSIGNMENT.md), [local qualification](QUALIFICATION.md) and [project instruction addendum](PROJECT_INSTRUCTIONS_ADDENDUM.md).
