# Black Rock City guides compared

We make BMApp, and we’d happily use some of these 21 alternatives ourselves. For an alarm before a workshop, we’d choose [Dust](#dust). For walking and biking estimates on an iPhone, we’d choose [iBurn](#iburn). For a schedule to tape to the camp kitchen wall, we’d start with [Justin Klein’s spreadsheet](#printable-playa-schedule).

**Checked December 30, 2026.** We tried the searches described below in web browsers. For the native apps we used store listings, release notes, developer documentation and public code. We haven’t field-tested them. Features vary by platform and year, and these lists are selective.

## Six general guides at a glance

| Guide | How you find something | What you can take with you |
| --- | --- | --- |
| [BMApp](#bmapp) | Pick a time and a point on the map. Search by hometown or recurring camp activities. | Offline years, saved sessions and links to individual listings |
| [Dust](#dust) | See what’s on now or nearby. Filter by day and type. | Reminders, a printed list, calendar entries or Apple Watch directions |
| [iBurn](#iburn) | Get your playa address and see what’s within walking or biking distance on iOS. | Offline map, compass and favorites |
| [Playa Camps](#playa-camps) | Browse themes, describe a mood or look for a meal. | Offline schedule and journal, optional backup |
| [Better Playa Guide](#better-playa-guide) | Search by performer and estimate the trip on foot, by bike or by e-bike. | Offline guide, printable itinerary and calendar export |
| [Time To Burn](#time-to-burn) | Look up events, DJ sets, art and mutant vehicles. | GPS map, favorites and an audio art guide |

Jump to [spontaneous discovery and navigation](#discovery-and-navigation), [music and community guides](#music-and-community-guides), [calendars and paper guides](#calendars-and-paper-guides), [camp and group planning](#camp-and-group-planning) and [past years](#past-years).

## General guides

### BMApp

[Open in a browser](https://bmapp2.netlify.app/) · [Instructions](../README.md) · [Source code](https://github.com/rendall/bmapp2)

A good fit when you remember a detail about a place and want to follow it somewhere. In the 2026 guide, searching **Camps** for **Calgary** with **Food** selected turns up [The Airship](https://bmapp2.netlify.app/#/explore/2026/a1XVI00000FBFj32AH), a steampunk bar. The guide classifies three of its five sessions as Food. From there you can open [Taco Tuesday](https://bmapp2.netlify.app/#/explore/2026/eJUxG9y82Fn52viu8ibb) or compare [the camp’s 2025 program](https://bmapp2.netlify.app/#/explore/2025/a1XVI000008zg0v2AA).

- Map, events, camps and art in ten downloadable guides covering 2015–2019 and 2022–2026. **Offline ready** confirms the app and selected year are saved.
- Time slider and **Underway** list. At a selected future time, see how much of each event would be left.
- [Camp tags](experience.md#what-changed-in-2026) count scheduled sessions. A breakfast served on six mornings gets six votes. **Events** also finds one-offs that don’t earn a camp a tag.
- Separate bookmarks for each occurrence. Shareable links open the right listing and year.
- Free and open source. No account, analytics or GPS permission. Photos are optional and require a connection.
- **Limitations** — The pin stays where you put it. Distances are straight lines, and you have to subtract travel time yourself. No event alarms or cloud backup. **Exclude mature** hides whole camps by default if they list even one mature event.

### Dust

[iPhone and Apple Watch](https://apps.apple.com/us/app/dust-a-guide-for-burners/id6456943178) · [Android](https://play.google.com/store/apps/details?id=nexus.concepts.dust) · [2026 walkthrough](https://dust.events/blog/dust-bm2026/) · [Source code](https://github.com/damiant/dust)

The one we’d pick for a busy week. You can put a volunteer shift, a private party and a public workshop on the same calendar, then use the same app to find your bike afterward. Dust also covers regional burns.

- Offline events, camps and art. **Now** on the home screen maps the next hour. **Now** in Events shows what’s already happening.
- Nearby sorting, directions, friends’ camp addresses, a bike pin and maps for ice, restrooms and medical stations.
- Rock Star Librarian lineups, mutant vehicles and an audio art tour.
- Star an event for a reminder 30 minutes beforehand. Print favorites, export to a calendar or exchange lists by QR code or ID.
- Copy favorites to a paired Apple Watch for directions without carrying the phone. [Dust says](https://dust.events/docs/zfaq/) GPS data stays on the device.
- **Limitations** — Sharing favorites needs service, even with a QR code. Use **Go Offline** in advance to download photos and audio. The watch needs its own update from the phone.

### iBurn

[iPhone, iPad and Apple Watch](https://apps.apple.com/us/app/iburn-2026/id388169740) · [Android](https://play.google.com/store/apps/details?id=com.iburnapp.iburn3) · [Project and source code](https://www.iburnapp.com/)

Particularly useful when the first thing you need to know is where you’re standing. On iPhone, the app translates your location into a playa address like **6:30 & B**. That gives you something you can tell another person straight away.

- Free, open source, with an offline map, compass and guide on both platforms.
- iOS offers walking and biking estimates, favorites, event filters and offline sharing by QR code or AirDrop.
- The iOS code includes [camp hometown search](https://github.com/iBurnApp/iBurn-iOS/blob/cb643015904ea8825e9b6817d55d6466c9698a2f/iBurn/ListView/CampListView.swift) and [Nearby at a chosen place and time](https://github.com/iBurnApp/iBurn-iOS/blob/cb643015904ea8825e9b6817d55d6466c9698a2f/iBurn/ListView/NearbyViewModel.swift). Nearby includes events underway or starting in the next 30 minutes.
- The Android 2026.2 release added the audio tour and offline media.
- **Limitations** — The Nearby window can leave out something worth planning for later. Some locations are withheld before gates open. We couldn’t confirm all the iOS planning features on Android.

### Playa Camps

[Open the web app](https://playa.purohit.dev/) · [Features and seasonal access](https://innovate.burningman.org/showcase/playa-camps/)

An especially good starting point when you know what you’d like to eat or what kind of place you’d enjoy. We found The Airship by name with tags for food, steampunk and pizza. Searching for **Calgary** in the regular camp search returned no matches.

- A separate **Food** view for meals now or soon, with shortcuts for dietary preferences.
- Theme tags and optional **Ask Not AI** search. The developer describes matching phrases such as “quiet lounges” to existing listings on your device.
- Map, optional GPS, favorites, schedule and an offline journal tied to places, people and events.
- Free and installable from the web. The developer reports no account requirement or analytics and offers optional Dropbox backup.
- **Limitations** — Public access is seasonal. The developer says it opens a week before gates and locks at year’s end. Set it up while connected. Meal times reflect the published schedule, so food may already have run out.

### Better Playa Guide

[Open the web guide](https://musecafe.vip/guide/) · [Sources and code](https://github.com/joecheofficial/better-playa-guide)

A strong choice if you know a performer’s name but the official description only gives the title of the event. The guide supplements the public calendar with schedules published by camps and music listings. Our search for **Taco Tuesday with Micheladas** returned the time, host, address and source. **Calgary** returned no results in Find.

- Enter a starting point and choose walking, biking or e-biking. Sort by proximity, time or **For you**.
- Source labels distinguish a camp’s own announcement from a secondhand report.
- Offline after setup. Personal choices are saved in the browser without an account.
- **My Events** includes [printable and calendar options](https://github.com/joecheofficial/better-playa-guide/blob/4985ab712f42418d5ed2b3609f3dcf56548bef2e/guide/index.html).
- **Limitations** — Some listings lack a date and can’t go on a calendar. [In-app reminders](https://github.com/joecheofficial/better-playa-guide/blob/4985ab712f42418d5ed2b3609f3dcf56548bef2e/guide/guide.js) depend on keeping the guide open. For a reminder with the phone put away, use the calendar export.

### Time To Burn

[iPhone and iPad](https://apps.apple.com/us/app/time-to-burn-2026/id362942005)

A good choice for alternating between sound camps and art. You can look up an evening set and listen to artists talk about their work on the way out to the playa.

- Searchable Playa Events snapshot, favorite events and camps, GPS map and directions.
- Rock Star Librarian DJ listings, mutant vehicle information and audio commentary for selected artworks.
- Free download with in-app purchases.
- **Limitations** — Timing matters. The music and audio guides arrived in version 2026.2 on August 26. An earlier download could miss both. We verified the iOS listing only and couldn’t confirm which media work offline in that edition.

## Discovery and navigation

### Naviguesser

[Web planner](https://naviguesser.app/) · [iPhone and Apple Watch](https://apps.apple.com/us/app/naviguesser/id6785304344)

A way to turn a handful of choices into an afternoon out. Everyone in a group can pick a few things in advance. On the playa, spin the compass to get one suggestion and a direction.

- Browse shuffled cards, combine friends’ picks by link and export the group’s choices to Dust from the web planner. The old **Burn Planner** link now opens Naviguesser.
- The iOS release notes describe weighing distance, starred picks and the direction you’re already moving. Spin again to set a suggestion aside for a while.
- Offline after syncing. The Apple Watch can guide you without the phone.
- **Limitations** — Reviewing one card at a time makes it hard to compare a whole evening’s options. The compass features described here are for Apple devices. The web planner is useful on its own.

### Playa Magic

[iPhone and iPad](https://apps.apple.com/us/app/playa-magic/id6798217847) · [Android](https://play.google.com/store/apps/details?id=com.playaadventure.picker)

For those moments when your friends all want to do something and nobody wants to decide. You can ask for somewhere quiet, let chance pick, or build a sequence of stops.

- **Near Me** sorts current events by distance from GPS, a dropped pin or a place you look up.
- **Match** takes a description of your mood. **Fate** picks a destination when you shake the phone.
- **Crawl** estimates travel between stops. Save events and routes for later.
- **Limitations** — The store descriptions don’t establish which features work without service. Try a new search and reopen a saved crawl in airplane mode before relying on either.

### Navigate to YES

[iPhone](https://apps.apple.com/us/app/navigate-to-yes/id6781116274) · [Android](https://play.google.com/store/apps/details?id=com.navigatetoyes.app) · [Support](https://navigatetoyes.com/support) · [Sharing controls](https://navigatetoyes.com/privacy)

A good fit if you want to set your home camp once and have a big arrow point you back there. A shared crew code lets friends check in without exchanging phone numbers.

- Offline GPS compass, radial city map, camp search, art, events and mutant vehicles.
- No account required. Location sharing is off by default. Choose a single check-in or a timed live session.
- **Limitations** — Home navigation requires a GPS fix. Crew updates use an internet relay or a separately enabled nearby connection. Two people on opposite sides of the city can’t count on Bluetooth to keep their positions current.

### Black Rock Compass

[iPhone and iPad](https://apps.apple.com/us/app/black-rock-compass/id6760243197) · [Android](https://play.google.com/store/apps/details?id=app.blackrockcompass) · [Account requirements](https://blackrockcompass.app/)

Useful for a crew that wants a shared sense of where everyone is, along with a schedule of things to do together. Friends can leave a short status such as “heading to Temple.”

- Browse by day or interest, save a schedule and plan a themed route between events, bars or art.
- Map layers, compass to friends, nearby Bluetooth location sharing and group messages.
- **Limitations** — Saving events and connecting with friends require sign-in. Messages can queue until service returns even when nearby location sharing works.

## Music and community guides

### Rock Star Librarian Music Guide

[2026 PDF](https://s3.amazonaws.com/rslmusicguide.com/guides/RSL2026spread.pdf) · [Latest edition and submissions](https://www.rockstarlibrarian.com/)

A particularly useful print guide for a night that crosses midnight. Each day runs from noon to noon, so Saturday night and Sunday sunrise stay together.

- Participating sound camps and mutant vehicles, destinations, stages, individual set times and performer names.
- Symbols for live music, wheelchair-friendly venues, editorial picks and more. Save the PDF or print it.
- **Limitations** — Participation is voluntary. Some camps deliberately keep their lineups quiet, and the PDF can’t follow a moving vehicle or a last-minute change.

### BurnerSets

[Web archive](https://burnersets.com/) · [iPhone](https://apps.apple.com/us/app/burnersets/id6804638105)

Especially good after the burn. If you remember the art car and the year but have forgotten the DJ, those two clues can lead you back to a recorded set.

- Browse recordings from 2007–2026 by year, camp, art car or performer.
- The iPhone app adds published running orders, current and upcoming sets, a compass and the last update time.
- **Limitations** — You can browse the saved index offline on iPhone. Listening needs a connection to an outside service such as SoundCloud, YouTube or Mixcloud. A scheduled set may never have been recorded.

### Queerburners Event Guide

[2026 PDF](https://drive.google.com/file/d/1O_nM5q8S_Cw9fRPHip1fdyGY5FSKE3NK/view?usp=drive_link) · [Print information](https://blog.queerburners.org/events) · [Camp directory](https://queerburners.org/directory)

An LGBTQIA+ community publication for participants and allies. Its editors put events in the context of a neighborhood and the people who make it, which is hard to get from a category filter.

- Curated events, a map of the queerborhood, essays, poetry and photographs.
- Downloadable PDF, suitable for offline use or printing. The editors also distributed paper copies in 2026.
- **Limitations** — The selection depends on events reaching the editors in time. Printed copies are limited, and changes after publication won’t appear in a saved copy.

## Calendars and paper guides

### Playa Events

[Browse or submit](https://playaevents.burningman.org/) · [2026 calendar](https://playaevents.burningman.org/2026/playa_events/01/) · [Submission rules](https://playaevents.burningman.org/help/)

Burning Man Project’s event calendar. Start here to publish a workshop or check the original entry when two apps disagree about a time.

- Browse by day, open event details and look through previous years.
- Hosts can submit and edit listings in season. Approved events feed many third-party guides.
- **Limitations** — This is a website. Take a copy with you. Unsubmitted activities won’t appear, and apps that downloaded the calendar on different days may disagree.

### WhatWhereWhen

[Pick up a copy at Greeters](https://survival.burningman.org/transportation-traffic/arriving-at-brc/) · [How entries are selected](https://burningman.org/brcfaq/what-where-when-submissions/)

The printed booklet is easy to pass around camp, write in and read without charging anything. Greeters hand it out with the city map when you arrive.

- Participant-submitted events with times and places. No installation or advance preparation.
- **Limitations** — Space is limited. The [2026 print cutoff](https://playaevents.burningman.org/help/) was June 25. Later submissions could still make it into digital guides.

### Printable Playa Schedule

[Download Justin Klein’s spreadsheet](https://www.justin-klein.com/playaevents-excel-exporter/)

A paper guide you can edit yourself. Two people can make very different pocket schedules from the same file.

- Events and art in a spreadsheet, with a column for each day. Sort, remove rows, add notes and choose what to print.
- **Limitations** — It takes some work to make a readable printout. The preformatted 2026 file is a snapshot from August 27. Edits made after that date won’t appear.

## Camp and group planning

### BurnerMap

[Build a friend map](https://burnermap.com/) · [How it works](https://innovate.burningman.org/showcase/burnermap/)

A practical choice for visiting friends who are scattered across the city. Everyone contributes their camp information before leaving home.

- Share camp addresses and generate a personalized map you can print.
- **Limitations** — You need to log in and collect the information ahead of time. A printed address tells you where someone camps. They may be out exploring.

### Campmate

[Browse events](https://campmate.app/discover/events) · [Camp planning tools](https://campmate.app/)

Most useful before departure, especially if you’re also organizing a shared ride, splitting expenses or assigning camp tasks.

- Public search by event title, description or host, with separate directories for camps, art and mutant vehicles.
- Packing lists, shared expenses, tasks, camp rosters, site planning and a group wiki.
- **Limitations** — Planning uses an account. Some public 2026 event results displayed a long internal identifier in place of the host name, making the camp hard to recognize.

### PlayaTime

[Open the planner](https://playatime.app/) · [Project description](https://innovate.burningman.org/showcase/playatime/)

A calendar for the people putting on the show. Especially helpful for keeping track of which performers have been contacted and which slots still need someone.

- Scheduling across midnight, artist contacts, collaborators, camp and art lookups, team roles and past years’ bookings.
- **Limitations** — Geared to organizers. The project directory mentions printable schedules, but the live site still lists printing and Rock Star Librarian integration under **Coming Soon**.

### PlayaPal

[Installation instructions and source code](https://github.com/simbi-community-dev/playapal)

An experimental choice for a camp willing to try a shared board and local communication between phones. The event guide can run independently of the optional conversational assistant.

- Offline 2026 guide, map, compass, camp board, friend map and a locally stored reference manual.
- Optional on-device assistant that shows the entries it used. No account required.
- **Limitations** — The project describes an experimental beta distributed via TestFlight and an Android APK. Availability can change. Some communication features had only been tested on the workbench, so agree on a meeting place separately.

## Past years

### BRC Domesday Book

[Open the map](https://brcdomesday.vercel.app/) · [Features](https://innovate.burningman.org/showcase/brc-domesday-book/) · [How the map was made](https://github.com/jspolsky/brcDomesday)

The easiest way we found to follow a known camp through time. Selecting The Airship on the 2025 map let us open its 2024 events in the same view. In BMApp we had to change years and search again.

- Search by part of a name, explore camp boundaries and compare earlier locations, descriptions and websites.
- **Limitations** — The public map we tried showed 2025. The author had to reconstruct which names belonged to which boundaries. Treat them as historical estimates.

### Black Rock City Life

[Play the 2025 schedule](https://brclife.vercel.app/) · [About the visualizer](https://innovate.burningman.org/showcase/black-rock-city-life-event-visualizer/)

A way to see whole neighborhoods come alive over the course of a week. Try hiding long events to see how much of the apparent activity comes from places that stay open for hours.

- Time slider, animated playback, speed controls, category colors and a running event count.
- **Limitations** — The visualizer covers 2025. It shows scheduled activity. Crowd size and spontaneous gatherings are invisible.

---

For more projects, see [Playa Apps](https://burningman.org/black-rock-city/preparation/playa-apps/) and the [Innovate showcase](https://innovate.burningman.org/showcase/). The developers supply those descriptions. [Report an error or suggest another guide](https://github.com/rendall/bmapp2/issues/new).

This app is not affiliated, endorsed, or verified by Burning Man Project.
