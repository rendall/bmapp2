# Guide data versioning policy

BMApp checks for revisions automatically. People choose whether to replace an installed guide. See [Offline use and updates](offline.md) for download and recovery details.

## When to interrupt someone

Ask one question before publishing a revision. **Would we want everyone with this guide to stop and download it before heading out?** If so, make it a major release. Otherwise, make it a minor release.

Burning Man may revise its listings frequently, even during the Burn. BMApp maintainers decide how important each release is to people on the playa. One consequential correction can justify a major release. Hundreds of routine edits can stay minor.

## Choosing a version

Each year has its own sequence, starting at **1.0**. For a minor revision, increase the second number. For a major revision, increase the first number and reset the second to zero. A new year follows the [new guide download policy](offline.md#offline-storage-and-updates).

| Example release | What changed                                     | What someone with that guide sees        |
| --------------- | ------------------------------------------------ | ---------------------------------------- |
| 2027 v1.0       | First publication                                | Normal new-year download                 |
| 2027 v1.1       | More events and routine schedule corrections     | Available on manual check                |
| 2027 v2.0       | Placement embargo lifted and locations published | Prominent update notice                  |
| 2027 v2.1       | A few address corrections                        | Available on manual check for v2.0 users |

Publish embargoed locations only after release is authorized. Keep them out of earlier downloads. For each major release, write a short note explaining why someone would want to update. For example, “Camp placements and event locations are now available.”

## Publishing a revision

In [scripts/prepare.ts](../scripts/prepare.ts), edit the year's entry in `releases`. An unlisted year starts at `1.0`. Use a new version for every change to the guide file. BMApp compares the two numbers separately, so 1.10 follows 1.9. Never reuse a version for different bytes or roll a version backwards. To undo a mistake, publish corrected data with a higher version.

For example, the entry for a placement release could read `2027: { version: '2.0', majorNote: 'Camp placements are available.' }`. Keep that note (up to 240 characters) through 2.x so someone coming from 1.x sees the reason to update. Replace it for 3.0.

Run `npm run build` and `npm run verify`. Publish the generated guide, photo index, `data/guides.json` and matching share function together. For a data-only release, preserve the deployed app shell and service worker so the guide change does not also trigger an app restart prompt. A full rebuild embeds the new index in the app as a fallback.

## Which versions to check

When BMApp opens, resumes or reconnects online, check for an app update and consult the published guide index. Compare versions on the device. One small index can cover every year without sending the server a list of installed guides or requesting each year separately.

| Item                              | Automatic check                                              | Manual check                             |
| --------------------------------- | ------------------------------------------------------------ | ---------------------------------------- |
| BMApp                             | Show a restart banner only for a higher [major app version](deployment.md#app-versions) | Check under **Settings → About BMApp**   |
| Current Burn’s installed guide    | Announce major revisions only                                | Offer the latest major or minor revision |
| Past guide being browsed          | Check on opening and show a small dot for any revision       | Offer the latest major or minor revision |
| Other installed past guides       | Skip revision checks                                         | Offer the latest major or minor revision |
| Deleted or never installed guides | Skip revision checks                                         | Leave available for a fresh download     |

The current guide is the newest year in the published index. If 2027 is active and someone is browsing an installed 2017 guide, they can see a major update notice for their installed 2027 guide and a quiet indicator for 2017. Saved items alone do not count as an installed guide.

## What people see

- **Major update for the current guide.** Show a prominent notice with the year and a short release note.
- **Historical guide being browsed.** Show a small, static orange dot on the upper-right corner of **Offline ready**. Include “Guide update available” in the button’s accessible name. Tapping the button opens the update offer in **Offline guides**.
- **Manual guide check.** Under **Offline guides**, let people choose **Check for updates** to compare every installed year with its latest published version. Show the installed and available versions, including any skipped updates.

Every guide update offer has just two actions.

- **Update now** downloads the latest revision for that year.
- **Skip** keeps the installed copy and clears the notice or dot. Remember the choice on this device across restarts. Never remind someone about a skipped release. They can still update manually at any time.

For the current guide, skipping **2.0** keeps **2.1** and other minor revisions quiet. The next prominent notice is for **3.0**. For a historical guide, a newer revision can bring the dot back when someone browses that year.

Compare the latest release with the version actually installed. For the current guide, someone going from **1.2 to 2.3** still gets the major notice explaining the placement release and downloads **2.3** in one step. Someone on **2.0** finds the same download through a manual check.

## Protecting offline access

Keep the existing guide usable while checking and downloading. Verify the replacement before saving it and its version together. If the connection drops, storage runs out or verification fails, keep the previous guide and version. Preserve saved plans, marked locations, settings and the selected year.

## App releases

The app and each guide have independent release schedules. A guide revision alone should never require an app restart.

Reserve a [major app version](deployment.md#app-versions) for a fix important enough to interrupt someone on the playa, such as a failure to open the map or access saved plans. Routine improvements download quietly and take effect after all BMApp windows and tabs close. To apply a waiting update sooner, choose **Settings → About BMApp → Check for updates → Update and restart**.
