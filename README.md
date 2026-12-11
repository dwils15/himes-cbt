# Himes CBT Web v7.8 — Quick edit, mobile QR, clear chat view

## New

- **Tap or click any of the 12 seat-count tiles** to edit that section directly in place. Type a number, or choose ✓ (available) / ✕ (full), then Save. Typing 0 also means full. The tile preserves its original color. CLOSED sections cannot be changed without reopening in the full editor.
- **Mobile QR code** is shown in the desktop page header. Scanning it opens https://dwils15.github.io/himes-cbt/ . Click it to enlarge the QR code and copy the link. The QR code is static and local, so it works without an external QR-generation service.
- **Clear view** in Team Chat hides visible chat only on the current browser. The button changes to **Show history** so messages from the last 16 hours can be restored. Firebase storage and other workstations are unaffected; the 365-day backend retention remains in place.
- Existing 4-hour reset confirmation, 20-minute overdue pulse, 10-second synchronization, live Firebase chat, default Screen Awake, and responsive design are preserved.

## Deploy

1. Unzip this package and upload its contents to the **root** of the existing `himes-cbt` GitHub repository, replacing v7.7 files. Include `himes-mobile-qr.png` along with `app.js`, `styles.css`, `index.html`, `config.js`, manifest, and icons.
2. Refresh https://dwils15.github.io/himes-cbt/ after GitHub Pages deploys. Confirm **Web v7.8** appears in the header.
3. Tap RED; enter a test count and Save, then confirm it appears on your phone. Test the QR code from a different phone. Test Clear view and Show history.
4. **No Firebase Rules changes are needed for v7.8.** The included rules are reference only; do not publish them again unless needed.

## Security and free plan

- Same existing Firebase Realtime Database (Spark), anonymous client identity, and GitHub Pages. No new charges or third-party QR services.
- There is **no verified staff-only authorization** with anonymous access. Anyone who learns the URL could submit counts or impersonate a role in chat.

---

# Himes CBT Web v7.7 — 365-day backend storage / 16-hour visible chat

## Screen and header controls

- **Keep screen awake** defaults to enabled. Users can turn it off; their selection is remembered on that device. Wake Lock may be suspended by the browser when a page is hidden or blocked by device policy.
- **↻ Refresh** requests current counts and recent chat from Firebase immediately and confirms the refresh in the notice area. The site also syncs automatically every 10 seconds while visible.
- **💬 Chat** opens and closes the right sidebar on desktops, freeing space for the tiles, and opens/closes full-screen chat on mobile.

## Chat rules

- Messages remain stored in Firebase for **365 days**, regardless of whether they are shown in the chat interface.
- The chat interface displays **only messages sent within the most recent 16 hours**. Older messages disappear from the chat view automatically but remain in the database until their 365-day retention date.
- No 1,000-message deletion cap: that would conflict with retaining every message for up to 365 days.
- The dashboard requests only the most recent 16 hours of messages on its routine 10-second sync, using an indexed Firebase timestamp (`at`) query.
- A browser that is open checks approximately every 15 minutes for messages past 365 days and deletes them. When nobody has the site open, deletion pauses and resumes on the next active visit. There is no paid scheduled background job.
- This is ordinary operational chat, not a guaranteed audit archive; anonymous clients are permitted to delete chat records under the current rules. If records require guaranteed preservation or a legal hold, use an approved protected archive.

## Publish both parts

1. In Firebase Console -> Realtime Database -> **Rules**, paste `firebase-database.rules.json` from this package and **Publish**. This adds `.indexOn: ["at"]` so the time-filtered queries run efficiently.
2. In GitHub, replace the existing web files with the contents of this ZIP (including `app.js`, `index.html`, etc.). The rules JSON in GitHub is reference only: GitHub cannot publish Firebase rules.
3. Load the site and confirm the version says **Web v7.7** and the status is **LIVE · CONNECTED**.
4. Test a new chat message on two devices. Messages older than 16 hours should no longer be displayed but will remain stored in Firebase for 365 days.

## Costs and storage

No paid components have been added. GitHub Pages + Firebase Spark remain free subject to their quotas. Keeping a full year of chat uses more storage than the previous 30-day rule; monitor **Realtime Database -> Usage**. There is no guaranteed unlimited free capacity.

---

# Himes CBT Web v7.3 — Free-tier Shared Backend

## Zero-charge-only requirements

* **GitHub Pages**: free for a public repository on GitHub Free. Site files are public; never put secrets here.
* **Firebase Realtime Database**: select the **Spark (no-cost)** plan, and **do not upgrade to Blaze or connect billing**.
* **Firebase Authentication**: enable **Anonymous** sign-in; no Google or LSU user login is needed by proctors. Free-tier usage limits apply.
* **No Cloud Functions, paid hosting, paid add-ons, or billing account.** If free quotas are exceeded, access may be restricted until reset; don't automatically upgrade.
* **Important security note**: anonymous Firebase sign-in is NOT an access barrier. Anyone who knows the website can create an anonymous user and read/change counts or send chat messages. The included rules validate shapes and restrict fields but cannot restrict to actual CBT proctors. Do not use for student data or confidential messages. Seek appropriate LSU authorization before operational deployment.

## Setup (once)

