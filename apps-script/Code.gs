/**
 * Family Hub Mailer - turns emails into Google Calendar events.
 *
 * How it works (every 10 minutes):
 *   - Gmail threads labelled "ToCalendar" -> events go straight onto the "Family" calendar,
 *     and the sender gets a reply listing what was added.
 *   - Gmail threads labelled "School" -> events go onto the "Suggested" calendar for you to approve.
 *   - Processed threads get the "Added" label (or "CalendarError" if something failed).
 *
 * It is also the Family Hub back end (web app): calendar JSON, approve/decline of
 * suggested events, a health check and a small allow-listed relay for the flights page.
 *
 * Setup:
 *   1. script.google.com (signed in as the hub account) -> New project -> paste this file as Code.gs,
 *      and paste appsscript.json over the manifest (Project Settings -> Show "appsscript.json").
 *   2. Project Settings -> Script properties -> add ANTHROPIC_KEY (Claude API key) and HUB_KEY
 *      (any long random string; the same value goes in the tablet start URL).
 *   3. Run setup() once and approve the permissions.
 *   4. Deploy -> New deployment -> Web app -> Execute as: Me, Who has access: Anyone. Copy the URL.
 *   5. Run testParse() to check Claude is reachable and parsing dates properly.
 */

const CONFIG = {
  timezone: 'Europe/London',
  model: 'claude-haiku-5-5',          // cheap and fast; switch to 'claude-sonnet-5-5' if parsing is shaky
  familyCalendar: 'Family',
  suggestedCalendar: 'Suggested',
  labels: {
    toCalendar: 'ToCalendar',
    school: 'School',
    added: 'Added',
    error: 'CalendarError',
  },
  people: ['Chris', 'Heather', 'Lily', 'Alexa', 'Violet'], // used to prefix titles, e.g. "Lily - Dentist"
  groups: ['Alexa & Violet', 'All children'], // one event for several children, e.g. "All children - Non-uniform day"
  maxThreadsPerRun: 10,
  maxBodyChars: 15000,
  defaultEventMinutes: 60,
};

// ---------------------------------------------------------------- setup

function setup() {
  Object.values(CONFIG.labels).forEach(name => getOrCreateLabel_(name));

  [CONFIG.familyCalendar, CONFIG.suggestedCalendar].forEach(name => {
    if (!CalendarApp.getCalendarsByName(name).length) {
      throw new Error('Calendar "' + name + '" not found. Create it in Google Calendar first, then run setup() again.');
    }
  });

  if (!PropertiesService.getScriptProperties().getProperty('ANTHROPIC_KEY')) {
    throw new Error('Add ANTHROPIC_KEY under Project Settings -> Script properties, then run setup() again.');
  }

  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'processInbox')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('processInbox').timeBased().everyMinutes(10).create();

  Logger.log('Setup complete. processInbox will run every 10 minutes.');
}

// ---------------------------------------------------------------- main job

