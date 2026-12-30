# BMApp art audio

This branch holds the spoken stops for the optional Art Discovery Audio Guide in [BMApp](https://github.com/rendall/bmapp2). BMApp is free and independent. This app is not affiliated, endorsed, or verified by Burning Man Project.

The recordings are supplied by Burning Man Project and the tour contributors. The app code's MIT license does not apply to them. See the [terms for Burning Man APIs and datasets](https://innovate.burningman.org/terms-of-service-for-burning-man-apis-and-datasets/).

## Original Art Discovery Audio Guides

- [2026](https://innovate.burningman.org/dataset/2026-art-discovery-audio-guide/)
- [2025](https://innovate.burningman.org/dataset/2025-art-discovery-audio-guide/)
- [2024](https://innovate.burningman.org/dataset/2024-art-discovery-audio-guide/)
- [2023](https://innovate.burningman.org/dataset/2023-art-discovery-audio-guide/)

Each year's directory under `bmapp-audio/` contains the unmodified AAC narration files whose artwork identifiers match BMApp's guide. The guide pages above link to the original tours on SoundCloud. Introductions, theme tracks and unmatched files are excluded.

## Maintenance

Keep this branch independent of master and the Netlify site. Prepare an edition from the official UID-labelled AAC archive with Python 3 and ffprobe. The preparation script expects the built application checkout in a sibling folder named `bmapp2`. Review the matches and skipped IDs before publishing. Each annual manifest records the byte count, duration in seconds and Base64 SHA-256 digest of each recording. BMApp pins a reviewed revision and checks tracks before use.
