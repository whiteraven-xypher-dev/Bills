# Bills

Luke's bills calendar — a dark dashboard that shows what's due this week, before payday, and by account, with a month calendar, paid tick-offs, and calendar alerts.

## Live app
Once GitHub Pages is on: `https://whiteraven-xypher-dev.github.io/bills/`

## Install on your phone
- **iPhone:** open the link in Safari → Share → **Add to Home Screen**.
- **Android:** open it in Chrome → ⋮ → **Install app** / **Add to Home screen**.

## Move your bills in
1. In the Claude version of the app, scroll to **Backup** → **Export backup**.
2. In this app, **Backup** → **Import backup** and pick that file.

Bills are saved on the phone itself (nothing personal is stored in this repo). Export a backup now and then.

## Home Screen widget
Tap **Send bills to my calendar**, open `Bills.ics`, **Add All** to a calendar called *Bills*, then add the Calendar widget to your Home Screen.

## Files
| File | What it does |
|---|---|
| `index.html` | The whole app |
| `manifest.webmanifest` | App name, icon, full-screen mode |
| `sw.js` | Lets it open offline |
| `*.png` | App icons |