function processInbox() {
  const L = CONFIG.labels;
  // Labelled threads, plus anything in the inbox from a trusted family address (Script Property FAMILY_SENDERS,
  // comma-separated, kept out of the public repo). No Gmail filter needed for the second kind.
  const senders = (PropertiesService.getScriptProperties().getProperty('FAMILY_SENDERS') || '').split(',').map(s => s.trim()).filter(Boolean);
  const bySender = senders.length ? ' OR (in:inbox from:(' + senders.join(' OR ') + '))' : '';
  const query = '(label:' + L.toCalendar + ' OR label:' + L.school + bySender + ') -label:' + L.added + ' -label:' + L.error;
  const threads = GmailApp.search(query, 0, CONFIG.maxThreadsPerRun);
  Logger.log('Found ' + threads.length + ' thread(s) to process: ' + threads.map(t => '"' + t.getFirstMessageSubject() + '"').join(', '));

  threads.forEach(thread => {
    const labelNames = thread.getLabels().map(l => l.getName());
    const isSchool = labelNames.indexOf(L.school) !== -1 && labelNames.indexOf(L.toCalendar) === -1;
    const calendarName = isSchool ? CONFIG.suggestedCalendar : CONFIG.familyCalendar;

    try {
      // Latest message in the thread that the hub didn't send itself (its own summary replies land in the same thread)
      const msgs = thread.getMessages();
      const fromOthers = msgs.filter(m => (m.getPlainBody() || '').indexOf('- Family Hub') === -1);
      const message = (fromOthers.length ? fromOthers : msgs).pop();
      const events = extractEvents_(message, isSchool);
      const created = events.map(e => createEventIfNew_(calendarName, e, message)).filter(Boolean);

      if (!isSchool) replyWithSummary_(message, created, events.length);

      thread.addLabel(getOrCreateLabel_(L.added));
      thread.removeLabel(getOrCreateLabel_(L.toCalendar));
      Logger.log('Processed "' + message.getSubject() + '": ' + created.length + ' event(s) -> ' + calendarName);
    } catch (err) {
      thread.addLabel(getOrCreateLabel_(L.error));
      Logger.log('Failed on "' + thread.getFirstMessageSubject() + '": ' + err);
    }
  });
}

// ---------------------------------------------------------------- Claude

function extractEvents_(message, isSchool) {
  const received = Utilities.formatDate(message.getDate(), CONFIG.timezone, "EEEE d MMMM yyyy, HH:mm");
  const body = (message.getPlainBody() || '').slice(0, CONFIG.maxBodyChars);

  const system = [
    'You extract calendar events from emails for a family in Scotland (timezone ' + CONFIG.timezone + ').',
    'Family members: ' + CONFIG.people.join(', ') + '. Lily is at Lenzie Academy; Alexa and Violet (twins) are at Lenzie Meadow primary.',
    'For something that applies to several children, use one of these group names as the person: "Alexa & Violet" (both twins, e.g. a Lenzie Meadow P6 event) or "All children" (Lily, Alexa and Violet).',
    'Return ONLY a JSON array, no prose. Each item:',
    '{"title": string, "date": "YYYY-MM-DD", "start": "HH:MM" or null, "end": "HH:MM" or null,',
    ' "allDay": boolean, "person": one of the family names, a group name, or null, "location": string or null, "notes": string or null}',
    'Rules:',
    '- Be relaxed about formats: dates and times can be written any informal way ("Mon 7 Dec", "7/12", "Monday 7 December 2026", "9am-3pm", "09:00-15:00"). A list with one event per line is common: return one item per line.',
    '- Person may appear before or after the title ("Alexa - P6 party" or "P6 party (Alexa)"). Put it in the person field, not the title.',
    '- Resolve relative dates ("next Friday", "tomorrow") against the date the email was received.',
    '- If no year is given, use the next occurrence on or after the received date.',
    '- No time given -> allDay true, start and end null.',
    '- Keep titles short (under 40 characters), without the person\'s name (it is added separately).',
    isSchool
      ? '- This is a school email. Include only dated things parents need to act on or attend (events, trips, non-uniform days, deadlines, holidays, in-service days). Skip past dates and general news.'
      : '- The family emailed this to themselves to add to the calendar. Include every date they clearly mean to add.',
    '- If there are no events, return [].',
  ].join('\n');

  const user = 'Received: ' + received + '\nFrom: ' + message.getFrom() + '\nSubject: ' + message.getSubject() + '\n\n' + body;
  const text = callClaude_(system, user);
  let json = text.slice(text.indexOf('['), text.lastIndexOf(']') + 1);
  if (!json && text.indexOf('[') !== -1) {
    // Reply was cut off mid-list: keep every complete item before the break.
    json = text.slice(text.indexOf('['), text.lastIndexOf('}') + 1) + ']';
  }
  const events = JSON.parse(json || '[]');
  Logger.log('Claude returned ' + events.length + ' item(s)');
  return events.filter(e => e && e.title && /^\d{4}-\d{2}-\d{2}$/.test(e.date));
}

