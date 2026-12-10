# Himes CBT — Responsive Web App v7.1

A GitHub Pages-ready, mobile-first web interface with 12 seat sections, manual ✓ and ✕, administrative OPEN/CLOSED, elapsed timers, 12-section request alerts, selectable-sender group chat, quick requests for Managers and 52-Checkin, and a Keep Screen Awake control.

## Publish on GitHub Pages

1. Create a **public** repository such as `himes-cbt` in GitHub. Do not upload any Microsoft credentials, browser cookies, SharePoint authentication data, or other secrets.
2. Upload **all files in this folder to the repository root** (not the ZIP itself). On GitHub: Add file → Upload files → Commit changes.
3. Go to **Settings → Pages → Build and deployment → Deploy from a branch → main → / (root) → Save**.
4. Open `https://YOUR-USERNAME.github.io/himes-cbt/` on any phone, tablet, or computer. On iPhone: Safari → Share → Add to Home Screen.

## Important: demo mode vs. live mode

The uploaded page works immediately in **DEMO · LOCAL ONLY** mode. Counts, messages, requests and section closures are stored in **this browser's localStorage** only. They DO NOT synchronize across phones, computers, or the existing SharePoint extension. They are NOT real lab counts.

To enable cross-device data, an institutionally approved writable service is required. This app includes a **Firebase Realtime Database REST adapter**, but **no database has been created or configured**. The desktop Edge extension would also need to use the same backend to remain in sync.

If LSU approves Firebase Realtime Database for these operational counts and chat data:
1. Create a Firebase project and Realtime Database in a suitable approved project/owner account. Verify the free plan and retention restrictions.
2. Plan access control. **Anonymous writes are not access controlled**. Anyone with the database URL could potentially impersonate a sender, delete data, or change counts. Do not publish with unrestricted writes unless LSU has formally accepted those risks.
3. Configure approved Firebase security rules, user authentication and access policy. This basic REST adapter does not implement Firebase sign-in, and cannot use an authenticated-only database without further development.
4. Edit `config.js` and set `firebaseDatabaseURL` to your HTTPS Realtime Database URL, for example `https://example-default-rtdb.firebaseio.com` (never put a password or private token in `config.js`).
5. Publish updated `config.js`, and check from two independent devices that values and chat messages synchronize.

An approval-based backend is strongly recommended, especially for chat. This build stores optional section labels, but not verified personal identities. Do not put student records or sensitive information in chat.

## Seat section behavior

The 12 sections are RED, GREEN, BLUE, PINK, YELLOW, ORANGE, PURPLE, Rm 058, Rm 059, Rm 102, Rm 133, Rm 137.

- `0` or the ✕ button = seats full (shows ✕).
- ✓ = seats available (stored internally as 99).
- Positive numbers display numerically; no automatic threshold-based conversion.
- CLOSED hides the prior displayed count but preserves it for reopening.
- UPDATE REQUESTS mark only currently open sections. They clear as each requested section is explicitly submitted, even if the count is unchanged.
- The 7 colored sections retain their established limits. New rooms use a **provisional** range 0–999 because their official capacities were not supplied; `99` remains reserved for ✓.
- Live elapsed times update locally every second from their stored timestamps.
- Live server polling is once every 10 seconds while the webpage is visible; demo values are stored locally.

## Phone and wake lock

The layout adapts to phone (2 columns), tablet (3 columns) and desktop (4 columns). Fullscreen support depends on browser; on iPhone, Add to Home Screen offers standalone mode. The Wake Lock feature works when supported and while the webpage is visible. It cannot override OS-enforced security or device-lock policies.

## Limits of this build

This is a **web app test release**. It is not yet connected to your production SharePoint list and is not a substitute for the working Edge extension. Test it with nonproduction counts before using it for actual lab operations.

## Automatic update requests — v7.1

When an OPEN section has a valid last-update timestamp that is 20 minutes old, its tile displays a continuously pulsing yellow border/glow and an UPDATE DUE label. The app creates a request for that section using the existing request data model, so the pending request is visible on other connected clients. After that section's count is explicitly submitted again, its last-updated timestamp resets and the warning clears. Repeating the same number still qualifies as a real update.

Sections without timestamps are not automatically marked overdue. Administratively CLOSED sections are excluded. Each overdue section creates one pending request, rather than a new request every second; local elapsed-time displays still update every second, and automatic alert checks run every 5 seconds while the page is visible. Other clients see the request on their next normal synchronization.

**Demo mode remains local-only:** alerts and requests in demo mode are not shared with other devices. The live backend must be configured and approved before this can act as a real cross-workstation notification system.
