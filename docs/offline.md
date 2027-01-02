# Offline use and updates

Use the [production preview](../README.md#running-locally) for local testing. Keep the same origin and browser profile between sessions. The [2026 guide](guides.md#2026-iburn-snapshot) is about 2.15 MB uncompressed, including the map. Older guides download on demand.

See the [guide data versioning policy](data-versioning.md) for release criteria and examples.

## Offline storage and updates

BMApp checks the small `/data/guides.json` index at launch, on reconnect and when you return to the app. A new year downloads and opens automatically once it’s verified and saved. You can keep using your current guide during the download. If the download fails, the previous guide stays available and BMApp retries when you reconnect.

You can switch back to a historical year at any time. BMApp remembers the highest year saved on this device. Revising that year, removing it or installing an app update won’t override your choice. On existing installations, BMApp uses the highest downloaded year for this comparison and ignores old deferrals. A shared link to an older entry opens that entry for the visit. The next normal launch can still pick up a newer year.

**Offline ready** means the app and selected guide are saved. If the guide is saved but the app cannot confirm offline startup, the [setup warning](warning.png) explains how to retry and keep browsing. A small orange dot marks an update to a historical guide you’re viewing. Major changes to the latest installed Burn guide get a banner. Choose **Update now** or **Skip**. In **Offline guides**, **Check for updates** includes minor and skipped revisions for every installed year. A guide saved before versioning may appear as **Earlier copy** when its checksum differs from the published guide.

## App updates

A versioned service worker carries the original HTML from the build. It checks the page’s SHA-256 digest and caches it for offline navigation, so comments added by the host cannot break installation. The browser verifies the other app files as it downloads them. An incomplete update leaves the prior version active.

**Major updates** show a banner when the verified update is ready. Choose [Update BMApp](app-update.png) to restart the open tabs. Each tab finishes any download or save before reloading its current route.

**Minor updates** download quietly. Once the download finishes and all BMApp windows and tabs close, the new version is available on the next launch, even offline. Keeping a tab open can delay the switch. BMApp keeps checking for newer releases in the meantime.

The bottom of **Settings → About BMApp** shows the running version. Choose **Check for updates** and then **Update and restart** to use a downloaded update immediately, even offline. This restarts all open BMApp tabs as soon as each finishes saving or downloading. Older builds may still ask you to close all tabs once to receive this feature.

## Guide integrity and saved plans

Before replacing a catalog, BMApp streams the download, checks the byte count and SHA-256, parses it and validates its structure. The app saves the new catalog and its version together in a single IndexedDB transaction. A separate store keeps favorite snapshots by year, ID and occurrence start time. Removing a guide preserves its bookmarks for the next download. **Clearing site data or OS eviction can erase both.** BMApp has no accounts, analytics, cloud sync or external map service.

## Photographs

Photos start on for new installations. **Welcome Home** and **Settings** share one preference in local storage for all guide years. Earlier versions deleted the preference when photos were turned off. On upgrade, a missing preference with a saved guide or a previous guide selection keeps photos off. Unreadable storage also keeps photos off. Other open tabs follow changes.

The build extracts the first usable thumbnail link for each artwork or camp into a separate `/data/photos/<year>.json` file. With photos on and a network connection, a download or the first uncached detail view requests this index. The guide shares links in memory. Turning photos off cancels a pending lookup, drops the index and removes the current image. Search results and map pins never fetch photos.

Event details use the linked camp or artwork in the same year’s guide. A free-text address alone never triggers an image lookup. Split view shows a thumbnail on the venue button. Expanding the panel moves the same image below the event title and labels the venue. Resizing the panel makes no additional image request.

Photos come directly from approved HTTPS hosts, which receive the visitor’s IP address. BMApp omits credentials and the referring page. The photo index and remote requests use `no-store`. BMApp stores decoded, readable image files as blobs in IndexedDB alongside the guide, separate from the service worker cache. When a host prevents cross-origin reads, a controlled online detail view can still display the original image without retaining it.

You can start or resume the full collection in **Welcome Home** or **Offline guides → Photographs**. Both use the same transfer, saving three images at a time. Progress counts committed files and sums their byte lengths in decimal KB or MB, excluding database overhead. On resume or refresh BMApp checks the published links, skips matching copies, and retries missing files. Closing the dialog lets downloads continue. Losing connectivity or turning off photos pauses them. The next launch can resume manually. Reading a saved photo requires no network lookup.

Removing photos records an opt-out for that guide year, even across restarts. Explicitly downloading photographs re-enables saving. Removing a guide deletes the blobs with the guide in one transaction. Guide and audio availability are independent of photo failures.

See the [phone checks](../CHECKLIST.md#physical-phone-checks) for an offline restart and update test.
