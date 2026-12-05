import { sleepsUntil, entryFor } from '../logic/christmas.js';

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const BULBS = ['#FF5A4A', '#4ADE80', '#F5C542', '#7FC4FF'];

export function renderChristmas(sleeps, entry, revealed) {
  const big = sleeps > 0 ? String(sleeps) : '';
  const label = sleeps > 0 ? (sleeps === 1 ? 'sleep until Christmas' : 'sleeps until Christmas') : '';
  const lights = Array.from({ length: 14 }, (_, i) => `<i style="background:${BULBS[i % 4]};animation-delay:${(i * 0.37) % 2}s"></i>`).join('');
  let card = '';
  if (entry) {
    if (entry.kind === 'special') card = `<div class="x-card"><div class="x-special">${esc(entry.text)}</div></div>`;
    else card = `<div class="x-card"><div class="x-tag ${entry.kind}">${entry.kind === 'joke' ? 'Cracker joke' : 'Christmas fact'}</div><div class="x-text">${esc(entry.text)}</div>${entry.kind === 'joke' ? `<div class="x-punch ${revealed ? 'show' : ''}">${revealed ? esc(entry.punchline) : 'Tap to reveal…'}</div>` : ''}</div>`;
  }
  return `<div class="x-lights">${lights}</div><div class="x-wrap"><div class="x-left"><div class="x-tree">🎄</div>${big ? `<div class="x-num">${big}</div><div class="x-label">${label}</div>` : ''}</div>${card}</div>`;
}

export default {
  id: 'christmas', tab: 'Christmas', title: 'Christmas',
  create(ctx) {
    const el = document.createElement('section'); el.className = 'page';
    let data = null, revealed = false, key = '';
    fetch('data/christmas.json').then((r) => r.json()).then((j) => { data = j; draw(); }).catch(() => {});
    function draw() {
      if (!data) return;
      const s = sleepsUntil(ctx.clock.today().iso);
      el.innerHTML = renderChristmas(s, entryFor(s, data), revealed);
    }
    el.addEventListener('click', () => { revealed = true; draw(); });
    return {
      el, onShow() { revealed = false; draw(); }, onHide() { revealed = false; },
      tick() { const k = ctx.clock.today().iso; if (k !== key) { key = k; revealed = false; draw(); } },
      isStale: () => false,
    };
  },
};