function callClaude_(system, user) {
  const key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_KEY');
  const res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify({
      model: CONFIG.model,
      max_tokens: 8000,
      system: system,
      messages: [{ role: 'user', content: user }],
    }),
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() !== 200) {
    throw new Error('Claude API ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 300));
  }
  const data = JSON.parse(res.getContentText());
  return data.content.filter(c => c.type === 'text').map(c => c.text).join('');
}

// ---------------------------------------------------------------- Calendar

function createEventIfNew_(calendarName, e, message) {
  const cal = CalendarApp.getCalendarsByName(calendarName)[0];
  const title = (e.person ? e.person + ' - ' : '') + e.title;
  const day = parseDate_(e.date, '00:00');
  const nextDay = new Date(day.getTime() + 24 * 3600 * 1000);

  // Skip if an event with the same title already exists that day (stops duplicates
  // when the same date arrives in several emails).
  const clash = cal.getEvents(day, nextDay).some(ev => ev.getTitle().toLowerCase() === title.toLowerCase());
  if (clash) return null;

  const description = [
    e.notes || '',
    message ? 'Added from email: "' + message.getSubject() + '" (' + message.getFrom() + ')' : 'Added from the Family Hub',
  ].filter(Boolean).join('\n\n');
  const options = { description: description, location: e.location || '' };

  let created;
  if (e.allDay || !e.start) {
    created = cal.createAllDayEvent(title, day, options);
  } else {
    const start = parseDate_(e.date, e.start);
    const end = e.end ? parseDate_(e.date, e.end) : new Date(start.getTime() + CONFIG.defaultEventMinutes * 60000);
    created = cal.createEvent(title, start, end, options);
  }
  return { title: title, when: describeWhen_(e), id: created.getId() };
}

function parseDate_(ymd, hm) {
  // Builds the date in the script's timezone (set Project Settings -> Time zone to Europe/London).
  const [y, m, d] = ymd.split('-').map(Number);
  const [hh, mm] = hm.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
}

function describeWhen_(e) {
  const d = Utilities.formatDate(parseDate_(e.date, '12:00'), CONFIG.timezone, 'EEE d MMM');
  return e.allDay || !e.start ? d + ' (all day)' : d + ', ' + e.start + (e.end ? '-' + e.end : '');
}

// ---------------------------------------------------------------- Gmail

function replyWithSummary_(message, created, foundCount) {
  let body;
  if (created.length) {
    body = 'Added to the Family calendar:\n\n' + created.map(c => '- ' + c.title + ': ' + c.when).join('\n');
    if (created.length < foundCount) body += '\n\n(' + (foundCount - created.length) + ' already on the calendar, skipped.)';
  } else if (foundCount) {
    body = 'Those dates are already on the Family calendar, so nothing new was added.';
  } else {
    body = 'I couldn\'t find a date in that email. Try something like "Violet swimming gala Sat 17 Jan 9am".';
  }
  message.reply(body + '\n\n- Family Hub');
}

function getOrCreateLabel_(name) {
  return GmailApp.getUserLabelByName(name) || GmailApp.createLabel(name);
}

// ---------------------------------------------------------------- test

function testParse() {
  const fake = {
    getDate: () => new Date(),
    getPlainBody: () => 'Violet swimming gala Sat 17 Jan 9am-12pm at Kirkintilloch pool. Also Lily dentist next Tuesday 4.15pm.',
    getFrom: () => 'Chris',
    getSubject: () => 'Dates',
  };
  Logger.log(JSON.stringify(extractEvents_(fake, false), null, 2));
}


