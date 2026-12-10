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
