# Family Hub redesign: Direction A "Obsidian" — build spec

Source of truth for the look: the design canvas (owner-private link held by Chris; ask him if
you can't open it). Artboards: Home, Bins, Weather, Overhead, Calendar, Christmas, Night.
Match it closely. Landscape only, 1280×800 CSS px.

The radar maths is DONE and tested: `js/logic/radar.js` (+ `tests/radar.test.js`). Do not
rewrite it; render what `buildRadar()` returns.

Workflow: one milestone per commit straight to `main`, `node --test tests/*.test.js` green,
screenshot each page at 1280×800 with mocked data (Playwright) before pushing.
Milestone order: tokens + shell + dock → Home → Bins → Weather → Overhead → Calendar →
Christmas → Night.

## 1. Tokens (replace css/tokens.css)

| Token | Value |
|---|---|
| --bg | #08080A (Christmas #050907, Night #000) |
| --text / --text-2 / --text-3 / --text-4 | #F5F5F7 / #AEAEB2 / #8E8E93 (labels) / #636366 (faint) |
| --card-bg / --card-line | rgba(255,255,255,.045) / rgba(255,255,255,.07) |
| --radius-card / --radius-sm | 28px / 22px; pills 999px |
| --accent | #FFC46B (amber: advice, reminders, flight highlight) |
| --rain | #64B5FF |
| --live | #30D158 (sync dot); stale #FF9F0A |
| People | Chris #0A84FF, Heather #40C8E0, Lily #BF5AF2, Alexa #FF375F, Violet #FF9F0A, Family #FFD60A |

Type: Inter, SELF-HOSTED in `assets/fonts/` (woff2, weights 200 300 400 500 600 700 800,
latin subset). `font-variant-numeric: tabular-nums` on all numbers.
Label style: 13px / 600 / letter-spacing .16em / uppercase / --text-3.
Big numerals: weight 200, negative letter-spacing (about -0.05em).

Page glow: one absolutely positioned radial gradient top-left (760px circle at -220,-260).
Colour per page: home amber .10, bins/weather blue .10–.12, overhead green .08, calendar
pink .07, christmas gold .10.

NO `backdrop-filter` anywhere (slow on the Fire WebView).

## 2. Shell (index.html, css/app.css, js/app.js)

- Remove the top header/tabs.
- Top-right status cluster (absolute, top 30 right 40): on Home, sync dot + "Synced N min ago";
  on other pages, small clock + wifi icon. Stale: dot turns amber-orange and text reads
  "Offline · last update HH:MM".
- Bottom dock: centred, bottom 22px, pill bg rgba(28,28,32,.82), 1px line, radius 26,
  padding 6, buttons 52px tall, radius 20, icon 20px + label 15px.
  Active: bg rgba(255,255,255,.12), text #F5F5F7 / 600. Others #8E8E93 / 500.
  Tabs: Home, Calendar, Weather, Bins, Overhead, Christmas (Christmas only in season).
  Keep the `data-go` tap handling and swipe (current handlers work; keep `touch-action: pan-y`).
- Keep all content above 714px (the dock's top edge).
- Page transition: fade 300ms + scale .985→1 on the incoming page.
- Icons: one module `js/ui/icons.js` with stroke SVG strings (24 viewBox, stroke 2, round caps).
  Weather icons redrawn per the canvas (cloud #9BA3AD/#AEB4BB, sun #FFD60A, moon #E5E5EA,
  rain strokes #64B5FF), 64 viewBox.

## 3. Bin labels and assets

Assets: `assets/bins/{grey,green,blue,orange,food}.svg` from Chris's vectors
(grey key = the black bin; food = the grey caddy). Strip `<metadata>`, run svgo, target < 40 KB each.

| key | label |
|---|---|
| grey | General |
| green | Garden |
| blue | Paper |
| orange | Other Recycling |
| food | Food Waste |

Put this map in `binName` in `js/logic/binsSchedule.js` and update tests.
Height ratio: food caddy about 0.55 of a bin's height.

## 4. Screens

### Home
Grid: left 430px column, right fills, gap 28.

Left: greeting label (GOOD MORNING before 12, GOOD AFTERNOON before 18, else GOOD EVENING),
clock 156px / 200, date 26px --text-2, weather card at the bottom (icon 64, temp 64px / 300,
condition, H/L, divider, advice 24px / 600 amber, "Feels like N°").

Right: agenda card spanning both columns: "Today" + "N events · M to review". Rows have a 40px
initial avatar in the person's colour. The NEXT upcoming event today gets a tinted row (person
colour at 12%) and "IN N MIN" (under 60 min) or "IN Nh". Then a TOMORROW label and up to 2 dot
rows. Max 3 today rows, then "+N more". Empty: "Nothing on today".

Bottom row (236px tall):
- Bins card: label, day name, labels joined ("Paper, Other Recycling and Food Waste"),
  "In N days · put out <previous day> night"; bin images overlapped bottom-right.
- Stack of two small cards:
  - Overhead: logo 48 + "LHR → GLA" + "BA1456 · 2,740 m · descending",
    or "Quiet skies" + "No aircraft within 8 miles".
  - Countdown: 15 Sep–26 Dec = Christmas (green/red tinted card, number + "sleeps to Christmas").
    Otherwise the next birthday (see §5): days + "days until <Name>’s birthday"; on the day
    "Happy birthday, <Name>!" tinted in that person's colour. Same-date names joined with "&".

### Bins
Left: NEXT COLLECTION label, day 92px / 700, "9 December · in 4 days" 26px, amber reminder pill
"Out by Tuesday night" (bell icon), short footnote.
Right: a figure per bin (bins 280px tall, caddy 150px) with a soft elliptical floor shadow and
the label as caption.
Bottom: COMING UP, the next 4 collections as cards (mini overlapped images + "Wed 16 Dec" + labels).
States: TODAY → day text "Today" in amber, pill "Collection today". TOMORROW → "Tomorrow",
pill "Put them out tonight".

### Weather
Data: add `temperature_2m` to the hourly params; keep forecast_days=2.
Left: LENZIE · NOW label, temp 200px / 200, icon 84, condition 26px,
"Feels like · H · L · Wind" 17px, advice 34px / 700 amber.
Right card NEXT 12 HOURS: SVG chart about 640×180: rain bars (18px wide, rx 5, #64B5FF,
opacity .25 + p/200, height proportional to p) + temperature polyline amber 3px; label every
2nd point "N°"; x labels "Now" then hours. Scale temperature to the min/max of the 12 values
with padding (do not hard-code the range).
Bottom row: Morning / Afternoon / Evening / Night cards (past = opacity .38, current = amber
border + NOW tag) + a dashed tomorrow card (weekday, icon, condition, max/min).

### Overhead
Left card 500×610 with the radar; details in the right column.
- Keep the FULL adsb.fi `ac` list, not just the closest. Per poll:
  `const r = buildRadar(json.ac, { home: HOME, radiusNm: RADIUS_NM, sizePx: 200, now: Date.now(), trails })`
  with one long-lived `trails = new TrailStore()` per page instance.
- SVG viewBox "-230 -230 460 470". Rings from `rings(RADIUS_NM, 200)` (outer stroke alpha .14,
  inner .09); N/E/S/W labels; ring labels at 4 mi and 8 mi. Sweep wedge (green gradient)
  rotating slowly (CSS, 6s linear infinite; paused in Night mode).
- For each of `r.planes` (already sorted far→near so the closest paints on top):
  - non-closest: 4px grey dot at (x, y);
  - closest: trail points with each point's `opacity`; dashed amber line (alpha .35) to `ahead`;
    halo circle r22 amber alpha .16; plane path at `translate(x y) rotate(rot)` (if `rot` is
    null draw an amber dot). Plane path, pointing up in a ±16 box:
    `M0 -14 L3 -4 L13 2 L13 5 L3 2 L2 9 L6 12 L6 14 L0 12.5 L-6 14 L-6 12 L-2 9 L-3 2 L-13 5 L-13 2 L-3 -4 Z`
- Home marker: white dot r7 + ring r14 (alpha .35).
- Card header: OVERHEAD + "N aircraft in range" (`r.count`).
- Right column for `r.closest`: logo 64 + airline 30px / 700 + "callsign · type · registration";
  route codes 72px / 700 + city names; progress line (existing `routeProgress`) with plane glyph;
  amber status line `flightPhase({ vrMps, altM }, route) + ' · ' + distanceLabel(distNm)`;
  2×2 tiles: Altitude (m), Speed (km/h), Heading ("95°" + cardinal), Vertical (m/s, real minus sign).
- No route: hide codes/progress, show the callsign large. Empty sky: radar still drawn; right
  column "Quiet skies" + "No aircraft within 8 miles" + last check time.

### Calendar
Header "December" 40px / 700 + year 40px / 300 #636366. Person chips (tap to toggle a filter,
in-memory). Mon-first grid, 5–6 rows × 92px. Today: red #FF453A filled circle behind the
number + subtle cell highlight. Event pills 20px (person colour at 22% + dot); suggested =
dashed border in the person's colour. Multi-day all-day events as continuous bars (rounded only
at start/end and week edges; label on the first cell of each week). Max 2 pills, then "+N".
Right 330px: "New event" white pill button (opens the add-event sheet, §4b); selected-day card
(default today; tap a day to select) with 4px colour-rule rows; review card for suggested events
from school email, one at a time ("1 of N"), pink tint, Dismiss / Add to calendar
(existing approve/decline POST).

