# BMApp rebuild evidence

The work starts at `rendall/bmapp2` master `49e200b` on `codex/offline-playa-guide`. The read-only reference is `rendall/bmapp` at `d45d4d1`. The rebuild required **0 requests for owner input**. It uses the supplied archive helper.

- [x] Generated nine guides. Verified all 27 official source files separately, including the alternate 2017 data. Two production builds, one using the local reference and one fetching the pinned legacy file, produced identical `dist/` trees.
- [x] Imported 1,299 camps, 306 artworks, 3,374 events and 6,494 occurrences in 2017. Four events lack times. Of 4,979 entries, 4,576 have map points and 403 remain list-only.
- [x] The [independent scan](scripts/verify.ts) compares all imported IDs and the sorted active IDs against the raw input. All 453 active events agreed at 2:30 PM on Wednesday, August 30, in both test zones. Yoga Chill Yes Please. runs Tuesday and Thursday from 10:00 to 11:15 AM, absent Wednesday. Its venue is Yes Please at 8:00 & E.
- [x] Chromium found no installability errors. A [browser test](tests/guide.spec.ts) saved Thursday, closed the whole persistent browser, stopped the no-store HTTP server, confirmed it was unreachable and relaunched offline in Helsinki time. The service worker served the direct link and root page. Saved times, worker search, linked details, scroll position, zoom and pins were exercised.
- [x] With a hosting comment injected into the online page, the offline response matched the original build byte for byte. A corrupted icon blocked installation. Retrying after the icon was restored kept the saved camp and required no second catalog download.
- [x] Tested offline switching between 2017 and 2025, removing and restoring a guide, independent occurrence saves, touch gestures, filters, the time slider, unmapped entries and linked art. Recovery tests cover HTTP 404, corrupt bytes, interruption, cancellation, a simulated storage quota error and an incomplete service worker update.
- [x] Inspected the production [phone](docs/phone.png), [event](docs/details.png), [itinerary](docs/saved.png) and [desktop](docs/desktop.png) views, plus compact, landscape and tablet layouts. Adjusted labels and controls and repeated the phone test three times.
- [x] The [portrait tests](tests/portrait.spec.ts) measure the list during a touch drag, then check the selected split after opening linked details, resizing while reading and going back offline. They also cover full-list browsing, scroll position, drag cancellation, mouse and arrow keys, rotation and the map shortcut.
- [x] Checked the [landscape layout](docs/landscape.jpg) from 500 × 312 through 932 × 430 in Chromium. The [landscape tests](tests/landscape.spec.ts) check that the controls fit in one row, search keeps its query across rotation, and the same tap hides and restores the header. They also cover the [offline time slider and map behind the results](docs/landscape-map.jpg), offline recovery, expanded panes, sorting, detail navigation and scroll position.
- [x] Counted 2,864 artwork thumbnail links across the nine guides and 922 camp links in 2025. Checked that every guide and `guides.json` retained its original SHA-256 digest. The [photo tests](tests/photos.spec.ts) use simulated image responses for 2015 and 2025, including an offline reload with a favorite, reconnection, broken links and a failed photo index.
- [ ] Check live thumbnail availability on a deployed build, including the older gallery links upgraded to HTTPS.
- [x] With JavaScript disabled, the [link preview test](tests/share.spec.ts) read the Open Graph and Twitter Card tags and loaded the 1200 × 630 and 630 × 630 map screenshots from the production build. Verified that the offline installer skips both images.
- [ ] After deployment, paste the production URL into a chat draft and check the preview once the messaging app refreshes its cache.
- [x] Tested newest-year first launch, Start time ordering, explicit Discover and Name sorting, offline Experience Filters, mixed camp evidence, artwork and map markers. Reviewed the [nine-year camp counts](docs/experience.md).
- [x] The [offline event tests](tests/event-time.spec.ts) check Wednesday, August 27, 2025 at 2:30 PM Playa time. Without filters, 16 events are starting now, 106 start soon and 475 are already underway. The tests cover keyboard expansion, map pins, rotation, the hidden-header slider, saving the displayed session and all 106 upcoming events moving into Starting now at 3 PM. The [landscape screenshot](docs/event-times.jpg) uses **Exclude mature**.
- [x] Simulated a 2027 guide while browsing 2017 with 2025 already saved. Reopened offline before and after the automatic download. Verified recovery from corruption and full storage, one successful download shared by two tabs, a return to 2017 with favorites, deliberate removal, a same-year revision and automatic switching when 2028 appeared. Tested migration from a deferred offer and a direct link.
- [x] Served a second build with a different HTML page, module URL, integrity manifest and cache in a persistent Chromium profile. Verified the [update action](docs/app-update.png) before and after refresh, one reload per tab, completion of an in-progress download, the new build ID in About, the saved route, a favorite and offline relaunch with the server stopped. Retried a failed app update without losing offline access.
- [x] Tested the [feedback form](docs/feedback.png) with a local HTTP endpoint before and after service worker installation. Checked keyboard navigation, required message, URL encoding, both empty and filled `city` values, retries after connection and server failures, and return to the original search. Chromium autofill with a synthetic email and city left the hidden field empty on desktop and emulated mobile.
- [ ] Complete the [Netlify setup and delivery checks](README.md#feedback-on-netlify) on a configured deploy.
- [x] Tested 2019 Helsinki and Ibiza searches in All and Camps online and after offline reload. Opened About from Explore and Saved on emulated phone and desktop offline. Copied the repository URL and verified the search, scroll position, map zoom and selected year stayed intact.
- [ ] Show the [setup failure](docs/warning.png) to a first-time user on a phone. Without coaching, check whether they can identify the saved year, the risk of closing the app and the next step.
- [ ] Physical iOS and Android installation, offline reboot, glare, real touch ergonomics and long-term storage retention still need the [phone test](README.md#physical-phone-check-still-needed).

## Search differences

The original Fuse settings used location 0, distance 1,999 and threshold 0.15. An exact match starting at offset 300 or later exceeded the threshold. Searching for **yoga** now returns 207 results, comprising 164 events and 43 camps. A raw case-insensitive substring scan agreed on every ID. The 21 results above the original 186 only contained late matches. The worker ranks full names and prefixes first, searches accent-folded text throughout each field and adds Fuse typo matches only for names and artists on queries of 5–64 characters.

## Commands run locally

Node 24.22.3, npm 11.19.1, Python 3.12.14 and Chromium 156.0.8078.79 on Linux. Start in the repository root. Tests use `CHROMIUM_PATH`, then `/usr/bin/chromium`, then Playwright’s browser. For the latter, run `npx playwright install --with-deps chromium` after installing dependencies. [CI](.github/workflows/ci.yml) runs the core checks on GitHub.

| Command | Observed outcome |
| --- | --- |
| `npm ci` | Clean install succeeded |
| `npm run check` | 0 errors, 0 warnings |
| `TZ=Europe/Helsinki npm test` | 20 passed |
| `TZ=America/Los_Angeles npm test` | 20 passed |
| `npm run build` | 9 catalogs and a 12-file offline shell |
| `TZ=Europe/Helsinki npm run verify` | All counts, IDs, schedule and venue assertions passed |
| `TZ=America/Los_Angeles npm run verify` | Same results |
| `npm run test:e2e` | 30 passed on the production build |
| `python3 scripts/bmapp_history.py --dest ../bmapp-history --verify-only` | 27 verified in the separately populated archive cache |
