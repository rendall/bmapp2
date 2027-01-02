# BMApp rebuild evidence

The work starts at `rendall/bmapp2` master `49e200b` on `codex/offline-playa-guide`. The read-only reference is `rendall/bmapp` at `d45d4d1`. The rebuild required **0 requests for owner input**. It uses the supplied archive helper.

- [x] Built ten guides from a clean checkout and reused the verified source cache. Verified the 27 official archive files, including the alternate 2017 data, plus the three [2026 iBurn files](docs/guides.md#2026-iburn-snapshot). The previous nine guide hashes match the deployed versions. A modified copy of the 2026 event file failed verification.
- [x] Verified the IDs, 6,563 valid sessions and 3,258 linked venues in 2026. A separate raw scan and the app both found 355 active events at 2:30 PM Playa time on Wednesday, September 2. Checked 4,752 mapped entries, 43 restroom markers, both new B plazas and the Temple of the Moon.
- [x] Started with Disorient saved in 2025, reopened BMApp normally and saw 2026 download automatically. Stopped the server, reloaded offline, searched by time, opened the map pin and saved only Friday’s session of Blend Your Own Pedal-Powered Drinks. Both years retained their own saved items. A separate local upgrade from `c651c61` downloaded the new guide before the app update and opened Temple of the Moon offline afterward.
- [x] Imported 1,299 camps, 306 artworks, 3,374 events and 6,494 occurrences in 2017. Four events lack times. Of 4,979 entries, 4,576 have map points and 403 remain list-only.
- [x] The [independent scan](scripts/verify.ts) compares all imported IDs and the sorted active IDs against the raw input. All 453 active events agreed at 2:30 PM on Wednesday, August 30, in both test zones. Yoga Chill Yes Please. runs Tuesday and Thursday from 10:00 to 11:15 AM, absent Wednesday. Its venue is Yes Please at 8:00 & E.
- [x] Chromium found no installability errors. A [browser test](tests/guide.spec.ts) saved Thursday, closed the whole persistent browser, stopped the no-store HTTP server, confirmed it was unreachable and relaunched offline in Helsinki time. The service worker served the direct link and root page. Saved times, worker search, linked details, scroll position, zoom and pins were exercised.
- [x] With a hosting comment injected into the online page, the offline response matched the original build byte for byte. A corrupted icon blocked installation. Retrying after the icon was restored kept the saved camp and required no second catalog download.
- [x] Tested offline switching between 2017 and 2026, removing and restoring a guide, independent occurrence saves, touch gestures, filters, the time slider, unmapped entries and linked art. Recovery tests cover HTTP 404, corrupt bytes, interruption, cancellation, a simulated storage quota error and an incomplete service worker update.
- [x] Inspected the production [phone](docs/phone.png), [event](docs/details.png), [itinerary](docs/saved.png) and [desktop](docs/desktop.png) views, plus compact, landscape and tablet layouts. Adjusted labels and controls and repeated the phone test three times.
- [x] The [portrait tests](tests/portrait.spec.ts) measure the list during a touch drag, then check the selected split after opening linked details, resizing while reading and going back offline. They also cover full-list browsing, scroll position, drag cancellation, mouse and arrow keys, rotation and the map shortcut.
- [x] Checked the [landscape layout](docs/landscape.jpg) from 500 × 312 through 932 × 430 in Chromium. The [landscape tests](tests/landscape.spec.ts) check that the controls fit in one row, search keeps its query across rotation, and the same tap hides and restores the header. They also cover the [offline time slider and map behind the results](docs/landscape-map.jpg), offline recovery, expanded panes, sorting, detail navigation and scroll position.
- [x] Counted 3,189 artwork thumbnail links across ten guides and 922 camp links in 2025 plus 756 in 2026. Checked all 1,081 links in the 2026 index against the expected HTTPS host. The [photo tests](tests/photos.spec.ts) use simulated image responses for 2015, 2017, 2025 and 2026, including an offline reload with a favorite, reconnection, broken links and a failed photo index.
- [x] Verified that event details reuse a linked venue photo across expansion, collapse and rotation. Tested the venue button, offline fallback, missing photos, a free-text address and a 2017 event at The Pier.
- [x] Verified zero photo index or external image requests after opting out. Tested an offline change followed by reconnection, a second tab revoking access during a lookup or image load, and unavailable preference storage. A local upgrade from `624034a` with Halloween Camp open preserved the bookmark and started with photos off.
- [ ] Check live thumbnail availability on a deployed build, including the older gallery links upgraded to HTTPS.
- [x] With JavaScript disabled, the [link preview test](tests/share.spec.ts) read the Open Graph and Twitter Card tags and loaded the 1200 × 630 and 630 × 630 map screenshots from the production build. Verified that the offline installer skips both images.
- [x] Checked the share function locally against all 59,734 listings. Each listing had exactly one Open Graph image matching its Twitter Card. The previews used 3,189 artwork photos, 1,678 camp photos and 54,867 maps. The [sharing tests](tests/listing-share.spec.ts) cover Disorient and other previews without JavaScript, the native share sheet, [link copying](docs/share-entry.png), cancellation, manual selection and opening a shared listing offline with photos off.
- [ ] After deployment, paste the homepage, Halloween Camp, Temple of the Deep and an event into a chat draft. Check which images the messaging app shows and open each link.
- [x] Tested newest-year first launch, Start time ordering, explicit Discover and Name sorting, offline Experience Filters, mixed camp evidence, artwork and map markers. Reviewed the [camp counts for all ten years](docs/experience.md).
- [x] The [offline event tests](tests/event-time.spec.ts) cover the week-long slider, crossing midnight in one touch, the order in both scroll directions, map pins, rotation, and saving Thursday’s session from a Wednesday search. They simulate a phone set to Helsinki time while following the live Playa clock and while browsing a historical year.
- [x] Simulated a 2027 guide while browsing 2017 with 2026 already saved. Reopened offline before and after the automatic download. Verified recovery from corruption and full storage, one successful download shared by two tabs, a return to 2017 with favorites, deliberate removal, a same-year revision and automatic switching when 2028 appeared. Tested migration from a deferred offer and a direct link.
- [x] Served a second build with a different HTML page, module URL, integrity manifest and cache in a persistent Chromium profile. Verified the [update action](docs/app-update.png) before and after refresh, one reload per tab, completion of an in-progress download, the new build ID in About, the saved route, a favorite and offline relaunch with the server stopped. Retried a failed app update without losing offline access.
- [x] Tested the [feedback form](docs/feedback.png) with a local HTTP endpoint before and after service worker installation. Checked keyboard navigation, required message, URL encoding, both empty and filled `city` values, retries after connection and server failures, and return to the original search. Chromium autofill with a synthetic email and city left the hidden field empty on desktop and emulated mobile.
- [ ] Complete the [Netlify setup and delivery checks](docs/deployment.md#feedback-on-netlify) on a configured deploy.
- [x] Tested 2019 Helsinki and Ibiza searches in All and Camps online and after offline reload. Opened About from Explore and Saved on emulated phone and desktop offline. Copied the repository URL and verified the search, scroll position, map zoom and selected year stayed intact.
- [ ] Show the [setup failure](docs/warning.png) to a first-time user on a phone. Without coaching, check whether they can identify the saved year, the risk of closing the app and the next step.
- [ ] Physical iOS and Android installation, offline reboot, glare, real touch ergonomics and long-term storage retention still need the [phone test](#physical-phone-checks).

## Search differences

The original Fuse settings used location 0, distance 1,999 and threshold 0.15. An exact match starting at offset 300 or later exceeded the threshold. Searching for **yoga** now returns 207 results, comprising 164 events and 43 camps. A raw case-insensitive substring scan agreed on every ID. The 21 results above the original 186 only contained late matches. The worker ranks full names and prefixes first, searches accent-folded text throughout each field and adds Fuse typo matches only for names and artists on queries of 5–64 characters.

## Commands run locally

Node 24.22.3, npm 11.19.1, Python 3.12.14 and Chromium 156.0.8078.79 on Linux. Start in the repository root. Tests use `CHROMIUM_PATH`, then `/usr/bin/chromium`, then Playwright’s browser. For the latter, run `npx playwright install --with-deps chromium` after installing dependencies. [CI](.github/workflows/ci.yml) runs the core checks on GitHub.

| Command | Observed outcome |
| --- | --- |
| `npm ci` | Clean install succeeded |
| `npm run check` | 0 errors, 0 warnings |
| `TZ=Europe/Helsinki npm test` | 21 passed |
| `TZ=America/Los_Angeles npm test` | 21 passed |
| `npm run build` | 10 catalogs and a 12-file offline shell |
| `TZ=Europe/Helsinki npm run verify` | All counts, IDs, schedule and venue assertions passed |
| `TZ=America/Los_Angeles npm run verify` | Same results |
| `npm run test:e2e` | 38 passed on the production build |
| `python3 scripts/bmapp_history.py --dest ../bmapp-history --verify-only` | 30 verified in the separately populated source cache |

## Manual checks

Use the [local production preview](README.md#running-locally) or a deployed build. Keep the same browser profile and origin for the offline checks. The development server disables offline installation.

### Layout and controls

- Tap the logo to open **Settings**, then choose **About BMApp**. Check the running build and copy the repository address offline. Reconnect to open [Send feedback](docs/feedback.png). Close About and confirm the search, scroll position and map are unchanged.
- In [portrait](docs/phone.png), drag the gray handle above the list. Tap it to fill the screen with the list, then tap it again to restore the split. Open an item, resize the split and go back. The new split should persist. With the handle focused, use the up and down arrow keys to resize.
- In portrait, search for **Yoga**, open the clock and pick a time. Tap the checkmark. Open **Filters** and switch to Camps, then back to Events. Check that the time resumes and the search remains. Remove each pill separately. The row should disappear after the last one.
- Turn the phone sideways for [results beside the map](docs/landscape.jpg). Open search with the magnifying glass and enter a query. Tap the checkmark. The query should remain active when the controls return. Try the calendar, tent and shapes icons for Events, Camps and Art.
- Tap **Hide controls** for a [full-height list](docs/landscape-map.jpg). Scroll the results on the left to highlight their pins. Drag the map on the right to move the streets behind the list. Tap **All week**. Check that the open slider spans both panes. Drag to a time and close the picker. The compact slider should stay visible. Tap the date to reopen the full slider or reset to **All week**. Tap **Show controls** to restore the header.
- Mark a spot offline. In **Settings**, switch between **Freedom units** and **Sensible units**. Check the distances in Explore, details and Saved. Move your spot, check the rows stay in order and remove the dot to hide all distances.
- On a keyboard, press `/` to focus search. With the map focused, use arrows to pan, plus and minus to zoom and Home to reset.

### Photos and search

- In Offline guides, download photographs, pause, reopen and resume. Check the saved count and size. Restart offline and check a camp, an artwork and an event venue. Delete only the photos and verify online viewing no longer saves them until Download is selected again.
- In 2025, open **Temple of the Deep** and [**Halloween Camp**](docs/camp.png) online. On a new install, check that photos start on and load when available. Check that the full collection downloads only when requested from **Welcome Home** or **Offline guides**. Artwork can have photos in any guide. The 2025 and 2026 guides also have camp photos. Go offline, turn photos off and reconnect. Verify that photos stay hidden and saved items, descriptions, addresses and schedules still work.
- In 2025, choose [**Camps → Experience Filters → Kid-friendly**](docs/filters.png). In portrait, open **Filters** first, then choose **Camps** and **Kid-friendly**. Open Black Rock Cinemas and check the program breakdown. Switch to Events and Art with the same filters. Compare the results with the [classification rules and counts](docs/experience.md).
- Clear filters, select 2019 and search **All** and **Camps** for **Helsinki** (Steam of Life) and **Ibiza** (Diver UP Camp). Hometown searches match the listed text. A country name matches only if the listing includes it.

### 2026 guide

1. On a new installation, verify **2026**, **4,928 results** and **Offline ready**. Open **The Temple** to see Temple of the Moon. Search for **Camp of the Rising Buns** and zoom in to see the new 10:00 B Plaza and the 9:45 path ending at I.
2. Go offline and reload. Select Friday, September 4 at 1 PM. Search for **pedal-powered drinks** and open the event pin. Confirm Norms Garage at F & 5:15. Save only Friday and check **Saved** after reopening.
3. Switch to a downloaded older guide and back. Check that Friday’s session appears only in 2026 and the earlier itinerary stays intact.

### Exploring the schedule

- With an event search open, select **Happening now** in Filters. Verify only ongoing events remain. Move the slider and compare the preview count, list and map. Remove the pill to restore the previous past-events setting.
- Change **Map layers** to **Results visible in list**. Scroll, expand the map, then switch back to **All matching results**. The result count should stay the same.
- Open a result and swipe forward and back. Check the footer position, the highlighted row after closing, and that browser Back takes one step to the list. Repeat with two saved dates of the same event. From a camp, swipe through its events and check that **Back** returns to the matching row in that camp.

Search the 2026 Events guide for **coffee** with **Exclude mature** and **Relevance** selected. At opening Sunday midnight, check that upcoming pins appear even while typing. Simulate Wednesday at 10 AM and check **Show past events**. Expect 92 listings. Pinch slowly near 4:15 and reverse mid-gesture. Check that the pins separate from a shared center and retrace their paths. The layers of each stack should spread slightly as you zoom in. With reduced motion enabled, check that the pins separate without animation. Compare solid, translucent and gray dashed pins. Search separately for **Coffee on the Coals of the Man** (single), **Fierce & Frothy Coffee Bar** (double) and **Wake up with Cold Brew Coffee** (triple). Return to the coffee search. Turn off **Show past events** and check for 77 listings and no gray pins. Move Now to 2 PM and check that **Coffee** at E & 4:15 shows Thursday's session.

Open 2026 with **Start time** selected. Drag the slider to Wednesday, September 2 at 2:15 PM. Slide up from the track to fine-tune the time in 15-minute increments. Check that **Cameltopia Hump Day Party** is first. Scroll up one row into **Underway** for **AA Meeting (Alcoholics Anonymous)**. Scroll down again through Cameltopia to **Watts and Harps** at 2:30 PM. The map follows the visible rows.

Move the slider to 2:45 PM. The list opens at the 3 PM starts. Scroll up to find **Watts and Harps**. The session of **Connect Deeper Because It Feels Good** that ended at 2:45 PM should be gone. Check that crossing midnight in either direction works without choosing a day.

Simulate **Now** at 2:30 PM on Wednesday in **Playa Time**. Leave **Watts and Harps** in view for a minute. Check that it stays in place under **Underway** and changes from **Ends in 30 minutes** to **Ends in 29 minutes**. Tap the refresh arrow beside Now. Check for **Starts in 29 minutes** and scroll up one row for **Connect Deeper Because It Feels Good**, ending in 14 minutes.

During the selected year’s Burn week, open the guide. Check that **Now** is selected at the far left and the slider spans the rest of the week. Scroll ahead and return to the app a few minutes later. Check that the selected time advances without losing your place. Drag to a future time and check that it stays fixed while its relative label changes. Return to the left edge to follow **Now** again. Enable **Show past events** in Filters and drag all the way left to reach the first day.

**Also Thu & Fri** means you can catch another session. **Last chance** marks the final session of a recurring event. Tap the bookmark to save the time shown.

### 2017 itinerary and time filter

These checks use the [original BMApp snapshot](docs/guides.md#comparing-the-2017-editions). Open the 2017 guide, wait for **Offline ready** and start in **Explore** with **All**, **All week**, no experience filters and the **Discover** sort.

1. Search for **yoga**. Scroll the list. The highlighted pins should change while the other matches stay put. Tap a stack of nearby listings to choose between nearby results. On a phone, set a custom split and tap **Expand map**. Tap the inward arrows in the same spot to return. Repeat using **Results** at the bottom right. Both should restore the split and list position, even with the time picker open.
2. Open [**Yoga Chill Yes Please.**](docs/details.png) from the list or a pin. Copy its URL. Follow **Yes Please** to **8:00 & E**, open another event there and go back twice. Save **Thursday, Aug 31** only. Going back again should restore the query, list position and map view.
3. Reopen the copied URL offline in the same browser. With the README’s local preview command, the URL is `http://127.0.0.1:4173/#/explore/2017/5GNNQucEHnrYmUqXtFTv`. Under [**Saved**](docs/saved.png), check for Thursday from 10:00 to 11:15 AM. Tuesday should remain unselected.
4. Return to **Explore**, clear search and switch to **Start time**, then drag the slider to **Wednesday, Aug 30 at 2:30 PM**. Check for 3,832 sessions, including 453 in progress or starting at that time. Keyboard arrow keys move in 15-minute steps. Drag or pinch the map.

### Physical phone checks

1. On Android Chrome and iOS Safari, install from a trusted HTTPS origin. Launch the home-screen app online, download 2017 and a second year, save the Thursday occurrence from the [2017 check](#2017-itinerary-and-time-filter) and confirm **Offline ready** for each year inside the installed app.
2. Force-close, enable airplane mode with Wi-Fi off, reboot the phone and launch from the home screen. Check the saved time, open the event and its camp, search again, pan, pinch and switch years. Check the copied event URL in a browser profile that also downloaded 2017.
3. Test glare, one-handed use, the keyboard and safe areas. Repeat after extended offline use and under storage pressure. Reconnect and verify that a failed refresh can be retried without losing saved items.
4. On Android, keep the installed app and a Chrome tab open while deploying a major app release. Bring the app to the foreground, choose **Update BMApp** and confirm the new version in About in both windows. For a minor release, check that no banner appears, choose **Check for updates** in About, then go offline and choose **Update and restart**. Confirm that both windows reload and retain the same guide and favorites.
5. With the 2026 guide open, play **Resonance Tree**, close its card and lock the phone. Check that the recording continues, the title appears and the system play and pause controls work. Reopen offline and replay it. In **Offline guides**, remove the audio and confirm the guide still works. Play online again and check that the recording stays unsaved until you explicitly download the tour.
