# Family Hub

Fridge-mounted family hub for a Fire HD 10 running Fully Kiosk Browser. Static web app (plain ES modules, no build step) on GitHub Pages; Google Apps Script is the only back end.

Pages: Home, Bins, Weather, Flights overhead, Christmas countdown, Calendar.

## Run
Open `index.html` via any static server (`python3 -m http.server`). Test dates with `?date=2026-12-24&time=09:15`; jump to a page with `?page=weather`.

## Tablet start URL
`https://wattcm-rgb.github.io/familyhub/#key=<HUB_KEY>&api=<Apps Script web app URL>`

No secrets are stored in this repo. Tests: `npm test`.
