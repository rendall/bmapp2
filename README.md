# BMApp · Black Rock City

An installable, offline guide to nine years of events, theme camps and art. First launch opens the newest available guide, currently 2025. Explore starts with **Start time**. Choose **Discover** for a mix of events, camps and art, or **Name** for alphabetical order. Tap the year to download another edition, switch guides or check offline readiness. The map, search and itinerary run on the device. All times use Black Rock City local time.

[Phone](docs/phone.png) · [Experience Filters](docs/filters.png) · [Camp details](docs/camp.png) · [Event and venue](docs/details.png) · [Saved itinerary](docs/saved.png) · [Desktop](docs/desktop.png) · [Verification](CHECKLIST.md)

![Black Rock City 2025 on desktop](docs/desktop.png)

## Run the production app

Use Node 24, npm, Python 3.9+ and curl. From a clean checkout, run these commands with network access.

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Open [the guide on localhost](http://127.0.0.1:4173/). Wait for **Offline ready**. Tap that status to check the year and see the airplane mode test. The 2025 download is about 2.85 MB uncompressed. The other guides download only when selected. Keep the same origin and browser profile between sessions.

Serve `dist/` at the root of an HTTPS origin or on loopback. Opening HTML as a file or using a plain HTTP LAN address will prevent offline setup. For development, `npm run dev` prepares the data and runs Vite with offline installation disabled. Use a separate port for the production preview so a previously installed service worker cannot mask development changes.

## Take a quick tour

Tap the BMApp logo to open [About BMApp](docs/about.png). You can copy the repository address while offline and open GitHub later. Close the dialog to resume browsing.

Search **All** or **Camps** by the hometown as listed. In 2019, try **Helsinki** for Steam of Life or **Ibiza** for Diver UP Camp. A country name matches only if the listing includes that text.

Try **Camps → Experience Filters → Kid-friendly**. Open Black Rock Cinemas to see the breakdown of its program. Switch to Events and Art with the same choices. See [the classification rules and counts for every year](docs/experience.md).

For the original BMApp example, clear the experience filters, tap the year and download 2017. Select Discover.

1. Search for **yoga**. Scroll the list to change the pins. Tap a numbered pin to choose between nearby results. On a phone, use the handle above search to expand the list, or the map’s upper-left button to expand the map.
2. Open **Yoga Chill Yes Please.** from its row or pin. Follow **Yes Please** to **8:00 & E**, open another event there and use Back twice. Save **Thursday, Aug 31** only. Going back again restores the query, list position and map view.
3. Reopen [the direct link](http://127.0.0.1:4173/#/explore/2017/5GNNQucEHnrYmUqXtFTv) offline. Under **Saved**, check for Thursday from 10:00 to 11:15 AM. The Tuesday occurrence should remain unselected.
4. Return to Explore, clear search and choose **All week → Wed 30**. Set the slider to **2:30 PM** for 453 events. Arrow buttons move in 15-minute steps. Drag or pinch the map. With keyboard focus on the map, use arrows to pan, plus and minus to zoom and Home to reset. Press `/` to focus search.

## How the guides are built

- `npm run catalog` runs automatically before Vite. It reads `../bmapp/data/bm-data-2017.json` or fetches the [pinned BMApp file](https://github.com/rendall/bmapp/blob/d45d4d1d609f8bba7cc1b81bc9d08f8e99e78401/data/bm-data-2017.json). Set `BMAPP_SOURCE` to an alternative copy of that file. Its SHA-256 must match. The importer removes the UTF-8 BOM and accepts both `arts` and `art`.
- The supplied [archive script](scripts/bmapp_history.py) verifies the files for 2015, 2016, 2018, 2019 and 2022–2025. The build reuses `../bmapp-history` or `BMAPP_HISTORY` and checks hashes, counts and years. Keep the raw cache outside the web root. No API key is needed. With local copies and installed dependencies, the build also works offline.
- `npm run history` separately fetches all 27 official files into `../bmapp-history` for comparison. The official 2017 edition has 3,615 events and 461 active on Wednesday at 2:30 PM. Mixing that edition with the original would change the reference results. For a smaller build, run `BMAPP_LEGACY_ONLY=1 npm run build` in a fresh checkout. The full browser suite needs multiple years.
- Generated files live in `public/data/` and `src/catalogs.generated.json`. Git ignores both. Each year carries its own street dimensions, venue references and schedules. The 2017 map uses the original BMApp street measurements. Other years use [iBurn’s archived layouts](https://github.com/iBurnApp/iBurn-Data/tree/e95f254d6813e5fd2413cbfa99e2f586aa433f85/data). The SVG is a schematic measured in feet from the Golden Spike. It uses clock and street intersections, supported plaza addresses and recorded art bearings and distances. Events inherit a linked venue’s point. Free text and ambiguous locations remain searchable with no guessed pin. There is no GPS tracking.
- Small rectangles in the street layer use each year's own iBurn restroom locations. To regenerate the checked-in geometry, check out the iBurn-Data revision linked above and run `python3 scripts/import_toilets.py /path/to/iBurn-Data`. The importer uses 2015 points, 2024 official outlines and the remaining years’ restroom polygons. Years without geometry have no markers. See the [iBurn-Data license](docs/iBurn-Data-LICENSE.txt).
- Times without offsets in 2023 and 2024 are interpreted in `America/Los_Angeles`. Matching includes the start and excludes the end. An earlier end on the same calendar date is treated as an overnight event only if that gives a duration of at most 12 hours. The detail view flags this inference. Invalid intervals are omitted with a note and the event stays searchable. The slider follows festival week and skips isolated out-of-season dates. Identical repeated records collapse by ID, including 88 duplicate event rows in 2025. Conflicting IDs fail the build.

## Offline storage and updates

Direct links open their requested year. A returning visitor opens their selected downloaded guide. At launch and reconnect, BMApp checks the small `/data/guides.json` index for new years. The [download prompt](docs/prompt.png) offers the newest year and keeps the existing guide available. Choosing **Keep using** leaves a compact reminder. If the check fails, the app still has its bundled index and previously saved editions.

**Offline ready** means the app and selected guide are saved. If the guide is saved but the app cannot confirm offline startup, the [setup warning](docs/warning.png) explains how to retry and keep browsing. Use **Get updated guide** in Offline guides to add camp classifications and restroom markers to an older download.

A versioned service worker carries the original HTML from the build. It checks the page’s SHA-256 digest and caches it for offline navigation, so comments added by the host cannot break installation. The browser verifies the other app files as it downloads them. An incomplete update leaves the prior version active. Close all windows to activate a successfully installed replacement. Hash links use the same cached page.

Before replacing a catalog, BMApp streams the download, checks the byte count and SHA-256, parses it and validates its structure. IndexedDB commits the new catalog and year preference together. A separate store keeps favorite snapshots by year, ID and occurrence start time. Removing a guide preserves its bookmarks for the next download. **Clearing site data or OS eviction can erase both.** There is no account, analytics, cloud sync or external map service.

## Physical phone check still needed

1. On Android Chrome and iOS Safari, install from a trusted HTTPS origin. Launch the home-screen app online, download 2017 and a second year, save Thursday and confirm **Offline ready** for each year inside the installed app.
2. Force-close, enable airplane mode with Wi-Fi off, reboot the phone and launch from the home screen. Check the saved time, open the event and its camp, search again, pan, pinch and switch years. Check the direct link in a browser profile that also downloaded 2017.
3. Test glare, one-handed use, the keyboard and safe areas. Repeat after extended offline use and under storage pressure. Reconnect and verify that a failed refresh can be retried without losing saved items.

## Sources

The [dataset archive](https://innovate.burningman.org/dataset/json-archive-2015-2023/) is subject to the [Burning Man API and dataset terms](https://innovate.burningman.org/terms-of-service-for-burning-man-apis-and-datasets/). The repository’s MIT license covers the application code. See [the evidence and commands](CHECKLIST.md) for what has been tested.

This app is not affiliated, endorsed, or verified by Burning Man Project.
