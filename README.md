# Powder Pursuit · Winter 2026–27

[Map and calendar](https://spaldo72.github.io/powder-pursuit/) · [Overview](https://spaldo72.github.io/powder-pursuit/overview.html) · [Public snapshot](docs/data/trip.json) · [Deployment history](https://github.com/spaldo72/powder-pursuit/actions/workflows/pages.yml)

The public v0.2 package presents the planned expedition. Revision 2 contains 34 itinerary dates, six approximate town centers and a starter overview from the trip brief, revision 1.0. It has no timed road or stationary segments. The position marker needs a selected or fixed interval with sourced coordinates and times. The site never reads GPS or confirms bookings.

## Local preview and validation

Run these commands from the repository root with Node 22 or compatible and Python 3.

```sh
node tests/model.test.mjs
node tests/publication.test.mjs
node --check docs/assets/app.mjs
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [the preview](http://127.0.0.1:8000/). The interactive basemap requires Leaflet and [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/). Keep visible attribution, normal referrer and cache behavior, and on-demand loading. Use local substitutes for repeated browser tests. No analytics, keys, tile archiving or prefetching.

## Publishing

The owner authorized public access on December 17, 2026. The [contract](PUBLISHING_CONTRACT.md) sets the scope. Public history can be copied. Keep private data out of every commit, including addresses, lodging details, reservation references, actual positions, finances, work and leave records, private source documents and credentials. Review narrative text and coordinates manually.

For accepted itinerary changes, read the current contract, snapshot and blob SHA first. Update only `docs/data/trip.json`, advance its revision, validate, and use the previous SHA to guard against concurrent edits. Preserve uncertainty. GitHub Pages must use GitHub Actions. Only a successful validation on `main` can release the `docs/` artifact. Check the run, both pages, the map and the live data revision after each publication.

See the [development rules](AGENTS.md), [deployment assignment](CODEX_ASSIGNMENT.md), [local qualification](QUALIFICATION.md) and [project instruction addendum](PROJECT_INSTRUCTIONS_ADDENDUM.md).
