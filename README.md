## v7.12 wording update

On page load, the prompt now says **Select your section/room**; labels and placeholder reflect the same wording. No change to the station options, floor alerts, Firebase schema, or permissions.

# Himes CBT Web v7.12 — 52-Upper / 52-Lower alert routing

## What changed

The mobile **My station (chat identity)** selector now defaults to these floor assignments:

- **52-Upper:** RED, GREEN, BLUE.
- **52-Lower:** YELLOW, PINK, PURPLE, ORANGE.
- **Lab58 / Lab59 / Lab102 / Lab133 / Lab137:** each monitors its matching room.
- **Managers:** all 12 sections. **52-Checkin / 52Checkout:** none by default.

A Firebase **REQUEST UPDATE** for one or more sections notifies phones whose selected station monitors at least one of those sections. Requests for all open sections notify both floors and individual labs. A request for BLUE alone will not alert 52-Lower; one for PINK alone will not alert 52-Upper.

The new floor groupings replace the old v7.9 **all seven colors** defaults. Existing device-specific custom selections are preserved unless they were exactly the old all-seven-colors setting; those are migrated to the new floor group.

**Choose alert sections** on a phone still lets an individual proctor override the defaults for that device. This selection is local to that device and is not a verified user role.

Requests continue using `himesCBT/requests` timestamps in Firebase. They trigger an in-page banner and, where allowed, a system notification while the webpage is active. `navigator.vibrate()` works on supporting Android browsers; iPhone Safari does not expose it. A PWA on the Home Screen may show iOS notifications with system-controlled haptics; notifications while the app is closed are not implemented.

## Deploy

1. Extract this ZIP and upload all files to the **root** of your existing `himes-cbt` GitHub repository, replacing files with the same names. **Do not upload the ZIP itself.**
2. Refresh your webpage and confirm that it shows **Web v7.12**.
3. On a phone, select **52-Upper** and request RED from another device. Confirm the alert appears. Then request PINK and verify it does not alert Upper.
4. Select **52-Lower**, request PINK, and confirm the alert appears. Then request RED and verify it does not alert Lower.
5. Verify a Lab58 phone still receives a request for **Rm 058**.

**No Firebase rules or database updates are needed.** The current configuration, counts, history, QR code, notifications, 16-hour visible chat, 365-day retention and other controls remain unchanged. GitHub Pages and Firebase Spark remain no-cost within their free-tier limits.


## New in v7.12: Select your section/room when the page opens

Every time the webpage is loaded, a highlighted **My station (chat identity)** selector appears directly under the header. Staff must select one of the ten roles before sending chat messages or receiving section-specific alerts. The same selection updates the existing phone and chat selectors. The previously used station is **not automatically selected** on shared lab computers. The yellow prompt turns green once a station has been chosen and can be changed any time. No Firebase database or rules changes are needed.