// ================================================================ Web app (Family Hub back end)

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!keyOk_(p.key)) return json_({ error: 'unauthorized' });
  try {
    switch (p.page) {
      case 'health': return json_({ ok: true, time: new Date().toISOString() });
      case 'calendar': return json_(calendarPayload_(p.from, p.to));
      case 'search': return json_(searchPayload_(p.q));
      case 'proxy': return proxy_(p.u);
      default: return json_({ error: 'unknown page' });
    }
  } catch (err) { return json_({ error: String(err) }); }
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ error: 'bad json' }); }
  if (!keyOk_(body.key)) return json_({ error: 'unauthorized' });
  try {
    if (body.action === 'approve') return json_(approve_(body.id));
    if (body.action === 'decline') return json_(decline_(body.id));
    if (body.action === 'create') return json_(createFromHub_(body.event));
    return json_({ error: 'unknown action' });
  } catch (err) { return json_({ error: String(err) }); }
}

function keyOk_(k) {
  const real = String(PropertiesService.getScriptProperties().getProperty('HUB_KEY') || '').trim();
  k = String(k || '').trim();
  if (!real || !k || k.length !== real.length) return false;
  let diff = 0;
  for (let i = 0; i < real.length; i++) diff |= real.charCodeAt(i) ^ k.charCodeAt(i);
  return diff === 0;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Default: start of this month to end of next month. With from/to (yyyy-MM-dd, `to` exclusive, max ~70 days) the hub can page other months. */
function calendarPayload_(fromStr, toStr) {
  const now = new Date();
  let from = new Date(now.getFullYear(), now.getMonth(), 1);
  let to = new Date(now.getFullYear(), now.getMonth() + 2, 1);
  const custom = fromStr && toStr;
  if (custom) {
    from = Utilities.parseDate(String(fromStr), CONFIG.timezone, 'yyyy-MM-dd');
    to = Utilities.parseDate(String(toStr), CONFIG.timezone, 'yyyy-MM-dd');
    if (!(to > from) || to - from > 70 * 86400000) throw new Error('bad range');
  }
  const out = [];
  [['family', CONFIG.familyCalendar], ['suggested', CONFIG.suggestedCalendar]].forEach(pair => {
    const cal = CalendarApp.getCalendarsByName(pair[1])[0];
    if (!cal) return;
    cal.getEvents(from, to).forEach(ev => out.push(eventJson_(ev, pair[0])));
  });
  return custom ? { updated: new Date().toISOString(), events: out } : { updated: new Date().toISOString(), events: out, birthdays: birthdays_() };
}

function eventJson_(ev, calKey) {
  const parsed = splitPerson_(ev.getTitle());
  const allDay = ev.isAllDayEvent();
  return {
    id: ev.getId(), cal: calKey, title: parsed.title, person: parsed.person,
    allDay: allDay,
    start: allDay ? Utilities.formatDate(ev.getAllDayStartDate(), CONFIG.timezone, 'yyyy-MM-dd')
                  : Utilities.formatDate(ev.getStartTime(), CONFIG.timezone, "yyyy-MM-dd'T'HH:mm"),
    end: allDay ? Utilities.formatDate(new Date(ev.getAllDayEndDate().getTime() - 1), CONFIG.timezone, 'yyyy-MM-dd')
                : Utilities.formatDate(ev.getEndTime(), CONFIG.timezone, "yyyy-MM-dd'T'HH:mm"),
    location: ev.getLocation() || '',
  };
}

/** Title/location search of the Family calendar from last month to two years ahead (first 30 matches by date). */
function searchPayload_(q) {
  q = String(q || '').trim().slice(0, 40);
  if (q.length < 2) return { q: q, events: [] };
  const now = new Date();
  const cal = CalendarApp.getCalendarsByName(CONFIG.familyCalendar)[0];
  if (!cal) return { q: q, events: [] };
  const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const to = new Date(now.getFullYear() + 2, now.getMonth(), 1);
  const events = cal.getEvents(from, to, { search: q }).map(ev => eventJson_(ev, 'family'))
    .sort((a, b) => a.start.localeCompare(b.start)).slice(0, 30);
  return { q: q, events: events };
}

/** Birthdays live only in the BIRTHDAYS script property: "Name:MM-DD,Name:MM-DD" (never in the public repo). */
function birthdays_() {
  const raw = PropertiesService.getScriptProperties().getProperty('BIRTHDAYS') || '';
  return raw.split(',').map(s => s.trim()).filter(Boolean).map(s => {
    const m = /^(.+):(\d{2}-\d{2})$/.exec(s);
    return m ? { name: m[1].trim(), md: m[2] } : null;
  }).filter(Boolean);
}

/** Add an event typed in on the tablet. Written to the Family calendar as "<Person> - <title>". */
function createFromHub_(ev) {
  if (!ev || typeof ev !== 'object') throw new Error('missing event');
  const title = String(ev.title || '').trim().slice(0, 60);
  if (!title) throw new Error('title required');
  const person = CONFIG.people.concat(CONFIG.groups, ['Family']).indexOf(ev.person) !== -1 ? ev.person : 'Family';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(ev.date || ''))) throw new Error('bad date');
  const allDay = !!ev.allDay || !ev.start;
  if (!allDay && !/^\d{2}:\d{2}$/.test(ev.start)) throw new Error('bad start time');
  if (!allDay && ev.end && !/^\d{2}:\d{2}$/.test(ev.end)) throw new Error('bad end time');
  if (!allDay && ev.end && ev.end <= ev.start) throw new Error('end must be after start');
  const r = createEventIfNew_(CONFIG.familyCalendar, {
    person: person, title: title, date: ev.date, allDay: allDay,
    start: allDay ? null : ev.start, end: allDay ? null : (ev.end || null),
    location: String(ev.location || '').slice(0, 120),
  }, null);
  return r ? { ok: true, id: r.id, person: person } : { ok: true, id: null, duplicate: true, person: person };
}

