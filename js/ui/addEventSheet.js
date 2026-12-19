import { WHO_ORDER, DURATIONS, nextDays, buildEvent, createPayload } from '../logic/addEvent.js';
import { personColour } from '../logic/calendar.js';
import { esc, tint, onTap } from './util.js';
import { ui } from './icons.js';

/** Full-screen "New event" sheet. Writes via the hub (Apps Script `create`), colour-coded by person. */
export function openAddEvent(ctx) {
  if (ctx.sheetOpen) return;
  ctx.sheetOpen = true;
  const t = ctx.clock.today();
  const form = { person: 'Family', title: '', date: t.iso, allDay: true, start: '09:00', dur: 60, custom: false, end: '10:00', location: '' };
  const days = nextDays(t.iso, 14);
  const root = ctx.sheetRoot;
  const accent = () => personColour(form.person);

  root.innerHTML = `<div class="sh-dim"></div><div class="sh-panel" role="dialog" aria-label="New event">
    <div class="sh-top"><div class="sh-h">New event</div><button class="sh-x" data-x aria-label="Close">${ui('x', 26)}</button></div>
    <div class="sh-body">
      <div class="sh-sec"><div class="label">Who</div><div class="sh-chips" id="sh-who">${WHO_ORDER.map((p) => `<button class="sh-chip" data-person="${esc(p)}"><i style="background:${personColour(p)}"></i>${esc(p)}</button>`).join('')}</div></div>
      <div class="sh-sec"><div class="label">What</div><input id="sh-title" class="sh-in" type="text" maxlength="60" placeholder="e.g. Swimming gala" autocomplete="off"></div>
      <div class="sh-sec"><div class="label">When</div>
        <div class="sh-days" id="sh-days">${days.map((d) => `<button class="sh-day" data-date="${d.iso}">${d.label}</button>`).join('')}<label class="sh-day pick" id="sh-pick"><span id="sh-picktxt">Pick date</span><input id="sh-date" type="date" min="${t.iso}"></label></div>
        <div class="sh-row"><button class="sh-tog" data-allday><i></i><span>All day</span></button>
          <div class="sh-times" id="sh-times"><input id="sh-start" class="sh-in sm" type="time" step="900" value="${form.start}"><span class="sh-for">for</span>${DURATIONS.map((d) => `<button class="sh-dur" data-dur="${d.min}">${d.label}</button>`).join('')}<button class="sh-dur" data-dur="custom">Custom</button><input id="sh-end" class="sh-in sm" type="time" step="900" value="${form.end}"></div></div></div>
      <div class="sh-sec"><div class="label">Where <em>(optional)</em></div><input id="sh-loc" class="sh-in" type="text" maxlength="120" placeholder="e.g. Lenzie Academy" autocomplete="off"></div>
    </div>
    <div class="sh-foot"><div class="sh-err" id="sh-err"></div><button class="sh-cancel" data-x>Cancel</button><button class="sh-save" id="sh-save" data-save>Save</button></div></div>`;
  root.classList.add('open');

  const $ = (s) => root.querySelector(s);
  const paint = () => {
    const c = accent();
    root.querySelectorAll('[data-person]').forEach((b) => { const on = b.dataset.person === form.person; const pc = personColour(b.dataset.person); b.classList.toggle('on', on); b.style.background = on ? tint(pc, 0.25) : ''; b.style.borderColor = on ? pc : ''; });
    root.querySelectorAll('[data-date]').forEach((b) => { const on = b.dataset.date === form.date; b.classList.toggle('on', on); b.style.background = on ? tint(c, 0.25) : ''; b.style.borderColor = on ? c : ''; });
    const inStrip = days.some((d) => d.iso === form.date);
    $('#sh-pick').classList.toggle('on', !inStrip); $('#sh-pick').style.background = !inStrip ? tint(c, 0.25) : ''; $('#sh-pick').style.borderColor = !inStrip ? c : '';
    $('#sh-picktxt').textContent = inStrip ? 'Pick date' : new Date(form.date + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
    $('[data-allday]').classList.toggle('on', form.allDay); $('[data-allday] i').style.background = form.allDay ? c : '';
    $('#sh-times').style.display = form.allDay ? 'none' : 'flex';
    root.querySelectorAll('[data-dur]').forEach((b) => { const on = b.dataset.dur === 'custom' ? form.custom : (!form.custom && +b.dataset.dur === form.dur); b.classList.toggle('on', on); b.style.background = on ? tint(c, 0.25) : ''; b.style.borderColor = on ? c : ''; });
    $('#sh-end').style.display = form.custom ? 'block' : 'none';
    $('#sh-save').style.background = c; $('#sh-save').style.color = ['Family', 'Violet', 'Heather', 'Alexa & Violet', 'All children'].includes(form.person) ? '#08080A' : '#fff';
  };
  const close = () => { root.classList.remove('open'); root.innerHTML = ''; ctx.sheetOpen = false; };
  let saving = false;
  async function save() {
    if (saving) return;
    const r = buildEvent(form); const err = $('#sh-err');
    if (r.error) { err.textContent = r.error; return; }
    err.textContent = ''; saving = true; const btn = $('#sh-save'); btn.textContent = 'Saving…'; btn.disabled = true;
    try {
      if (!ctx.cfg.api || !ctx.cfg.key) throw new Error('Hub not connected');
      const res = await fetch(ctx.cfg.api, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(createPayload(ctx.cfg.key, r.event)) });
      const j = await res.json(); if (j.error) throw new Error(j.error);
      close(); ctx.toast?.(j.person && j.person !== r.event.person ? `Saved as ${j.person} (hub script needs updating)` : j.duplicate ? 'Already on the calendar' : 'Added to the calendar'); ctx.refreshCalendar?.();
    } catch (e) { err.textContent = `Couldn’t save: ${esc(e.message || 'network problem')}`; btn.textContent = 'Retry'; btn.disabled = false; }
    saving = false;
  }
  onTap(root, (e) => {
    const el = e.target;
    if (el.closest('[data-x]') || el.classList.contains('sh-dim')) return close();
    const p = el.closest('[data-person]'); if (p) { form.person = p.dataset.person; paint(); return; }
    const d = el.closest('[data-date]'); if (d) { form.date = d.dataset.date; paint(); return; }
    if (el.closest('[data-allday]')) { form.allDay = !form.allDay; paint(); return; }
    const du = el.closest('[data-dur]'); if (du) { if (du.dataset.dur === 'custom') form.custom = true; else { form.custom = false; form.dur = +du.dataset.dur; } paint(); return; }
    if (el.closest('[data-save]')) save();
  });
  $('#sh-title').addEventListener('input', (e) => { form.title = e.target.value; });
  $('#sh-loc').addEventListener('input', (e) => { form.location = e.target.value; });
  $('#sh-start').addEventListener('input', (e) => { form.start = e.target.value; });
  $('#sh-end').addEventListener('input', (e) => { form.end = e.target.value; });
  $('#sh-date').addEventListener('input', (e) => { if (e.target.value) { form.date = e.target.value; paint(); } });
  paint();
  setTimeout(() => $('#sh-title')?.focus(), 280);
}
