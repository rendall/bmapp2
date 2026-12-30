# Black Rock City guides compared

In the course of doing some due diligence on BMApp, I came across quite a few other guides to Black Rock City. I thought it would be useful to compare them here.

I built BMApp to help you figure out what to do next on the playa. Suppose a workshop across town has already started. Mark where you are on the map and you can see how far away it is and how much time is left. You decide whether it’s worth the ride.

I also wanted to be able to explore from home before the burn. You can look around the neighborhood where you’ll be camping and see what’s planned for, say, Thursday afternoon.

As a side benefit, you can explore past years the same way. If you remember a Finnish sauna from 2019 but can’t remember the camp’s name, search that year’s guide for **Helsinki** under **Camps**. You’ll find [Steam of Life](https://bmapp2.netlify.app/#/explore/2019/a1X0V000003e99oUAA) and its schedule for the week.

I’d like you to use whichever guide works best for you. That might be BMApp, one of the other apps below, or the booklet you get at Greeters.

## Six general guides at a glance

| Guide | How you find something | What you can take with you |
| --- | --- | --- |
| [BMApp](#bmapp) | Pick a time and a point on the map. Search by hometown or recurring camp activities. | Downloaded guides, saved sessions and links to individual listings |
| [Dust](#dust) | See what’s on now or nearby. Filter by day and type. | Reminders, a printed list, calendar entries or Apple Watch directions |
| [iBurn](#iburn) | See your playa address and estimated walking and biking times on iOS. | Offline map, compass and favorites |
| [Playa Camps](#playa-camps) | Browse themes, describe a mood or look for a meal. | Offline schedule and journal, optional backup |
| [Better Playa Guide](#better-playa-guide) | Search by performer and estimate the trip on foot, by bike or by e-bike. | Offline guide, printable itinerary and calendar export |
| [Time To Burn](#time-to-burn) | Look up events, DJ sets, art and mutant vehicles. | GPS map, favorites and an audio art guide |

Jump to [spontaneous discovery and navigation](#discovery-and-navigation), [music and community guides](#music-and-community-guides), [calendars and paper guides](#calendars-and-paper-guides), [camp and group planning](#camp-and-group-planning) and [past years](#past-years).

## General guides

### BMApp

[Open in a browser](https://bmapp2.netlify.app/) · [Instructions](../README.md) · [Source code](https://github.com/rendall/bmapp2)

BMApp puts the schedule alongside the map. You can start with an event and see what else its host has planned, or find a camp by its hometown and browse the week from there.

In the 2026 guide, searching **Camps** for **Calgary** with **Food** selected turns up [The Airship](https://bmapp2.netlify.app/#/explore/2026/a1XVI00000FBFj32AH), a steampunk bar. The guide classifies three of its five sessions as Food. From there you can open [Taco Tuesday](https://bmapp2.netlify.app/#/explore/2026/eJUxG9y82Fn52viu8ibb) or compare [the camp’s 2025 program](https://bmapp2.netlify.app/#/explore/2025/a1XVI000008zg0v2AA).

- Map, events, camps and art in ten downloadable guides covering 2015–2019 and 2022–2026. **Offline ready** confirms the app and selected year are saved.
- In **Playa Time**, the **Underway** list shows how much of an event would be left at the time you choose on the slider.
- [Camp tags](experience.md#what-changed-in-2026) count scheduled sessions. A breakfast scheduled for six mornings gets six votes. **Events** also finds one-offs that don’t earn a camp a tag.
- Separate bookmarks for each occurrence. Shareable links open the right listing and year.
- Free and open source. No account, analytics or GPS permission. Photos are optional and require a connection.
- **Limitations** — The pin stays where you put it. Distances are straight lines. You have to allow for travel time yourself. No event alarms or cloud backup. **Exclude mature** hides whole camps by default if they list even one mature event.

### Dust

[iPhone and Apple Watch](https://apps.apple.com/us/app/dust-a-guide-for-burners/id6456943178) · [Android](https://play.google.com/store/apps/details?id=nexus.concepts.dust) · [2026 walkthrough](https://dust.events/blog/dust-bm2026/) · [Source code](https://github.com/damiant/dust)

Dust combines a public event guide with a personal calendar. You can add your volunteer shifts and private parties alongside public workshops. It covers Burning Man and regional burns.

- Offline events, camps and art. **Now** on the home screen maps the next hour. **Now** in Events shows what’s already happening.
- Nearby sorting, directions, friends’ camp addresses, a bike pin and maps for ice, restrooms and medical stations.
- Rock Star Librarian lineups, mutant vehicles and an audio art tour.
- Star an event for a reminder 30 minutes beforehand. Print favorites, export to a calendar or exchange lists by QR code or ID.
- Copy favorites to a paired Apple Watch for directions without carrying the phone. [Dust says](https://dust.events/docs/zfaq/) GPS data stays on the device.
- **Limitations** — Sharing favorites needs service, even with a QR code. Use **Go Offline** in advance to download photos and audio. The watch needs its own update from the phone.

### iBurn

[iPhone, iPad and Apple Watch](https://apps.apple.com/us/app/iburn-2026/id388169740) · [Android](https://play.google.com/store/apps/details?id=com.iburnapp.iburn3) · [Project and source code](https://www.iburnapp.com/)

iBurn combines a city guide with a map and compass. On iPhone, it translates your location into a playa address like **6:30 & B**, which you can give someone who’s trying to find you.

- Free, open source, with an offline map, compass and guide on both platforms.
- iOS offers walking and biking estimates, favorites, event filters and offline sharing by QR code or AirDrop.
- The iOS code includes [camp hometown search](https://github.com/iBurnApp/iBurn-iOS/blob/cb643015904ea8825e9b6817d55d6466c9698a2f/iBurn/ListView/CampListView.swift) and [Nearby at a chosen place and time](https://github.com/iBurnApp/iBurn-iOS/blob/cb643015904ea8825e9b6817d55d6466c9698a2f/iBurn/ListView/NearbyViewModel.swift). Nearby includes events underway or starting in the next 30 minutes.
- The Android 2026.2 release added the audio tour and offline media.
- **Limitations** — The iOS Nearby list leaves out events that start more than 30 minutes ahead. Some locations are withheld before gates open. The Android listing doesn’t confirm all the planning features described for iOS.

### Playa Camps

[Open the web app](https://playa.purohit.dev/) · [Features and seasonal access](https://innovate.burningman.org/showcase/playa-camps/)

Playa Camps organizes camps by theme and has a separate view for food. In the 2026 guide, a search for **The Airship** showed tags for food, steampunk and pizza. The regular camp search returned no matches for **Calgary**.

- A separate **Food** view for meals now or soon, with shortcuts for dietary preferences.
- Theme tags and optional **Ask Not AI** search. The developer describes matching phrases such as “quiet lounges” to existing listings on your device.
- Map, optional GPS, favorites, schedule and an offline journal tied to places, people and events.
- Free and installable from the web. According to the developer, the app requires no account, uses no analytics and offers optional Dropbox backup.
- **Limitations** — Public access is seasonal. The developer says it opens a week before gates and locks at year’s end. Set it up while connected. Meal times reflect the published schedule, so food may already have run out.

### Better Playa Guide

[Open the web guide](https://musecafe.vip/guide/) · [Sources and code](https://github.com/joecheofficial/better-playa-guide)

Better Playa Guide combines the public calendar with schedules from camps and music listings. That can turn up a performer’s name even when the calendar gives only the event title. In the 2026 guide, **Taco Tuesday with Micheladas** returned the time, host, address and source. **Calgary** returned no results in Find.

- Enter a starting point and choose walking, biking or e-biking. Sort by proximity, time or **For you**.
- Source labels distinguish a camp’s own announcement from a secondhand report.
- Offline after setup. Personal choices are saved in the browser without an account.
- **My Events** includes [printable and calendar options](https://github.com/joecheofficial/better-playa-guide/blob/4985ab712f42418d5ed2b3609f3dcf56548bef2e/guide/index.html).
- **Limitations** — Listings without dates are left out of the calendar export. [In-app reminders](https://github.com/joecheofficial/better-playa-guide/blob/4985ab712f42418d5ed2b3609f3dcf56548bef2e/guide/guide.js) depend on keeping the guide open. For a reminder with the phone put away, use the calendar export.

### Time To Burn

[iPhone and iPad](https://apps.apple.com/us/app/time-to-burn-2026/id362942005)

Time To Burn combines the event calendar with music listings and an audio art guide. You can look up individual DJ sets and listen to artists discuss their work.

- Searchable Playa Events snapshot, favorite events and camps, GPS map and directions.
- Rock Star Librarian DJ listings, mutant vehicle information and audio commentary for selected artworks.
- Free download with in-app purchases.
- **Limitations** — The music and audio guides arrived in version 2026.2 on August 26. Earlier downloads needed an update. This entry covers iOS only. The listing doesn’t say which 2026 media work offline.

## Discovery and navigation

### Naviguesser

[Web planner](https://naviguesser.app/) · [iPhone and Apple Watch](https://apps.apple.com/us/app/naviguesser/id6785304344)

Naviguesser lets a group collect ideas before the burn. On the playa, spinning the compass gives you one suggestion at a time and the direction to go.

- Browse shuffled cards, combine friends’ picks by link and export the group’s choices to Dust from the web planner. The old **Burn Planner** link now opens Naviguesser.
- The iOS release notes describe weighing distance, starred picks and the direction you’re already moving. Spin again to set a suggestion aside for a while.
- Offline after syncing. The Apple Watch can guide you without the phone.
- **Limitations** — Reviewing one card at a time makes it hard to compare a whole evening’s options. The compass features described here are for Apple devices.

### Playa Magic

[iPhone and iPad](https://apps.apple.com/us/app/playa-magic/id6798217847) · [Android](https://play.google.com/store/apps/details?id=com.playaadventure.picker)

Playa Magic can suggest a destination based on what you feel like doing, pick one at random or put together a route with several stops.

- **Near Me** sorts current events by distance from GPS, a dropped pin or a place you look up.
- **Match** takes a description of your mood. **Fate** picks a destination when you shake the phone.
- **Crawl** estimates travel between stops. Save events and routes for later.
- **Limitations** — The store descriptions don’t establish which features work without service. Try a new search and reopen a saved crawl in airplane mode before relying on either.

### Navigate to YES

[iPhone](https://apps.apple.com/us/app/navigate-to-yes/id6781116274) · [Android](https://play.google.com/store/apps/details?id=com.navigatetoyes.app) · [Support](https://navigatetoyes.com/support) · [Sharing controls](https://navigatetoyes.com/privacy)

Navigate to YES points toward a destination you choose, including your home camp. A shared crew code lets friends check in without exchanging phone numbers.

- Offline GPS compass, radial city map, camp search, art, events and mutant vehicles.
- No account required. Location sharing is off by default. Choose a single check-in or a timed live session.
- **Limitations** — Home navigation requires a GPS fix. Crew updates use an internet relay or a separately enabled nearby connection. Two people on opposite sides of the city can’t count on Bluetooth to keep their positions current.

### Black Rock Compass

[iPhone and iPad](https://apps.apple.com/us/app/black-rock-compass/id6760243197) · [Android](https://play.google.com/store/apps/details?id=app.blackrockcompass) · [Account requirements](https://blackrockcompass.app/)

Black Rock Compass combines an event schedule with a map of friends who have chosen to share their locations. Each person can add a short status message.

- Browse by day or interest, save a schedule and plan a themed route between events, bars or art.
- Map layers, compass to friends, nearby Bluetooth location sharing and group messages.
- **Limitations** — Saving events and connecting with friends require sign-in. Messages can queue until service returns even when nearby location sharing works.

## Music and community guides

### Rock Star Librarian Music Guide

[2026 PDF](https://s3.amazonaws.com/rslmusicguide.com/guides/RSL2026spread.pdf) · [Latest edition and submissions](https://www.rockstarlibrarian.com/)

Rock Star Librarian groups sets by night. Each day runs from noon to noon, so Saturday night and Sunday sunrise appear together.

- Participating sound camps and mutant vehicles, destinations, stages, individual set times and performer names.
- Symbols identify live music, venues listed as wheelchair-friendly and the editors’ picks. Save the PDF or print it.
- **Limitations** — Coverage depends on which camps and vehicles submit lineups. The PDF gives planned locations and times, which can change.

### BurnerSets

[Web archive](https://burnersets.com/) · [iPhone](https://apps.apple.com/us/app/burnersets/id6804638105)

BurnerSets indexes recordings from past burns alongside published lineups. If you remember the art car and the year but have forgotten the DJ, you can search by those two details.

- Browse recordings from 2007–2026 by year, camp, art car or performer.
- The iPhone app adds published running orders, current and upcoming sets, a compass and the last update time.
- **Limitations** — You can browse the saved index offline on iPhone. Listening needs a connection to an outside service such as SoundCloud, YouTube or Mixcloud. A scheduled set may never have been recorded.

### Queerburners Event Guide

[2026 PDF](https://drive.google.com/file/d/1O_nM5q8S_Cw9fRPHip1fdyGY5FSKE3NK/view?usp=drive_link) · [Print information](https://blog.queerburners.org/events) · [Camp directory](https://queerburners.org/directory)

Queerburners publishes an annual guide to LGBTQIA+ events for participants and allies. The neighborhood map and contributions from the community give some context for the events.

- Curated events, a map of the queerborhood, essays, poetry and photographs.
- Downloadable PDF, suitable for offline use or printing. The editors listed pickup locations for printed copies in 2026.
- **Limitations** — The selection depends on events reaching the editors in time. Printed copies are limited, and changes after publication won’t appear in a saved copy.

## Calendars and paper guides

### Playa Events

[Browse or submit](https://playaevents.burningman.org/) · [2026 calendar](https://playaevents.burningman.org/2026/playa_events/01/) · [Submission rules](https://playaevents.burningman.org/help/)

Burning Man Project’s event calendar is where hosts submit their events. If two apps disagree about a time, you can look up the published listing here.

- Browse by day, open event details and look through previous years.
- Hosts can submit and edit listings in season. Approved events feed many third-party guides.
- **Limitations** — This is a website. Take a copy with you. Unsubmitted activities won’t appear, and apps that downloaded the calendar on different days may disagree.

### WhatWhereWhen

[Pick up a copy at Greeters](https://survival.burningman.org/transportation-traffic/arriving-at-brc/) · [How entries are selected](https://burningman.org/brcfaq/what-where-when-submissions/)

Greeters hand out this printed event booklet with the city map when you arrive. You can mark it up, pass it around camp and leave your phone behind.

- Participant-submitted events with times and places. No installation or advance preparation.
- **Limitations** — Space is limited. The [2026 print cutoff](https://playaevents.burningman.org/help/) was June 25. Later submissions could still make it into digital guides.

### Printable Playa Schedule

[Download Justin Klein’s spreadsheet](https://www.justin-klein.com/playaevents-excel-exporter/)

Justin Klein publishes a spreadsheet for people who want to make their own paper schedule. You can keep just the events you’re interested in and leave room for notes.

- Events and art in a spreadsheet, with a column for each day. Sort, remove rows, add notes and choose what to print.
- **Limitations** — The preformatted 2026 file is a snapshot from August 27. Edits made after that date won’t appear.

## Camp and group planning

### BurnerMap

[Build a friend map](https://burnermap.com/) · [How it works](https://innovate.burningman.org/showcase/burnermap/)

BurnerMap turns the addresses your friends share before the burn into a map of their camps.

- Share camp addresses and generate a personalized map you can print.
- **Limitations** — You need to log in and collect the information ahead of time. The map shows camp addresses. It doesn’t track anyone’s movements.

### Campmate

[Browse events](https://campmate.app/discover/events) · [Camp planning tools](https://campmate.app/)

Campmate combines a public event directory with tools for organizing a camp, from sharing a ride to splitting expenses and assigning tasks.

- Public search by event title, description or host, with separate directories for camps, art and mutant vehicles.
- Packing lists, shared expenses, tasks, camp rosters, site planning and a group wiki.
- **Limitations** — Planning uses an account. Some public 2026 event results displayed a long internal identifier in place of the host name, making the camp hard to recognize.

### PlayaTime

[Open the planner](https://playatime.app/) · [Project description](https://innovate.burningman.org/showcase/playatime/)

PlayaTime is a calendar for camp organizers. It tracks which performers have been contacted and which time slots still need someone.

- Scheduling across midnight, artist contacts, collaborators, camp and art lookups, team roles and past years’ bookings.
- **Limitations** — Geared to organizers. The project directory mentions printable schedules, but the live site still lists printing and Rock Star Librarian integration under **Coming Soon**.

### PlayaPal

[Installation instructions and source code](https://github.com/simbi-community-dev/playapal)

PlayaPal combines an offline guide with a camp message board and communication between nearby phones. The guide works without installing the optional conversational assistant.

- Offline 2026 guide, map, compass, camp board, friend map and a locally stored reference manual.
- Optional on-device assistant that shows the entries it used. No account required.
- **Limitations** — The project describes an experimental beta distributed via TestFlight and an Android APK. Its authors say some communication features have had only bench testing.

## Past years

### BRC Domesday Book

[Open the map](https://brcdomesday.vercel.app/) · [Features](https://innovate.burningman.org/showcase/brc-domesday-book/) · [How the map was made](https://github.com/jspolsky/brcDomesday)

BRC Domesday Book groups past appearances by camp. On the 2025 map, selecting The Airship brought up an option to see its 2024 events in the same view. In BMApp, that comparison takes a change of year and a second search.

- Search by part of a name, explore camp boundaries and compare earlier locations, descriptions and websites.
- **Limitations** — The public map showed 2025 at the time of this comparison. The author had to reconstruct which names belonged to which boundaries. Treat them as historical estimates.

### Black Rock City Life

[Play the 2025 schedule](https://brclife.vercel.app/) · [About the visualizer](https://innovate.burningman.org/showcase/black-rock-city-life-event-visualizer/)

Black Rock City Life plays back the 2025 schedule on a map. Hiding long events makes it easier to see when shorter activities start and end in each neighborhood.

- Time slider, animated playback, speed controls, category colors and a running event count.
- **Limitations** — The visualizer covers 2025. It shows scheduled activity. Crowd size and spontaneous gatherings are invisible.

---

## About this comparison

Last reviewed December 30, 2026. The search examples come from the web guides. The native app descriptions rely on store listings, release notes, project documentation and public code. No native apps were field-tested for this comparison. Features vary by platform and year.

For more projects, see [Playa Apps](https://burningman.org/black-rock-city/preparation/playa-apps/) and the [Innovate showcase](https://innovate.burningman.org/showcase/). Project descriptions in those directories come from the developers. [Report an error or suggest another guide](https://github.com/rendall/bmapp2/issues/new).

This app is not affiliated, endorsed, or verified by Burning Man Project.