function splitPerson_(title) {
  const names = CONFIG.people.concat(CONFIG.groups, ['Family']);
  const m = /^(.+?) - (.+)$/.exec(title);
  if (m && names.indexOf(m[1]) !== -1) return { person: m[1], title: m[2] };
  return { person: null, title: title };
}

function approve_(id) {
  const sug = CalendarApp.getCalendarsByName(CONFIG.suggestedCalendar)[0];
  const fam = CalendarApp.getCalendarsByName(CONFIG.familyCalendar)[0];
  const ev = sug.getEventById(id);
  if (!ev) throw new Error('suggested event not found (already handled?)');
  const opts = { description: ev.getDescription(), location: ev.getLocation() };
  if (ev.isAllDayEvent()) {
    const s = ev.getAllDayStartDate(), e2 = ev.getAllDayEndDate();
    fam.createAllDayEvent(ev.getTitle(), s, e2, opts);
  } else {
    fam.createEvent(ev.getTitle(), ev.getStartTime(), ev.getEndTime(), opts);
  }
  ev.deleteEvent();
  return { ok: true };
}

function decline_(id) {
  const ev = CalendarApp.getCalendarsByName(CONFIG.suggestedCalendar)[0].getEventById(id);
  if (!ev) throw new Error('suggested event not found (already handled?)');
  ev.deleteEvent();
  return { ok: true };
}

