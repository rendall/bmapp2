# Building the guides and maps

[Run BMApp locally](../README.md#running-locally) for a normal build. The commands below run from the repository root.

## Source files

`npm run catalog` runs automatically during `npm run build` and `npm run dev`. It reads `../bmapp/data/bm-data-2017.json` or fetches the [pinned BMApp file](https://github.com/rendall/bmapp/blob/d45d4d1d609f8bba7cc1b81bc9d08f8e99e78401/data/bm-data-2017.json). Set `BMAPP_SOURCE` to an alternative copy of that file. Its SHA-256 must match. The importer removes the UTF-8 BOM and accepts both `arts` and `art`.

The supplied [archive script](../scripts/bmapp_history.py) verifies the files for 2015, 2016, 2018, 2019 and 2022–2025. The build reuses `../bmapp-history` or `BMAPP_HISTORY` and checks hashes, counts and years. Keep the raw cache outside the web root. No API key is needed. With local copies and installed dependencies, the build also works offline.

## Comparing the 2017 editions

`npm run history` separately fetches all 27 official files into `../bmapp-history` for comparison. The official 2017 edition has 3,615 events and 461 active on Wednesday at 2:30 PM. Mixing that edition with the original would change the reference results. The [2017 checks](../CHECKLIST.md#2017-itinerary-and-time-filter) use the original snapshot, which has 3,374 events and 453 active at that time.

For a smaller build, run `BMAPP_LEGACY_ONLY=1 npm run build` in a fresh checkout. The full browser suite needs multiple years.

## Generated files

Generated files live in `public/data/` and `src/catalogs.generated.json`. Git ignores both. Each year carries its own street dimensions, venue references and schedules. The [build script](../scripts/prepare.ts) also writes `public/data/guides.json` so an installed app can [discover new guides](offline.md#offline-storage-and-updates).

## Map geometry

The 2017 map uses the original BMApp street measurements. Other years use [iBurn’s archived layouts](https://github.com/iBurnApp/iBurn-Data/tree/e95f254d6813e5fd2413cbfa99e2f586aa433f85/data). The SVG is a schematic measured in feet from the Golden Spike. It uses clock and street intersections, supported plaza addresses and recorded art bearings and distances. Events inherit a linked venue’s point. Free text and ambiguous locations remain searchable with no guessed pin. There is no GPS tracking.

Small rectangles in the street layer use each year's own iBurn restroom locations. To regenerate the checked-in geometry, check out the iBurn-Data revision linked above and run `python3 scripts/import_toilets.py /path/to/iBurn-Data`. The importer uses 2015 points, 2024 official outlines and the remaining years’ restroom polygons. Years without geometry have no markers. See the [iBurn-Data license](iBurn-Data-LICENSE.txt).

## Event times and duplicates

Times without offsets in 2023 and 2024 are interpreted in `America/Los_Angeles`. Matching includes the start and excludes the end. An earlier end on the same calendar date is treated as an overnight event only if that gives a duration of at most 12 hours. The detail view flags this inference. Invalid intervals are omitted with a note and the event stays searchable. The slider follows festival week and skips isolated out-of-season dates.

Identical repeated records collapse by ID, including 88 duplicate event rows in 2025. Conflicting IDs fail the build.

See [experience filters](experience.md) for the rules that connect event categories to camps.
