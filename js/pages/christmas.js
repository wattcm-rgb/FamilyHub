import { sleepsUntil, entryFor } from '../logic/christmas.js';
import { esc, onTap } from '../ui/util.js';

const BULBS = ['#FF453A', '#FFD60A', '#30D158', '#64B5FF'];

export function lightsSvg() {
  const n = 14, step = 76, x0 = 22;
  let wire = `M${x0} 12`, bulbs = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + i * step;
    if (i > 0) wire += ` Q${x - step / 2} 34 ${x} 12`;
    const c = BULBS[i % 4];
    bulbs += `<g class="${i % 2 ? 'tw-b' : 'tw-a'}"><circle cx="${x}" cy="30" r="22" fill="${c}" opacity=".16"/><rect x="${x - 3}" y="12" width="6" height="7" rx="1.5" fill="#2C3A30"/><ellipse cx="${x}" cy="27" rx="7" ry="10" fill="${c}"/></g>`;
  }
  return `<svg class="x-lights" viewBox="0 0 1100 64" width="1100" height="64"><path d="${wire}" fill="none" stroke="#2C3A30" stroke-width="2.5"/>${bulbs}</svg>`;
}
const SNOW = [[90, 140, 2], [240, 220, 1.5], [420, 120, 2], [610, 260, 1.5], [800, 160, 2], [980, 230, 1.5], [1150, 130, 2], [150, 420, 1.5], [1100, 400, 2], [700, 90, 1.5]]
  .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".18"/>`).join('');

export function renderChristmas(t, data, revealed) {
  const s = sleepsUntil(t.iso);
  const entry = data ? entryFor(s, data) : null;
  const dec = t.month === 12 && t.day <= 24;
  let sub = '';
  if (s > 0 && dec) {
    const dots = Array.from({ length: 24 }, (_, i) => `<i class="${i + 1 < t.day ? 'done' : i + 1 === t.day ? 'now' : ''}"></i>`).join('');
    sub = `<div class="x-adv">${dots}</div><div class="x-advl">Advent day ${t.day} of 24</div>`;
  } else if (s > 0) {
    const w = Math.max(1, Math.round(s / 7));
    sub = `<div class="x-advl">${w} week${w === 1 ? '' : 's'} to go</div>`;
  }
  const big = s > 0 ? `<div class="x-num${s >= 100 ? ' three' : ''}">${s}</div><div class="x-label">${s === 1 ? 'sleep' : 'sleeps'} until Christmas</div>` : `<div class="x-num txt">${s === 0 ? 'Merry Christmas!' : 'Boxing Day'}</div>`;
  let card = '';
  if (entry?.kind === 'special') card = `<div class="x-card x-sp"><div class="x-special">${esc(entry.text)}</div></div>`;
  else if (entry?.kind === 'joke') card = `<div class="x-card"><div class="label">Today’s cracker</div><div class="x-text">${esc(entry.text)}</div><div class="x-pull${revealed ? ' rev' : ''}" data-pull><span class="x-tap">Tap to pull the cracker</span><span class="x-punch">${esc(entry.punchline)}</span></div></div>`;
  else if (entry) card = `<div class="x-card"><div class="label">Christmas fact</div><div class="x-text">${esc(entry.text)}</div></div>`;
  return `<div class="x-bg">${lightsSvg()}<svg class="x-snow" viewBox="0 0 1280 800" width="1280" height="800">${SNOW}</svg></div><div class="pg x-pg"><div class="x-left"><div class="label">The countdown</div>${big}${sub}</div>${card}</div>`;
}

export default {
  id: 'christmas', tab: 'Christmas', title: 'Christmas',
  create(ctx) {
    const el = document.createElement('section'); el.className = 'page xmas'; el.style.setProperty('--glow', 'rgba(255,214,10,.10)');
    let data = null, revealed = false, key = '';
    fetch('data/christmas.json').then((r) => r.json()).then((j) => { data = j; draw(); }).catch(() => {});
    function draw() { if (data) el.innerHTML = renderChristmas(ctx.clock.today(), data, revealed); }
    onTap(el, (e) => { const p = e.target.closest('[data-pull]'); if (p) { revealed = true; p.classList.add('rev'); } });
    return {
      el, onShow() { revealed = false; draw(); }, onHide() { revealed = false; },
      tick() { const k = ctx.clock.today().iso; if (k !== key) { key = k; revealed = false; draw(); } },
      isStale: () => false,
    };
  },
};
