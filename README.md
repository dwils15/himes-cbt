# Himes CBT Web v7.13 — Section-targeted attention alerts

Upload **all files in this directory** to the root of the existing `himes-cbt` GitHub repository, replacing existing files. Do not upload the folder itself or the ZIP. Confirm **Web v7.13** after deployment.

## What changed

- **Desktop:** When a section matching the selected station has a pending update request, its tile pulses with a yellow glow. If the dashboard is in another tab, the browser tab title alternates with “🔔 UPDATE REQUESTED” (subject to browser background throttling). With permission, it also tries a **silent desktop notification** while the page is running in the background. Click **Enable desktop notifications** once and grant permission.
- **Phones:** With notification permission granted, a matching new request triggers a **silent system notification** while the web app can still run. Supported Android browsers also receive a **short 150 ms vibration** via `navigator.vibrate()`, independent of the silent notification. iPhone browsers do not expose the Vibration API; iOS may provide system haptics according to notification settings.
- **Edit Seat Counts:** Every pending section has a yellow **🔔 UPDATE REQUESTED** label and a highlighted editor row, whether or not it belongs to the selected station. Labels disappear after that section is explicitly updated. No extra count updates are made.
- **Station routing:** 52-Upper: RED/GREEN/BLUE; 52-Lower: YELLOW/PINK/PURPLE/ORANGE; lab stations: corresponding rooms. Existing custom watch selections remain intact.
- **Background tab checks:** The 10-second refresh now makes a best-effort attempt while the desktop tab is hidden. Browsers may throttle or suspend it. No extra Firebase rules or paid service are required.

## Important limitation for iPhone

**This is not true Web Push.** When iOS suspends or closes a web app, JavaScript cannot poll Firebase or create a new notification. Reliable notifications while the iPhone app is closed require a separate server-side push sender and an installed Home Screen web app. Simply adding a service worker does not make the current polling app push-capable.

## Test

1. Open the site on desktop, select `52-Upper`, and enable desktop notifications. Open **Edit Counts**.
2. From another device, as `52-Checkin`, request BLUE. The BLUE tile should pulse, the BLUE editor row should be labeled UPDATE REQUESTED, and a silent desktop notification should appear if the dashboard tab is in the background and permission is granted.
3. Request PINK; Upper should not receive a targeted notification. `52-Lower` should.
4. On an Android phone, select `Lab58`, enable notifications, switch to another app for a short time and request Rm 058. Delivery/vibration depends on whether Android keeps the webpage running.
5. Submit the requested count; the pending marker and pulse should clear.

No Firebase configuration, database schema, security rules, counts, chat retention, or paid services change in v7.13.
