# How BMApp matches camps to experiences

Open **Camps → Experience Filters → Kid-friendly** in 2025 to see six matches. Open Black Rock Cinemas to see its Kid-friendly and Mature tags. Switch to Events for 39 individual kids’ listings or Art for all 341 artworks. The choices stay in place as you switch views, type, clear a query or return from details. Saved items are independent of these filters.

**Audience** defaults to **Exclude mature**. Choose **Everything** to include all listings, or select **Kid-friendly** or **Mature**. BMApp remembers the applied choice across years and offline restarts on this device. Clearing a search or other filters leaves Audience unchanged. Change it in Filters.

## Audience and activity

In the 2026 guide v1.2, each of the 133 Mature Audiences and 31 Kids Activities listings has a [reviewed activity](../scripts/activities2026.ts). Select Kid-friendly and Arts & Crafts to see 28 sessions. Selecting all six activities keeps all 105 Kid-friendly sessions or all 242 Mature sessions.

For each new guide, review the title and description of listings with an audience as their only published category. Choose the main activity from that year's options. Use Other for unclear listings or activities without a good fit, such as games in 2026. A name alone can be misleading. Shirley Temple of Doom invites kids to paint an idol, so it belongs in Arts & Crafts. Leave audience and admission restrictions entirely to the organizer. Record decisions by year and listing ID, then check coverage against the source before release.

Older guides use Other for audience-only listings without a reviewed activity. The published label remains searchable. For camps with reviewed listings, activity tags use the same session thresholds within the selected audience. Camp audience tags and the raw counts on the camp card still describe the entire published program.

## Evidence and thresholds

The [build step](../scripts/programs.ts) uses each year's structured host links and event categories. Each valid scheduled session contributes one vote to its host camp. A daily event that runs six times has the same weight as six separate events with one session each. Duration does not affect the count. The normalizer removes duplicate event records and identical intervals within a listing before counting. Sessions with invalid times contribute no votes. Exclude mature still respects unscheduled mature listings. Venue links to artwork, descriptions, addresses and unlinked events contribute nothing. A camp with no evidence remains available in unfiltered browsing.

- The [category mapping](../src/lib/experience.ts) groups For Kids, Kid-friendly and Kids Activities together. Adult-oriented and Mature Audiences both count as Mature. None and Miscellaneous count as Other. Event details retain the original labels. Beverages says nothing about alcohol.
- A camp earns a tag for **at least two sessions** in a category that either ties for the largest count, leads outright or accounts for **at least 25%** of the total. Other counts toward the total but never earns a tag. Tags appear in descending count order. A one-off event stays independently searchable.
- Select an audience and any number of activities. A match must satisfy the audience and at least one selected activity. Art ignores these choices. Text still applies to every view.
- Kid-friendly allows mixed camps and hides mature listings in their schedules. **Exclude mature** hides individual mature events and camps whose linked events are all mature. Mixed camps keep their other events visible. Camps with no linked events remain visible. This uses the full guide, including unscheduled listings, regardless of search or time selection. Unclassified programming offers no guarantee about what visitors will encounter.

The build stores session counts, total, unit and tags in the year's guide. Older profiles without a unit still display their original event counts. Update older guides in **Offline guides** to use the new classification.

## Results across the archive

Each column counts camps using their original published categories. Audience columns can overlap. “With sessions” requires at least one valid session hosted by the camp.

| Year | With sessions | At least one tag | Kid-friendly | Mature |
| --- | ---: | ---: | ---: | ---: |
| 2015 | 509 | 410 | 16 | 42 |
| 2016 | 542 | 436 | 19 | 37 |
| 2017 | 556 | 425 | 13 | 43 |
| 2018 | 695 | 588 | 20 | 52 |
| 2019 | 813 | 678 | 27 | 44 |
| 2022 | 969 | 768 | 9 | 33 |
| 2023 | 931 | 811 | 3 | 27 |
| 2024 | 740 | 649 | 6 | 23 |
| 2025 | 831 | 606 | 6 | 32 |
| 2026 | 633 | 475 | 8 | 26 |

## Examples

- Crepiphany in 2026 lists one Food event with six sessions. It qualifies for Food. Both Everything and Exclude mature return 85 Food camps.
- Six Food sessions and three separate single-session workshops produce Food first and Class/Workshop second. Both clear the 25% threshold.
- Black Rock Cinemas in 2025 has 22 sessions. Seven Kid-friendly and six Mature sessions qualify for tags. Eight Other and one Music/Party session count toward the total. Both Kid-friendly and Exclude mature show the camp and hide the mature events.