1. Sign in at https://console.firebase.google.com/ using a suitably department-managed account. Create project **Himes CBT**. Do NOT enable Google Analytics unless desired; not needed for this app.
2. Verify **Spark (no-cost)** is selected. Never link billing or choose Blaze.
3. Under **Build → Realtime Database**, select **Create database**. Choose a nearby supported location. Start in **locked mode** (do NOT use public test mode).
4. In **Build → Authentication → Sign-in method**, enable **Anonymous**. This signs browsers into Firebase automatically, without personal names or passwords.
5. In the Realtime Database **Rules** tab, paste the entire contents of `firebase-database.rules.json` and Publish. Those rules allow anonymous Firebase clients, validate selected field types and maximum numeric counts, and deny all other paths.
6. In **Project settings → General → Your apps**, add a Web app if needed. Copy the **Web API key**. From Realtime Database, copy its **database URL** ending in `firebasedatabase.app` or `firebaseio.com`.
7. `config.js` is ALREADY CONFIGURED for project `himes-cbt` and its Realtime Database. These are public client identifiers. Do not paste any service-account key or private key.
8. Upload all website files (`index.html`, `app.js`, `styles.css`, `config.js`, icons and manifest) to the existing public GitHub Pages repository. Keep the rules file in the repository for reference; it is not automatically applied by GitHub.
9. Open the site in a fresh browser. Header must show **LIVE · CONNECTED**. On two different devices, change a single count on one device and verify it appears on the other after ~10 seconds. Then test messages and request alerts.

## What synchronizes

All 12 counts, individual update timestamps, administrative OPEN/CLOSED states, selected-section update requests, and chat messages are stored in `/himesCBT` in Realtime Database. Automatic 20-minute overdue requests use the same shared path. Timers update locally every second. The old SharePoint extension is **not linked** to Firebase and will **not** synchronize with this webpage until separately migrated.

## Costs and limitations

GitHub Pages and Firebase Spark are free **within their published quotas**, and those quotas can change. Verify current terms before deployment at https://firebase.google.com/pricing and https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits . This does NOT guarantee unlimited free usage forever. Never enable a billing account or select a paid upgrade. Firebase Spark currently offers the default Realtime Database with quotas, including 100 simultaneous connections and limited storage/downloads. Monitor Firebase console usage.

## Data migration and current demo

Local demo data are *not* automatically uploaded to the shared database, and existing SharePoint counts are not migrated by this package. Live starts empty until staff submit counts. This avoids accidentally publishing sample counts as production values.

## Shared deployment safety

The selected chat sender label is self-declared, not an identity verification mechanism. An untrusted person visiting the publicly hosted page could impersonate another team. Free anonymous access has no role-based manager enforcement; OPEN/CLOSED buttons are operational labels, not securely restricted to managers. Use this only for non-sensitive lab operations with institutional acceptance of that risk.

## Troubleshooting

* DEMO · LOCAL ONLY: `firebaseDatabaseURL` or `firebaseApiKey` was left blank or the URL was malformed.
* Firebase anonymous sign-in error: enable Authentication → Anonymous and confirm the Web API key belongs to the same project.
* Database 401/403: verify rules were published to the correct Realtime Database, and the Firebase config matches it.
* Chat/counts not syncing: open the same published URL on two devices and check **LIVE · CONNECTED** on both; refresh each.

## v7.3 configuration already completed

- Firebase project ID: `himes-cbt`
- Database URL: `https://himes-cbt-default-rtdb.firebaseio.com/`
- Public Firebase web API key is included in `config.js`.
- You MUST publish `firebase-database.rules.json` manually in the Firebase console. GitHub Pages cannot apply rules.
- You MUST enable the Anonymous Authentication provider.
- Deploying the files without those two steps will show an authentication or database error; it will not fall back to deceptive shared data.

## Important limitation: automatic overdue alerts

The app marks overdue boxes when a browser is actively running the webpage. If all browser windows are closed, no client-side process remains to create new requests; the overdue styling will appear on the next visit. There is no scheduled server job (keeps the project on the Spark plan).


## v7.7: Header button fix
- **↻ Refresh** shows a persistent "Refreshed HH:MM:SS" confirmation in the header; it remains visible until the next manual refresh.
- **💬 Chat** closes and restores the sidebar on desktop; its icon switches to ✕ while the chat is open. On small displays it toggles the full-screen chat panel.
- Version query strings on `app.js` and `styles.css` force browsers to load the updated files after GitHub Pages deploys. No database or Firebase rules changes are needed for this update.


## v7.7 – Four-hour inactivity confirmation

The website checks the newest `updated` timestamp across the 12 sections. If **no seat count was submitted in the last four hours**, the active page displays a confirmation dialog with **Reset all counts** and **Cancel**. Background data polling, chat, and administrative OPEN/CLOSED changes do not reset the four-hour clock.

- **Reset all counts:** writes `null` to all 12 section values and their update timestamps, and removes pending update-request flags. This resets the dashboard for every connected device without affecting OPEN/CLOSED settings or chat history. A single Firebase multi-path `PATCH` is used.
- **Cancel:** does not alter Firebase data and prevents that browser from reprompting for the same inactivity event until a new seat count is submitted. Another workstation may still show its own confirmation.
- **Safety:** the application checks Firebase again immediately before clearing; if another workstation saved a new count in the meantime, it cancels the reset.
- **No activity record:** no prompt is displayed until a section has a valid saved update time.

The reset uses existing per-section and per-request Firebase rules. No new rules are required. This prompt appears only when the page is open and visible; GitHub Pages has no paid server-side scheduler.
