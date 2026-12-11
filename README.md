# Himes CBT Web v7.9 — Mobile section alerts

This package replaces the v7.8 GitHub Pages files. No Firebase rule changes, paid services or API credentials are needed.

## What's new

- On phones, **My station (chat identity)** uses the same choice as Team Chat’s **Sending as** dropdown.
- New Firebase update requests for your chosen sections display a yellow in-app banner. Tap **Update now** to edit the requested section(s).
- Android and other supporting devices receive a short vibration pattern. **Safari on iPhone does not provide `navigator.vibrate()`**; iPhone haptics are system-controlled and cannot be directly triggered by this page.
- **Enable notifications** requests browser/OS permission and uses the small included `sw.js` service worker to show a device notification when a matching request is seen while the webpage is running.
- iPhone: Add the web app to the Home Screen and launch it from that icon to request system notifications. Safari browser tabs are not equivalent to an installed Home Screen web app.
- Requests are checked whenever Firebase is polled (normally about 10 seconds while the page is visible). **This is not remote push**: notifications cannot be guaranteed when the page is closed, asleep or background-suspended. A true push service would need a separate approved server-side sending mechanism.
- Alert notifications are deduplicated by station, section and request timestamp. Earlier requests do not repeatedly buzz on every 10-second refresh.

## Default station-to-section mappings

- Lab58 => Rm 058; Lab59 => Rm 059; Lab102 => Rm 102; Lab133 => Rm 133; Lab137 => Rm 137.
- 52-Lower, 52-Upper => all seven color sections, **until configured**; the room/color floor assignment was not provided.
- Managers => all 12 sections (can be customized).
- 52-Checkin and 52Checkout => none by default (they are typically request senders; can be customized).

Tap **Choose alert sections** on your phone to select exactly which sections that device will monitor. The choice is saved locally per chat identity; it does not change Firebase or other proctors' choices.

## Deployment

1. Extract this ZIP, upload **all** extracted files to the root of the existing GitHub Pages repository, replacing older versions. Include the new `sw.js` file.
2. Refresh the website and confirm **Web v7.9**.
3. On a phone, select **My station** and adjust **Choose alert sections** as needed.
4. On iPhone, open Safari, Share > Add to Home Screen, then open Himes CBT from the installed icon. Tap **Enable notifications** and approve permission (if prompted).
5. Test by having 52-Checkin or Managers request a specific section while another phone, configured for that section, has the app open.
6. No Firebase rules change required. This continues using existing `himesCBT/requests` timestamps and the existing seat-count data.

## Free-tier and security notes

Firebase Realtime Database Spark and GitHub Pages remain the only hosting/data dependencies. No new paid API is introduced. Anonymous Firebase accounts are still not identity verified, so staff must not treat the chosen station label as an authenticated user identity.
