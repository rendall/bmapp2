# How BMApp matches camps to experiences

Open **Camps → Experience Filters → Kid-friendly** in 2025 to see six matches. Open Black Rock Cinemas to see its Kid-friendly and Mature sessions. Switch to Events for 74 kids’ sessions or Art for all 341 artworks. The choices stay in place as you switch views, type, clear a query or return from details. Saved items are independent of these filters.

**Audience** defaults to **Exclude mature**. Choose **Everything** to include all listings, or select **Kid-friendly** or **Mature**. BMApp remembers the applied choice across years and offline restarts on this device. Clearing a search or other filters leaves Audience unchanged. Change it in Filters.

## Evidence and thresholds

The [build step](../scripts/programs.ts) uses each year's structured host links and event categories. Each valid scheduled session contributes one vote to its host camp. A breakfast served every morning for seven days counts seven times. An event spanning the whole week counts once. Duplicate event records and identical intervals within a listing are removed before counting. Unscheduled listings contribute no votes. Venue links to artwork, descriptions, addresses and unlinked events contribute nothing. A camp with no evidence remains available in unfiltered browsing.

- The [category mapping](../src/lib/experience.ts) groups For Kids, Kid-friendly and Kids Activities together. Adult-oriented and Mature Audiences both count as Mature. None and Miscellaneous count as Other. Event details retain the original labels. Beverages says nothing about alcohol.
- A camp earns a tag for **at least two sessions** in a category that either ties for the largest count, leads outright or accounts for **at least 25%** of the total. Other counts toward the total but never earns a tag. Tags appear in descending count order. A one-off event stays independently searchable.
- Select an audience and any number of activities. A match must satisfy the audience and at least one selected activity. Events have one published category, so combining Kid-friendly or Mature with a specific activity can match camps only. Art ignores these choices. Text still applies to every view.
- Kid-friendly allows mixed camps and hides mature listings in their schedules. Exclude mature removes every camp with any known mature listing, even an unscheduled one. Unclassified programming offers no guarantee about what visitors will encounter.

The build stores counts, total and tags in the year's guide. Existing downloads and favorite snapshots remain readable. Update an older guide in **Offline guides** with **Get updated guide** to switch from listing counts to session counts.

## Results across the archive

Each column counts camps. Audience columns can overlap.

| Year | Camps with scheduled sessions | At least one tag | Kid-friendly | Mature |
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

| Camp | Sessions | Tags |
| --- | --- | --- |
| Combat Zone (2026) | 5 food, 2 workshops, 1 music | Food, Class/Workshop |
| Crepiphany (2026) | 6 food from one recurring listing | Food |
| Black Rock Cinemas (2025) | 8 other, 7 kids, 6 mature, 1 music | Kid-friendly, Mature |
| Black Rock Migratory Bird Refuge (2025) | 3 workshops, 3 music, 2 kids | Class/Workshop, Music/Party, Kid-friendly |
