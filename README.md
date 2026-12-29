# Bills

A bills calendar and budget app that runs from a phone's Home Screen. Every bill, name, amount and reference lives in a private Google Sheet, never in this repo.

**Open it:** https://whiteraven-xypher-dev.github.io/Bills/

## Install
- **iPhone:** open the link in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open it in Chrome, tap the menu, then **Install app**.

## Connect the Google Sheet
1. In the Sheet, open **Extensions > Apps Script** and paste in `Code.gs`.
2. Run `setup` once to make the tabs.
3. **Deploy > New deployment > Web app**, run as yourself, access set to Anyone.
4. Paste the link ending in `/exec` into the app and create a password. After that, **More > Copy my set-up link** gives a private link that sets up another device without pasting.

Every request needs the password or a signed-in session. Passwords are stored hashed, five wrong tries lock sign-in for 15 minutes, and sessions last 30 days.

## Files
| File | What it does |
|---|---|
| `index.html` | The whole app |
| `open.html` | Hands an email link to the Outlook app |
| `Code.gs` | The Google Sheet back end (no personal data) |
| `manifest.webmanifest`, `sw.js`, `*.png` | Name, icons and offline support |

## Surf dashboard
`home/` is a separate Home Screen app at https://whiteraven-xypher-dev.github.io/Bills/home/ with surf, tides, weather, bills and drive times. Personal details are loaded from a private file on the phone and never kept in this repo.
