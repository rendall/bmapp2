# How BMApp matches camps to experiences

Open **Camps → Experience Filters → Kid-friendly** in 2025 to see six matches. Open Black Rock Cinemas to see its Kid-friendly and Mature tags. Switch to Events for 39 individual kids’ listings or Art for all 341 artworks. The choices stay in place as you switch views, type, clear a query or return from details. Saved items are independent of these filters.

**Audience** defaults to **Exclude mature**. Choose **Everything** to include all listings, or select **Kid-friendly** or **Mature**. BMApp remembers the applied choice across years and offline restarts on this device. Clearing a search or other filters leaves Audience unchanged. Change it in Filters.

## Evidence and thresholds

The [build step](../scripts/programs.ts) uses each year's structured host links and event categories. Each valid scheduled session contributes one vote to its host camp. A daily event that runs six times has the same weight as six separate events with one session each. Duration does not affect the count. The normalizer removes duplicate event records and identical intervals within a listing before counting. Sessions with invalid times contribute no votes. Exclude mature still respects unscheduled mature listings. Venue links to artwork, descriptions, addresses and unlinked events contribute nothing. A camp with no evidence remains available in unfiltered browsing.

- The [category mapping](../src/lib/experience.ts) groups For Kids, Kid-friendly and Kids Activities together. Adult-oriented and Mature Audiences both count as Mature. None and Miscellaneous count as Other. Event details retain the original labels. Beverages says nothing about alcohol.
- A camp earns a tag for **at least two sessions** in a category that either ties for the largest count, leads outright or accounts for **at least 25%** of the total. Other counts toward the total but never earns a tag. Tags appear in descending count order. A one-off event stays independently searchable.
- Select an audience and any number of activities. A match must satisfy the audience and at least one selected activity. Events have one published category, so combining Kid-friendly or Mature with a specific activity can match camps only. Art ignores these choices. Text still applies to every view.
- Kid-friendly allows mixed camps and hides mature listings in their schedules. Exclude mature removes every camp with any known mature listing, even one. Unclassified programming offers no guarantee about what visitors will encounter.

The build stores session counts, total, unit and tags in the year's guide. Older profiles without a unit still display their original event counts. Update older guides in **Offline guides** to use the new classification.

## Results across the archive

Each column counts camps. Audience columns can overlap. “With sessions” requires at least one valid session hosted by the camp.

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

## What changed in 2026

[Choosing a guide?](choosing-a-guide.md) For a recurring offering, try Camps. To find every listed opportunity in a category, switch to Events and check your audience and time filters.

We compared two ways of classifying the **same 2026 schedule**. The former rule gave each listing one vote. The current rule gives each scheduled session one vote, across all categories. A camp can lose a tag when its other activities repeat more often.

Of 1,184 camps, 633 had linked sessions. Of those, 475 earned at least one tag. The table counts camps with at least one session in each category (Hosts), then compares tags under the two rules with Audience set to Everything. The last column counts matching sessions at camps with that tag under the current rule, out of all matching sessions linked to camps. A camp can appear in several rows.

| Category | Hosts | Former | Gained | Lost | Current | Sessions at tagged camps |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Arts & Crafts | 116 | 27 | 33 | 6 | 54 | 284 / 417 |
| Beverages | 186 | 60 | 69 | 5 | 124 | 734 / 880 |
| Class/Workshop | 244 | 145 | 28 | 20 | 153 | 1,290 / 1,488 |
| Food | 144 | 42 | 50 | 7 | 85 | 376 / 481 |
| Kid-friendly | 19 | 4 | 4 | 0 | 8 | 63 / 102 |
| Mature | 65 | 18 | 9 | 1 | 26 | 180 / 237 |
| Music/Party | 309 | 150 | 23 | 20 | 153 | 860 / 1,121 |
| Other | 253 | 0 | 0 | 0 | 0 | 0 / 1,457 |

Food illustrates the tradeoff. Tagged camps hosted **192 of 481 Food sessions (40%)** under the former rule and **376 (78%)** under the current one. Requiring only two Food sessions would include 105 camps hosting 442 sessions (92%). Those extra 20 camps include places where food is a small part of a busy schedule. These figures measure what the filter brings into view. They cannot tell us whether visitors would describe a place as a food camp.

The default Exclude mature setting leaves 79 Food camps. The Mature tag requires a pattern, while exclusion takes effect with a single mature listing. Other contributes to the denominator even though it never earns a tag.

To reproduce the comparison with Node 24, follow the [build instructions](../README.md), run `npm run catalog`, then run `node scripts/audit-camps.mjs`. The [audit](../scripts/audit-camps.mjs) checks the stored counts against normalized sessions, applies the former rule to the same listings and reads current tags through the app’s filter. The counts above use the 2026 guide checked on December 30, 2026. A later guide revision may change them.

## Examples

- Crepiphany in 2026 lists one Food event with six sessions. It qualifies for Food. With Audience set to Everything, 85 camps now qualify for Food, up from 42. The default Exclude mature view returns 79.
- Six Food sessions and three separate single-session workshops produce Food first and Class/Workshop second. Both clear the 25% threshold.
- Black Rock Cinemas in 2025 has 22 sessions. Seven Kid-friendly and six Mature sessions qualify for tags. Eight Other and one Music/Party session count toward the total. The Kid-friendly view still hides the mature events.