### Christmas
Background #050907. Lights SVG across the top (wire #2C3A30; bulbs red/gold/green/blue with r22
halos; staggered opacity twinkle). A few faint snow dots.
Left: THE COUNTDOWN label, number 300px / 200 with gold vertical gradient text
(#FFF6D6 → #FFD60A → #E0A800), "sleeps until Christmas" 30px; in December 24 advent dots
(done = gold, today = white) + "Advent day N of 24"; before December "N weeks to go" instead.
Right: card TODAY’S CRACKER (or CHRISTMAS FACT), setup 36px / 600, dashed "Tap to pull the
cracker" that reveals the punchline (scale/opacity 250ms). 25th "Merry Christmas!", 26th Boxing Day.

### Night (22:00–06:30, after 1 h idle; a tap wakes)
Pure black. Clock 240px / 200 #6B4A26; date + temperature line #4A3A2A; tomorrow's first event
with bell icon #5A4630; footer "TAP TO WAKE · SCREEN DIMS UNTIL 06:30" #3A3A3C.
Replaces the current #standby overlay.

## 4b. Add event from the tablet (replaces the disabled "New event" button)

Enable the Calendar page's "New event" button; also show a round "+" button on Home's agenda card.
Opens a full-screen sheet (same card style, slides up 250ms, dims the page behind):
- **Who** (required): six large chips in the person colours, Chris, Heather, Lily, Alexa,
  Violet and Family; single choice, Family selected by default. The sheet's accent colour
  follows the chosen person.
- **What**: text field (title, max 60 chars), autofocus.
- **When**: date picker as a horizontal strip of the next 14 days ("Today", "Tomorrow",
  then "Mon 8"...) plus a "Pick date" native `<input type="date">`; an All day toggle (default
  on); when off, start time chips in 15-min steps via native `<input type="time">` and a
  duration choice (30 min, 1 h, 2 h, custom end).
- **Where** (optional) text field.
- Save (person colour, 52px) and Cancel. Touch targets at least 52px for the fridge.
- Saving: POST text/plain `{ key, action: "create", event: { person, title, date, start|null,
  end|null, allDay, location } }`. Apps Script `doPost` gains `create`: writes to the Family
  calendar with title `"<Person> - <title>"` (Family events keep "Family - " so colour parsing
  works), reusing `createEventIfNew_`. Returns `{ ok, id }`. On success, close the sheet, show a
  2s toast "Added to the calendar" and refresh the calendar source; on failure keep the sheet
  open with an inline error and a Retry button.
- Colour coding everywhere comes from the person prefix in the title (existing `splitPerson_`),
  so events added from the tablet, by email or by hand in Google Calendar all colour the same way.
- Tests: payload builder and validation (title required, end after start).
- Remind Chris to re-paste Code.gs and redeploy a new version afterwards (same as for birthdays).

## 5. Birthdays (private: NEVER in this public repo)

The dates live only in Apps Script. Add Script Property `BIRTHDAYS` in the form
`Name:MM-DD,Name:MM-DD,...` (Chris will enter the real values himself; do not write them in
code, tests, docs or commit messages). `page=calendar` JSON gains `birthdays: [{ name, md }]`
parsed from that property (no years).
Client: `js/logic/birthdays.js` → `nextBirthday(list, todayISO)` returns
`{ names: [...], md, days }` (days 0 = today; wraps to next year; 29 Feb uses 28 Feb in non-leap
years). Unit-test with made-up names and dates. Afterwards tell Chris to re-paste Code.gs,
redeploy (Manage deployments → edit → new version) and add the property.

## 6. Acceptance

- All tests pass; new tests for bin labels, birthdays, and weather chart scaling.
- Each page screenshot at 1280×800 matches the canvas in layout, sizes and colours.
- Nothing overlaps the dock; no horizontal scroll; no console errors.
- Every page handles loading, empty and stale data.
- No backdrop-filter; at most 2 animations running at once; sweep/twinkle paused in Night mode.
