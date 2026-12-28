# BMApp

An offline, interactive guide to Black Rock City's events, theme camps and art. Designed to be used on-playa with no internet access. Plan an itinerary in advance or find something fun now and nearby.

**[Open BMApp](https://bmapp2.netlify.app/)**

Plan your week before you leave, see what’s happening around the corner, or explore Black Rock City as it was in years past. Pick a day and time to see what’s starting now, what’s coming up in the next 30 minutes and what’s already underway. If an event runs several times, save just the session you plan to attend.

BMApp is free, open source and independently maintained. You don’t need an account. There are no ads, and BMApp doesn’t use analytics or track your location. Your itinerary stays on your device.

![The 2025 guide with events listed beside a map of Black Rock City](docs/desktop.png)

## Before you head to the playa

1. Open BMApp on your phone while you still have internet access. Tap the year to check which guide you’re using.
2. If you want a home screen icon, choose **Install app** in Chrome or **Share → Add to Home Screen** in Safari. Open the installed app while you’re still online.
3. Wait for the **Offline ready** badge in the top right. Confirm: Close BMApp, switch to airplane mode with Wi-Fi off, then reopen it. Check the map and your saved plans. If it works offline, you are ready for the playa. 

The map, schedules, descriptions and itinerary can work offline. Photos and feedback need an internet connection. All times are local to Black Rock City.

## Exploring past years

Tap the year to choose from nine guides covering 2015–2019 and 2022–2025. Download any year you want to explore. Each has its own map, camps, art and events.

Looking for a camp from back home? Try searching for **Helsinki** under **Camps** in the 2019 guide to find Steam of Life.

## Privacy

BMApp does not upload, share nor even covet your data and never will for all eternity. Your itinerary and preferences are stored only on your device. Removing a guide preserves your itinerary for the next download. Clearing site data or running low on storage can erase both. There’s no cloud backup.

Photographs are off by default. You can enable or disable them at any time in **About BMApp**. When enabled, photographs load directly from external image hosts, which receive your IP address. Browsing the map or searching does not load photos. If you open a camp or artwork with a photo while online *and photos enabled*, the image host receives your IP address. Since 2025 the image host has been `burningman.widen.net`.

## Running locally

You’ll need Node.js 24, npm, Python 3.9 or later and curl. Run these commands from a fresh checkout with internet access.

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Open [the local guide](http://127.0.0.1:4173/) to test offline use. For development, `npm run dev` starts Vite with offline installation disabled.

## Contributing

Found a missing camp, a confusing control or a bug? [Send feedback](https://bmapp2.netlify.app/feedback/) or [open an issue](https://github.com/rendall/bmapp2/issues). Reports from the playa are especially welcome. You can also contribute code, documentation or translations. Please read our [Code of Conduct](CODE_OF_CONDUCT.md).

## Technical documentation

- [Building the guides and maps](docs/guides.md)
- [How experience filters work](docs/experience.md)
- [Offline storage, updates and photos](docs/offline.md)
- [Deployment, link previews and feedback](docs/deployment.md)
- [Tests and manual checks](CHECKLIST.md)

## Sources

The 2017 guide uses the [original BMApp data](https://github.com/rendall/bmapp/blob/d45d4d1d609f8bba7cc1b81bc9d08f8e99e78401/data/bm-data-2017.json). The other guides use the [Burning Man dataset archive](https://innovate.burningman.org/dataset/json-archive-2015-2023/). BMApp also uses [iBurn’s map data](https://github.com/iBurnApp/iBurn-Data/tree/e95f254d6813e5fd2413cbfa99e2f586aa433f85/data) under the [iBurn-Data license](docs/iBurn-Data-LICENSE.txt).

## License

BMApp is distributed under the [MIT License](LICENSE).

This application uses event data provided by Burning Man Project. In keeping with the principles of Gifting and Decommodification, Burning Man's [Terms of Service for APIs and Datasets](https://innovate.burningman.org/terms-of-service-for-burning-man-apis-and-datasets/) require that applications using this data be made available free of charge and prohibit its commercial exploitation.

The MIT License applies to the software. It does not extend to the Burning Man datasets.

This app is not affiliated, endorsed, or verified by Burning Man Project.
