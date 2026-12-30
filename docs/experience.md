# How BMApp matches camps to experiences

Open **Camps → Experience Filters → Kid-friendly** in 2025 to see three matches. Open Black Rock Cinemas to see the evidence and its mature exception. Switch to Events for 39 individual kids’ listings or Art for all 341 artworks. The choices stay in place as you switch views, type, clear a query or return from details. Saved items are independent of these filters.

**Audience** defaults to **Exclude mature**. Choose **Everything** to include all listings, or select **Kid-friendly** or **Mature**. BMApp remembers the applied choice across years and offline restarts on this device. Clearing a search or other filters leaves Audience unchanged. Change it in Filters.

## Evidence and thresholds

The [build step](../scripts/programs.ts) uses each year's structured host links and event categories. Each distinct event ID contributes one vote to its host camp, even if it runs every day. Venue links to artwork, descriptions, addresses and unlinked events contribute nothing. A camp with no evidence remains available in unfiltered browsing.

- The [category mapping](../src/lib/experience.ts) groups For Kids, Kid-friendly and Kids Activities together. Adult-oriented and Mature Audiences both count as Mature. None and Miscellaneous count as Other. Event details retain the original labels. Beverages says nothing about alcohol.
- A camp earns a tag for **at least two listings** in a category that either ties for the largest count, leads outright or accounts for **at least 25%** of the total. Other counts toward the total but never earns a tag. Tags appear in descending count order. A one-off event stays independently searchable.
- Select an audience and any number of activities. A match must satisfy the audience and at least one selected activity. Events have one published category, so combining Kid-friendly or Mature with a specific activity can match camps only. Art ignores these choices. Text still applies to every view.
- Kid-friendly allows mixed camps and hides mature listings in their schedules. Exclude mature removes every camp with any known mature listing, even one. Unclassified programming offers no guarantee about what visitors will encounter.

The build stores counts, total and tags in the year's guide. Existing downloads and favorite snapshots remain readable. Update an older guide in **Offline guides** to get the new data.

## Results across the archive

Each column counts camps. Audience columns can overlap.

| Year | Camps with linked events | At least one tag | Kid-friendly | Mature |
| --- | ---: | ---: | ---: | ---: |
| 2015 | 511 | 280 | 3 | 29 |
| 2016 | 543 | 311 | 7 | 27 |
| 2017 | 556 | 308 | 3 | 29 |
| 2018 | 695 | 443 | 9 | 40 |
| 2019 | 813 | 513 | 10 | 39 |
| 2022 | 969 | 487 | 3 | 19 |
| 2023 | 931 | 558 | 3 | 20 |
| 2024 | 740 | 433 | 4 | 14 |
| 2025 | 845 | 447 | 3 | 18 |
| 2026 | 633 | 355 | 4 | 18 |

Of the 1,385 camps in 2025, 23 hosted a kids’ event. A strict majority rule would have found zero camps. These examples explain the threshold choice.

| Camp | Listings | Tags |
| --- | --- | --- |
| Halloween Camp | 5 kids, 3 workshops, 2 music | Kid-friendly, Class/Workshop |
| Black Rock Cinemas | 3 kids, 2 other, 1 mature, 1 music | Kid-friendly with a mature exception |
| Black Rock Migratory Bird Refuge | 5 music, 3 kids, 2 workshops | Music/Party, Kid-friendly |
| Acrobatica Galactica | 17 workshops, 2 kids | Class/Workshop |
