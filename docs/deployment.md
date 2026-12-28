# Deploying BMApp

[Build the production app](../README.md#running-locally) and serve `dist/` at the root of an HTTPS origin. For local testing, use the loopback address in the preview command. Opening the HTML file directly or using a plain HTTP LAN address prevents offline setup. Keep the preview on a separate port from the development server so an installed service worker cannot mask development changes.

After deployment, check [offline startup and updates](../CHECKLIST.md#physical-phone-checks) on a phone.

## Link previews

The Open Graph tags in [index.html](../index.html) offer a [wide map screenshot](../public/share/bmapp.jpg) first and a [square version](../public/share/bmapp-square.jpg) second. The Twitter Card uses the wide image. Chat apps choose which image to show and may crop it. All guides share these previews because the part of the link after `#` stays in the browser. Neither image is part of the offline install.

To refresh the screenshots, run `npm run build` and then `npm run share-card` with Chromium available. The script opens the local 2025 map, switches off result pins and keeps the BMApp wordmark in the frame. It hides the Center Camp label in both captures and the zoom controls in the square one. Commit both JPEGs. If the production domain changes, update the absolute URLs in `index.html` and [the preview test](../tests/share.spec.ts).

## Feedback on Netlify

The static form in [public/feedback/index.html](../public/feedback/index.html) is copied to `dist/feedback/index.html`. Both `/feedback` and `/feedback/` should reach it. The feedback page and submissions go straight to the network. The service worker excludes this directory from offline verification because Netlify rewrites the form during deployment.

1. Before deploying, enable [form detection](https://docs.netlify.com/manage/forms/setup/) in the Netlify project's **Forms** panel. Deploy the build and confirm that **feedback** appears in Forms.
2. In **Forms → Submission notifications**, [add an email notification](https://docs.netlify.com/manage/forms/notifications/) for verified submissions to **feedback**. Keep the recipient address in Netlify and confirm it if prompted.
3. On the deployed site, send a test message with the hidden `city` field empty. Verify the submission and email receipt. Repeat with `city` filled in using developer tools. Netlify should quietly discard that submission without sending email. Check that browser autofill leaves `city` blank. The local browser tests check the request and retry behavior using a test server. Only a configured Netlify deploy can verify delivery and spam filtering.
