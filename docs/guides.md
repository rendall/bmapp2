# Building the guides and maps

[Run BMApp locally](../README.md#running-locally) for a normal build. The commands below run from the repository root.

## Source files

`npm run catalog` runs automatically during `npm run build` and `npm run dev`. It reads `../bmapp/data/bm-data-2017.json` or fetches the [pinned BMApp file](https://github.com/rendall/bmapp/blob/d45d4d1d609f8bba7cc1b81bc9d08f8e99e78401/data/bm-data-2017.json). Set `BMAPP_SOURCE` to an alternative copy of that file. Its SHA-256 must match. The importer removes the UTF-8 BOM and accepts both `arts` and `art`.

The [download script](../scripts/bmapp_history.py) verifies the files for 2015, 2016, 2018, 2019 and 2022–2026. The build reuses `../bmapp-history` or `BMAPP_HISTORY` and checks hashes, counts and years. Keep the raw cache outside the web root. No API key is needed. With local copies and installed dependencies, the build also works offline.

## 2026 iBurn snapshot

The [Burning Man JSON archive](https://innovate.burningman.org/dataset/json-archive-2015-2023/) goes through 2025. The 2026 guide uses [iBurn’s APIData bundle at e95f254](https://github.com/iBurnApp/iBurn-Data/tree/e95f254d6813e5fd2413cbfa99e2f586aa433f85/data/2026/APIData/APIData.bundle). The [Burning Man data terms](https://innovate.burningman.org/terms-of-service-for-burning-man-apis-and-datasets/) apply. If the archive adds 2026, compare IDs, schedules, placements, photos and saved itinerary compatibility before changing the pinned source.

Run `npm run history -- --years 2026` to fetch just this snapshot. Add `--verify-only` to check a populated cache without network access. The script checks each file’s SHA-256 against [issue #64](https://github.com/rendall/bmapp2/issues/64) before saving the original bytes. It stores `camp.json` and `event.json` as `camps.json` and `events.json`.

| Source | Listings | Mapped | Online photo links |
| --- | ---: | ---: | ---: |
| art.json | 332 | 315 | 325 |
| camp.json | 1,184 | 1,179 | 756 |
| event.json | 3,412 | 3,258 | 0 |
| Total | 4,928 | 4,752 | 1,081 |

All listings remain searchable. Of 6,565 sessions, two end on the day before they start. BMApp omits those intervals and flags **Puppet Choir** and **Heart of the Sea Beckons**. The other 6,563 sessions run from August 30 through September 6, with explicit Pacific offsets. Of the 3,412 events, 3,173 link to camps and 85 to artworks. The remaining 150 free-text locations and four references to missing venues have no pin.

Guide 2026 v1.3 includes [47 reviewed illustrations](https://github.com/rendall/bmapp2/issues/123#issuecomment-8291948059) for 105 sessions. The build looks up the listing UID in `scripts/illustrations2026.ts` only for this year. A reviewed illustration takes precedence over the title and activity rules on all surfaces. It has no effect on categories, audience or search. Follow [the preparation checklist](https://github.com/rendall/bmapp2/issues/126) when reviewing new or changed listings.

The [city layout](https://github.com/iBurnApp/iBurn-Data/blob/e95f254d6813e5fd2413cbfa99e2f586aa433f85/data/2026/layouts/layout.json) adds B plazas at 2:00 and 10:00. Paths at 2:15 and 9:45 end at I. The [published street names](https://history.burningman.org/brc-history/event-archives/2026-event-archive/2026-black-rock-city-plan/) confirm Ceiba for C Street. The build projects camp coordinates and 43 restroom outlines onto the same grid, centered at 40.783242, −119.207871 with noon 45° east of north. Art uses clock and distance. A mobile artwork with zero distance stays unpinned.

The separate photo index contains only HTTPS links to `burningman.widen.net`. One camp’s placeholder value, `processing`, is skipped. Events can display a linked venue photo when [online photographs](offline.md) are enabled.

## Comparing the 2017 editions

`npm run history` fetches all 27 official files and the three iBurn files into `../bmapp-history` for comparison. The official 2017 edition has 3,615 events and 461 active on Wednesday at 2:30 PM. Mixing that edition with the original would change the reference results. The [2017 checks](../CHECKLIST.md#2017-itinerary-and-time-filter) use the original snapshot, which has 3,374 events and 453 active at that time.

For a smaller build, run `BMAPP_LEGACY_ONLY=1 npm run build` in a fresh checkout. The full browser suite needs multiple years.

## Generated files

Generated files live in `public/data/` and `src/catalogs.generated.json`. Git ignores both. Each year carries its own street dimensions, venue references and schedules. The [build script](../scripts/prepare.ts) also writes `public/data/guides.json` so an installed app can [discover new guides](offline.md#offline-storage-and-updates).

## Hometown search

Each camp keeps its original hometown text. Starting with guide v1.1, the build also stores a short array of place IDs for recognizable hometowns. Events use their existing camp link. The offline search worker follows each ID up the shared [place tree](../src/lib/place-tree.ts) and counts each listing once, even when two cities lead to the same region. Start time still shows each scheduled occurrence. Older downloads retain ordinary text search.

The tree defines search connections. For example, Ibiza leads to the Balearic Islands, Spain, Southern Europe and Europe. Helsinki leads to Finland, the Nordic region and Europe. A listing that says only “Europe” stays at that level. “America” is an alias for the United States. “North America” and “South America” are independent queries. Names and descriptions still match literal text. Only the hometown field contributes inherited geography.

### Updating the lookup

1. Run `npm run catalog`. The build reports any unrecognized hometowns. Review the original text in the source guide. Leave the published wording intact.
2. Use [the place tree](../src/lib/place-tree.ts) for unambiguous single places and aliases. Each row gives the permanent ID, its one parent (0 for a continent) and names separated by `|`. Append IDs without renumbering existing ones. A place can have one browsing path even when several would be reasonable.
3. For prose or exceptions, add a normalized key to [hometowns.json](../scripts/hometowns.json). Use [placeKey](../src/lib/geography.ts) to get the key. List the most specific supported name for each connection. An empty array records that the answer was reviewed and no reliable connection was found. Reviewed phrases take precedence over aliases and simple lists of known places. The full review file stays out of the app.
4. Run `npm test` to check aliases, IDs and parent paths. Rebuild and [increment the version](data-versioning.md) for each published guide whose bytes change. No external geocoding service or AI model is needed for builds or searches.

## Map geometry

The 2017 map uses the original BMApp street measurements. Other years use [iBurn’s archived layouts](https://github.com/iBurnApp/iBurn-Data/tree/e95f254d6813e5fd2413cbfa99e2f586aa433f85/data). The SVG is a schematic measured in feet from the Golden Spike. It uses clock and street intersections, supported plaza addresses and recorded art bearings and distances. Events inherit a linked venue’s point. Free text and ambiguous locations remain searchable with no guessed pin. There is no GPS tracking.

Small rectangles in the street layer use each year's own iBurn restroom locations. To regenerate the checked-in geometry, check out the iBurn-Data revision linked above and run `python3 scripts/import_toilets.py /path/to/iBurn-Data`. The importer uses 2015 points, 2024 official outlines and the remaining years’ restroom polygons. Years without geometry have no markers. See the [iBurn-Data license](iBurn-Data-LICENSE.txt).

## Event times and duplicates

Times without offsets in 2023 and 2024 are interpreted in `America/Los_Angeles`. Matching includes the start and excludes the end. An earlier end on the same calendar date is treated as an overnight event only if that gives a duration of at most 12 hours. The detail view flags this inference. Invalid intervals are omitted with a note and the event stays searchable. The slider follows festival week and skips isolated out-of-season dates.

Identical repeated records collapse by ID, including 88 duplicate event rows in 2025. Conflicting IDs fail the build.

See [experience filters](experience.md) for the rules that connect event categories to camps.
