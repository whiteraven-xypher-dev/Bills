# Bills

Luke's bills calendar — a dark dashboard that shows what's due this week, before payday, and by account, with a month calendar, paid tick-offs, and calendar alerts.

## Live app
Once GitHub Pages is on: `https://whiteraven-xypher-dev.github.io/Bills/`

## Install on your phone
- **iPhone:** open the link in Safari → Share → **Add to Home Screen**.
- **Android:** open it in Chrome → ⋮ → **Install app** / **Add to Home screen**.

## Move your bills in
1. In the Claude version of the app, scroll to **Backup** → **Export backup**.
2. In this app, **Backup** → **Import backup** and pick that file.

## Sync with Google Sheets (password protected)
Your bills live in a private Google Sheet in your own Google account. The app talks to it through an Apps Script web app and needs your app password to unlock.
Nothing personal is stored in this repo — the sheet link and your session are kept only on each device.
Setup steps are in the chat with Claude (Code.gs is not in this repo because it holds your starter bills).

## Home Screen widget
Tap **Send bills to my calendar**, open `Bills.ics`, **Add All** to a calendar called *Bills*, then add the Calendar widget to your Home Screen.

## Files
| File | What it does |
|---|---|
| `index.html` | The whole app |
| `manifest.webmanifest` | App name, icon, full-screen mode |
| `sw.js` | Lets it open offline |
| `*.png` | App icons |