/** Relay for browser-blocked flight APIs. Only these hosts are allowed. */
const PROXY_HOSTS = ['opendata.adsb.fi', 'api.adsbdb.com'];
function proxy_(u) {
  const m = /^https:\/\/([^\/?#]+)\//.exec(u || '');
  if (!m || PROXY_HOSTS.indexOf(m[1]) === -1) return json_({ error: 'host not allowed' });
  const res = UrlFetchApp.fetch(u, { muteHttpExceptions: true });
  const text = res.getContentText();
  if (res.getResponseCode() === 404) return json_({ error: 'not found', status: 404 });
  return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON);
}

// ---------------------------------------------------------------- Tidy-up: collapse duplicate child events

/**
 * Pure logic. items: [{ id, person, title, key }] where key is the same for events on the same
 * day/time/place. Returns [{ keep, drop: [ids], person }] for each set that can become one group event:
 * Alexa + Violet -> "Alexa & Violet"; Lily + Alexa + Violet (or a twins event + Lily) -> "All children".
 */
function planCollapse_(items) {
  const buckets = {};
  items.forEach(function (it) {
    const k = it.key + '|' + it.title.toLowerCase();
    (buckets[k] = buckets[k] || []).push(it);
  });
  const plans = [];
  Object.keys(buckets).forEach(function (k) {
    const list = buckets[k], has = {};
    list.forEach(function (it) {
      if (it.person === 'All children') { has.Lily = has.Alexa = has.Violet = true; }
      else if (it.person === 'Alexa & Violet') { has.Alexa = has.Violet = true; }
      else if (it.person) has[it.person] = true;
    });
    const group = has.Lily && has.Alexa && has.Violet ? 'All children' : has.Alexa && has.Violet ? 'Alexa & Violet' : null;
    if (!group) return;
    // Only merge events that are part of the group (leave a Chris or Family event of the same name alone).
    const members = list.filter(function (it) { return ['Lily', 'Alexa', 'Violet', 'Alexa & Violet', 'All children'].indexOf(it.person) !== -1; });
    const covered = group === 'All children' ? 3 : 2;
    // Lily + twins events where Lily's alone is not a group: only collapse when the group is fully covered.
    if (members.length < 2) return;
    const exact = members.filter(function (it) { return it.person === group; });
    const keep = exact.length ? exact[0] : members[0];
    const drop = members.filter(function (it) { return it !== keep; }).map(function (it) { return it.id; });
    if (!drop.length && keep.person === group) return;
    plans.push({ keep: keep.id, drop: drop, person: group, title: keep.title, covered: covered });
  });
  return plans;
}

/** Run this first: it only logs what it WOULD merge. View > Logs (or the Execution log). */
function previewCollapseDuplicates() { collapseDuplicates_(false); }

/** Run this once you are happy with the preview: retitles one event and moves the others to the bin. */
function applyCollapseDuplicates() { collapseDuplicates_(true); }

function collapseDuplicates_(apply) {
  const cal = CalendarApp.getCalendarsByName(CONFIG.familyCalendar)[0];
  const from = new Date(), to = new Date(from.getTime() + 400 * 24 * 3600 * 1000);
  from.setDate(from.getDate() - 30);
  const events = {}, items = [];
  cal.getEvents(from, to).forEach(function (ev) {
    const p = splitPerson_(ev.getTitle());
    if (!p.person) return;
    const allDay = ev.isAllDayEvent();
    const key = (allDay ? 'D' + ev.getAllDayStartDate().getTime() + '-' + ev.getAllDayEndDate().getTime()
                        : 'T' + ev.getStartTime().getTime() + '-' + ev.getEndTime().getTime()) + '|' + (ev.getLocation() || '').toLowerCase();
    events[ev.getId()] = ev;
    items.push({ id: ev.getId(), person: p.person, title: p.title, key: key });
  });
  const plans = planCollapse_(items);
  plans.forEach(function (pl) {
    const keep = events[pl.keep];
    Logger.log((apply ? 'MERGED: ' : 'WOULD MERGE: ') + keep.getTitle() + ' (+' + pl.drop.length + ' duplicate) -> ' + pl.person + ' - ' + pl.title + ' on ' + keep.getStartTime());
    if (!apply) return;
    keep.setTitle(pl.person + ' - ' + pl.title);
    pl.drop.forEach(function (id) { events[id].deleteEvent(); });
  });
  Logger.log(plans.length + ' set(s) ' + (apply ? 'merged' : 'found. Nothing changed; run applyCollapseDuplicates to merge'));
}
