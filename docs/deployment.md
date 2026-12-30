# Deploying BMApp

[Build the production app](../README.md#running-locally) and serve `dist/` at the root of an HTTPS origin. For local testing, use the loopback address in the preview command. Opening the HTML file directly or using a plain HTTP LAN address prevents offline setup. Keep the preview on a separate port from the development server so an installed service worker cannot mask development changes.

After deployment, check [offline startup and updates](../CHECKLIST.md#physical-phone-checks) on a phone.

## App versions

Use the version in `package.json` for the app. Default to a minor release. Reserve major releases for urgent fixes that warrant interrupting someone on the playa. Before building a release, run the appropriate command and commit the updated package and lock files together.

- `npm version minor --no-git-tag-version` for routine releases. A change from 2.0 to 2.1 downloads quietly.
- `npm version major --no-git-tag-version` when people should see an immediate restart notice. A change from 2.1 to 3.0 qualifies. Someone still on 2.1 who next sees 3.2 also gets the notice.

The build embeds the release number in the page and its service worker. **About BMApp** shows the running version, omitting a trailing zero patch number. The separate content hash still identifies the exact offline files. Same-version rebuilds and patch releases stay quiet. App versions are independent of [guide versions](data-versioning.md).

## Art audio hosting

The independent [bmapp-audio branch](https://github.com/rendall/bmapp2/tree/bmapp-audio) holds the spoken stops in `bmapp-audio/<year>/<artwork ID>.m4a`. Keep that branch separate from the application and exclude it from Netlify branch deploys. A single-branch clone of master avoids fetching the recordings. Normal builds use only the committed metadata in `src/lib/tours.json`. The Netlify publish directory, service worker cache and both functions contain no audio files.

To update the audio index after reviewing and publishing changes to the audio branch, build the guides first. From the app checkout, run the following with a clean adjacent checkout of the published audio revision.

```sh
git fetch origin bmapp-audio
git worktree add --detach ../bmapp-audio-source FETCH_HEAD  # first time
node scripts/index-audio.ts ../bmapp-audio-source
```

For later releases, switch the detached worktree to the newly fetched commit first. Check the matched stop counts, review the index diff and commit it with the app. Each recording is pinned by revision, byte count and SHA-256. BMApp verifies the entire file before playing or storing it. A resumed download skips verified stops.

To change hosts, set `VITE_AUDIO_BASE_URL` at build time to an HTTPS directory without a trailing slash. It must serve the same bytes at `<year>/<artwork ID>.m4a` and allow cross-origin GET requests from the deployed site. Update the privacy notice and test a fresh online play, a restart offline, removal and a complete download before switching hosts.

## Link previews

The Open Graph tags in [index.html](../index.html) offer a [wide map screenshot](../public/share/bmapp.jpg) first and a [square version](../public/share/bmapp-square.jpg) second. The Twitter Card uses the wide image. The homepage and links copied from the address bar share these previews because the part after `#` stays in the browser. Neither image is part of the offline install.

To refresh the screenshots, run `npm run build` and then `npm run share-card` with Chromium available. The script opens the local 2025 map, switches off result pins and keeps the BMApp wordmark in the frame. It hides the Center Camp label in both captures and the zoom controls in the square one. Commit both JPEGs. If the production domain changes, update the absolute URLs in `index.html` and [the preview test](../tests/share.spec.ts).

### Individual listings

The Share button creates a link like `/share/2025/a2IVI000000yWeZ2AU` for Temple of the Deep. One [Netlify Function](../netlify/functions/share.mts) builds the HTML on request from the guide and photo index bundled by [netlify.toml](../netlify.toml). Deploy the function alongside `dist/`. The local Vite development and preview servers run the same handler. A plain static server needs an equivalent route.

The response includes the listing title, year and description before any JavaScript runs. Open Graph and Twitter Cards use the same single image. Camps and art with an approved photo URL use that photograph. Events and listings without a photo use the wide map. This avoids replacing a photo with the map in apps like Signal for Android that keep the last `og:image`. The messaging app fetches the image directly, so an unavailable photo can leave a text-only preview.

The function returns HTTP 200 so preview crawlers can read the listing metadata. A permanent redirect to the app would send crawlers to the generic homepage because the server never receives the URL fragment. Browsers open the listing immediately with `location.replace`. An installed service worker routes shared links straight to the guide so they also work offline for downloaded years.

The function and the empty app shell inline the same mark and background so the transition needs no additional image request. The entire share page works as a link from the first paint. If the browser stays on that page for 1.5 seconds, **Welcome Home** appears beneath the logo. This fallback works without JavaScript and skips the fade for people who prefer reduced motion.

## Camp and artwork contact links

The build writes each year’s camp and artwork contact fields to `generated/contacts/`, outside the public site. Deploy the [contact function](../netlify/functions/contact.mts) alongside the share function. It serves one listing at a time at `/data/contacts/<year>/<listing-id>` with caching disabled. Vite development and preview use the same handler. When the endpoint is unavailable, the listing details still work without the links.

### Connecting artwork and camps

The archives have no dedicated field for these relationships. Add each reviewed pair once to [artCamps.ts](../src/lib/artCamps.ts) under its year, with the camp ID first. Check the listings for evidence of the project or artist connection. Names, websites and contact addresses can coincide. Reserve `support` for a stated support role. The app supplies both directions and uses the destination’s own address. These IDs ship with the app so existing guides can follow the links offline. Run `npm run verify` after building to check the pairs against the guides.

## Feedback on Netlify

The static form in [public/feedback/index.html](../public/feedback/index.html) is copied to `dist/feedback/index.html`. Both `/feedback` and `/feedback/` should reach it. The feedback page and submissions go straight to the network. The service worker excludes this directory from offline verification because Netlify rewrites the form during deployment.

1. Before deploying, enable [form detection](https://docs.netlify.com/manage/forms/setup/) in the Netlify project's **Forms** panel. Deploy the build and confirm that **feedback** appears in Forms.
2. In **Forms → Submission notifications**, [add an email notification](https://docs.netlify.com/manage/forms/notifications/) for verified submissions to **feedback**. Keep the recipient address in Netlify and confirm it if prompted.
3. On the deployed site, send a test message with the hidden `city` field empty. Verify the submission and email receipt. Repeat with `city` filled in using developer tools. Netlify should quietly discard that submission without sending email. Check that browser autofill leaves `city` blank. The local browser tests check the request and retry behavior using a test server. Only a configured Netlify deploy can verify delivery and spam filtering.
