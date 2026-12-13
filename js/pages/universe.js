import { lessonFor, rulerPos } from '../logic/universe.js';
import { esc } from '../ui/util.js';

const col = (kind, label, arrow, item) => `<div class="u-card u-${kind}"><div class="label">${arrow} ${label}</div><div class="u-name${item.name.length > 22 ? ' long' : ''}">${esc(item.name)}</div><div class="u-size">${esc(item.size)}</div><div class="u-fact${item.fact.length > 150 ? ' long' : ''}">${esc(item.fact)}</div></div>`;

function ruler(lesson, human) {
  const pct = (l) => (rulerPos(l) * 100).toFixed(2) + '%';
  return `<div class="u-ruler"><i class="u-track"></i><span class="u-end l">smallest</span><span class="u-end r">biggest</span>`
    + `<b class="u-dot s" style="left:${pct(lesson.smaller.log)}"></b><b class="u-dot b" style="left:${pct(lesson.bigger.log)}"></b>`
    + `<b class="u-you" style="left:${pct(human)}"><em>you</em></b></div>`;
}

export function renderUniverse(t, data) {
  const lesson = lessonFor(t.iso, data);
  return `<div class="u-stars"></div><div class="pg u-pg"><div class="u-head"><div><div class="label">Universe University</div><div class="u-title">Lesson ${lesson.day} of ${data.days.length}</div></div><div class="u-hint">One thing bigger than you, one thing smaller</div></div>`
    + `<div class="u-cols">${col('s', 'Smaller than you', '↓', lesson.smaller)}${col('b', 'Bigger than you', '↑', lesson.bigger)}</div>${ruler(lesson, data.human)}</div>`;
}

export default {
  id: 'universe', tab: 'Universe', title: 'Universe University',
  create(ctx) {
    const el = document.createElement('section'); el.className = 'page universe'; el.style.setProperty('--glow', 'rgba(100,181,255,.10)');
    let data = null, key = '';
    fetch('data/universe.json').then((r) => r.json()).then((j) => { data = j; draw(); }).catch(() => {});
    function draw() { if (data) el.innerHTML = renderUniverse(ctx.clock.today(), data); }
    return {
      el, onShow() { draw(); }, onHide() {},
      tick() { const k = ctx.clock.today().iso; if (k !== key) { key = k; draw(); } },
      isStale: () => false,
    };
  },
};
