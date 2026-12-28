# BMApp · Black Rock City

An offline, interactive guide to Black Rock City's events, theme camps and art. Designed to be used on-playa with no internet access. Plan an itinerary in advance or find something fun now and nearby. 

[Phone](docs/phone.png) · [Experience Filters](docs/filters.png) · [Camp details](docs/camp.png) · [Event and venue](docs/details.png) · [Saved itinerary](docs/saved.png) · [Desktop](docs/desktop.png) · [Verification](CHECKLIST.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [License](#license)

![Black Rock City 2025 on desktop](docs/desktop.png)

## Take a quick tour

Tap the BMApp logo to open [About BMApp](docs/about.png). Check the running build, copy the repository address offline, or choose [Send feedback](docs/feedback.png) while online. Close the dialog to resume browsing.

In portrait, drag the gray handle above the list to give more space to the map or the items. Tap it to fill the screen with the list, then tap it again to restore your split. Opening an item and going back keeps the divider where you left it, even if you moved it while reading. With the handle focused, use the up and down arrow keys to resize.

Turn your phone sideways for [results beside the map](docs/landscape.jpg). Tap the magnifying glass to search in the header. Tap the checkmark to keep your search and bring back the other controls. The calendar, tent and shapes icons select Events, Camps and Art.

Tap **Hide controls** in the top-right corner for a [full-height list](docs/landscape-map.jpg). Scroll the results on the left to update the pins, or drag the map on the right to move the streets behind the list. To filter by time, tap **All week**, choose a day and close the calendar. The slider stays on the map while the header is hidden. Tap the date to switch days or reset to **All week**. Tap **Show controls** in the same top-right spot to restore the header.

With **Start time** selected, try Wednesday, August 27, 2025 at 2:30 PM. **Starting now** shows events that began between 2:15 and 2:30, newest first. Expand [Starting soon](docs/event-times.jpg) to see the next 30 minutes without moving the slider. Older events still in progress appear under **Already underway**. The map follows the visible rows.

**Also Thu & Fri** means you can catch another session. **Last chance** marks the final session of a recurring event. Tap the bookmark to save the time shown. In **All week**, events stay chronological and you can choose which sessions to save.

Open an artwork from any guide or a camp from 2025 while online to see its supplied image, if available. Try **Temple of the Deep** or **Halloween Camp** in 2025. Your saved items, descriptions, addresses and schedules still work offline.

Search **All** or **Camps** by the hometown as listed. In 2019, try **Helsinki** for Steam of Life or **Ibiza** for Diver UP Camp. A country name matches only if the listing includes that text.

Try **Camps → Experience Filters → Kid-friendly**. Open Black Rock Cinemas to see the breakdown of its program. Switch to Events and Art with the same choices. See [the classification rules and counts for every year](docs/experience.md).

For the original BMApp example, clear the experience filters, tap the year and download 2017. Select Discover.

1. Search for **yoga**. Scroll the list to change the pins. Tap a numbered pin to choose between nearby results. The map’s upper-left button expands the map.
2. Open **Yoga Chill Yes Please.** from its row or pin. Follow **Yes Please** to **8:00 & E**, open another event there and use Back twice. Save **Thursday, Aug 31** only. Going back again restores the query, list position and map view.
3. Reopen [the direct link](http://127.0.0.1:4173/#/explore/2017/5GNNQucEHnrYmUqXtFTv) offline. Under **Saved**, check for Thursday from 10:00 to 11:15 AM. The Tuesday occurrence should remain unselected.
4. Return to Explore, clear search and choose **All week → Wed 30**. Set the slider to **2:30 PM** for 453 events. Arrow buttons move in 15-minute steps. Drag or pinch the map. With keyboard focus on the map, use arrows to pan, plus and minus to zoom and Home to reset. Press `/` to focus search.

## Run the production app

Use Node 24, npm, Python 3.9+ and curl. From a clean checkout, run these commands with network access.

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Open [the guide on localhost](http://127.0.0.1:4173/). Wait for **Offline ready**. Tap that status to check the year and see the airplane mode test. The 2025 download is about 2.85 MB uncompressed. Older guides download only when selected. Keep the same origin and browser profile between sessions.

Serve `dist/` at the root of an HTTPS origin or on loopback. Opening HTML as a file or using a plain HTTP LAN address will prevent offline setup. For development, `npm run dev` prepares the data and runs Vite with offline installation disabled. Use a separate port for the production preview so a previously installed service worker cannot mask development changes.

## How the guides are built

- `npm run catalog` runs automatically before Vite. It reads `../bmapp/data/bm-data-2017.json` or fetches the [pinned BMApp file](https://github.com/rendall/bmapp/blob/d45d4d1d609f8bba7cc1b81bc9d08f8e99e78401/data/bm-data-2017.json). Set `BMAPP_SOURCE` to an alternative copy of that file. Its SHA-256 must match. The importer removes the UTF-8 BOM and accepts both `arts` and `art`.
- The supplied [archive script](scripts/bmapp_history.py) verifies the files for 2015, 2016, 2018, 2019 and 2022–2025. The build reuses `../bmapp-history` or `BMAPP_HISTORY` and checks hashes, counts and years. Keep the raw cache outside the web root. No API key is needed. With local copies and installed dependencies, the build also works offline.
- `npm run history` separately fetches all 27 official files into `../bmapp-history` for comparison. The official 2017 edition has 3,615 events and 461 active on Wednesday at 2:30 PM. Mixing that edition with the original would change the reference results. For a smaller build, run `BMAPP_LEGACY_ONLY=1 npm run build` in a fresh checkout. The full browser suite needs multiple years.
- Generated files live in `public/data/` and `src/catalogs.generated.json`. Git ignores both. Each year carries its own street dimensions, venue references and schedules. The 2017 map uses the original BMApp street measurements. Other years use [iBurn’s archived layouts](https://github.com/iBurnApp/iBurn-Data/tree/e95f254d6813e5fd2413cbfa99e2f586aa433f85/data). The SVG is a schematic measured in feet from the Golden Spike. It uses clock and street intersections, supported plaza addresses and recorded art bearings and distances. Events inherit a linked venue’s point. Free text and ambiguous locations remain searchable with no guessed pin. There is no GPS tracking.
- Small rectangles in the street layer use each year's own iBurn restroom locations. To regenerate the checked-in geometry, check out the iBurn-Data revision linked above and run `python3 scripts/import_toilets.py /path/to/iBurn-Data`. The importer uses 2015 points, 2024 official outlines and the remaining years’ restroom polygons. Years without geometry have no markers. See the [iBurn-Data license](docs/iBurn-Data-LICENSE.txt).
- Times without offsets in 2023 and 2024 are interpreted in `America/Los_Angeles`. Matching includes the start and excludes the end. An earlier end on the same calendar date is treated as an overnight event only if that gives a duration of at most 12 hours. The detail view flags this inference. Invalid intervals are omitted with a note and the event stays searchable. The slider follows festival week and skips isolated out-of-season dates. Identical repeated records collapse by ID, including 88 duplicate event rows in 2025. Conflicting IDs fail the build.

## Offline storage and updates

BMApp checks the small `/data/guides.json` index at launch, on reconnect and when you return to the app. A new year downloads and opens automatically once it’s verified and saved. You can keep using your current guide during the download. If the download fails, the previous guide stays available and BMApp retries when you reconnect.

You can switch back to a historical year at any time. BMApp remembers the highest year saved on this device. Revising that year, removing it or installing an app update won’t override your choice. On existing installations, BMApp uses the highest downloaded year for this comparison and ignores old deferrals. A shared link to an older entry opens that entry for the visit. The next normal launch can still pick up a newer year.

**Offline ready** means the app and selected guide are saved. If the guide is saved but the app cannot confirm offline startup, the [setup warning](docs/warning.png) explains how to retry and keep browsing. Use **Get updated guide** in Offline guides to add camp classifications and restroom markers to an older download.

A versioned service worker carries the original HTML from the build. It checks the page’s SHA-256 digest and caches it for offline navigation, so comments added by the host cannot break installation. The browser verifies the other app files as it downloads them. An incomplete update leaves the prior version active. When a new version is installed, choose [Update BMApp](docs/app-update.png) to restart the open tabs. Each tab finishes any download or save before reloading its current route. You can also check for app updates in **About BMApp**. On the first upgrade from a version without the update button, close all BMApp windows and tabs once and reopen the app.

Before replacing a catalog, BMApp streams the download, checks the byte count and SHA-256, parses it and validates its structure. IndexedDB commits the new catalog and year preference together. A separate store keeps favorite snapshots by year, ID and occurrence start time. Removing a guide preserves its bookmarks for the next download. **Clearing site data or OS eviction can erase both.** There is no account, analytics, cloud sync or external map service.

## Online photos

The build extracts the first usable thumbnail link for each artwork or camp into a separate `/data/photos/<year>.json` file. The app requests that index on the first relevant detail view and shares the links in memory for the open guide. Only the displayed entry requests an image. Search, map pins and event details never fetch photos.

Images load directly from the archive’s image hosts over HTTPS. Those hosts receive the visitor’s IP address. BMApp omits credentials and the referring page. Both the index and image requests use `no-store`. Neither is included in the offline app, downloaded guides or favorites. The image disappears if the device goes offline. Missing or unreachable images leave the text and controls intact.

## Sharing BMApp

The Open Graph tags in [index.html](index.html) offer a [wide map screenshot](public/share/bmapp.jpg) first and a [square version](public/share/bmapp-square.jpg) second. The Twitter Card uses the wide image. Chat apps choose which image to show and may crop it. All guides share these previews because the part of the link after `#` stays in the browser. Neither image is part of the offline install.

To refresh the screenshots, run `npm run build` and then `npm run share-card` with Chromium available. The script opens the local 2025 map, switches off result pins and keeps the BMApp wordmark in the frame. It hides the Center Camp label in both captures and the zoom controls in the square one. Commit both JPEGs. If the production domain changes, update the absolute URLs in `index.html` and [the preview test](tests/share.spec.ts).

## Feedback on Netlify

The static form in [public/feedback/index.html](public/feedback/index.html) is copied to `dist/feedback/index.html`. Both `/feedback` and `/feedback/` should reach it. The feedback page and submissions go straight to the network. The service worker excludes this directory from offline verification because Netlify rewrites the form during deployment.

1. Before deploying, enable [form detection](https://docs.netlify.com/manage/forms/setup/) in the Netlify project's **Forms** panel. Deploy the build and confirm that **feedback** appears in Forms.
2. In **Forms → Submission notifications**, [add an email notification](https://docs.netlify.com/manage/forms/notifications/) for verified submissions to **feedback**. Keep the recipient address in Netlify and confirm it if prompted.
3. On the deployed site, send a test message with the hidden `city` field empty. Verify the submission and email receipt. Repeat with `city` filled in using developer tools. Netlify should quietly discard that submission without sending email. Check that browser autofill leaves `city` blank. The local browser tests check the request and retry behavior using a test server. Only a configured Netlify deploy can verify delivery and spam filtering.

## Physical phone check still needed

1. On Android Chrome and iOS Safari, install from a trusted HTTPS origin. Launch the home-screen app online, download 2017 and a second year, save Thursday and confirm **Offline ready** for each year inside the installed app.
2. Force-close, enable airplane mode with Wi-Fi off, reboot the phone and launch from the home screen. Check the saved time, open the event and its camp, search again, pan, pinch and switch years. Check the direct link in a browser profile that also downloaded 2017.
3. Test glare, one-handed use, the keyboard and safe areas. Repeat after extended offline use and under storage pressure. Reconnect and verify that a failed refresh can be retried without losing saved items.
4. On Android, keep the installed app and a Chrome tab open while deploying a second build. Bring the app to the foreground, choose **Update BMApp** and confirm the new build ID in About in both windows. Reopen offline and check the same guide and favorites.

## Sources

See the [Burning Man dataset archive](https://innovate.burningman.org/dataset/json-archive-2015-2023/) for the historical guides and [the evidence and commands](CHECKLIST.md) for what has been tested.

## License

BMApp is distributed under the [MIT License](LICENSE).

This application uses event data provided by Burning Man Project. In keeping with the principles of Gifting and Decommodification, Burning Man's [Terms of Service for APIs and Datasets](https://innovate.burningman.org/terms-of-service-for-burning-man-apis-and-datasets/) require that applications using this data be made available free of charge and prohibit its commercial exploitation.

The MIT License applies to the software. It does not extend to the Burning Man datasets.

This app is not affiliated, endorsed, or verified by Burning Man Project.
