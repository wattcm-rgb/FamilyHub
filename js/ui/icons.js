// Inline SVG weather icons (viewBox 100x100).
const CLOUD = (fill = '#C9D1D9', dx = 0, dy = 0) => `<g transform="translate(${dx} ${dy})"><circle cx="38" cy="58" r="16" fill="${fill}"/><circle cx="56" cy="50" r="20" fill="${fill}"/><circle cx="74" cy="60" r="14" fill="${fill}"/><rect x="26" y="58" width="58" height="16" rx="8" fill="${fill}"/></g>`;
const SUN = (cx = 50, cy = 50, r = 16) => { let rays = ''; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; rays += `<line x1="${cx + Math.cos(a) * (r + 6)}" y1="${cy + Math.sin(a) * (r + 6)}" x2="${cx + Math.cos(a) * (r + 14)}" y2="${cy + Math.sin(a) * (r + 14)}" stroke="#F5C542" stroke-width="4" stroke-linecap="round"/>`; } return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#F5C542"/>${rays}`; };
const MOON = (cx = 50, cy = 50) => `<path d="M${cx + 10} ${cy - 22}a24 24 0 1 0 14 38a20 20 0 0 1 -14 -38z" fill="#DDE6F5"/>`;
const drops = (n = 3, c = '#5AA9FF') => Array.from({ length: n }, (_, i) => `<line x1="${38 + i * 14}" y1="80" x2="${33 + i * 14}" y2="92" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`).join('');
const flakes = (n = 3) => Array.from({ length: n }, (_, i) => `<circle cx="${38 + i * 14}" cy="${86 + (i % 2) * 4}" r="3.5" fill="#E6EEF5"/>`).join('');

export function icon(cond, isDay = true) {
  const body = {
    Clear: isDay ? SUN() : MOON(),
    PartlyCloudy: (isDay ? SUN(36, 36, 13) : MOON(36, 36)) + CLOUD('#C9D1D9', 4, 6),
    Cloudy: CLOUD('#B0B8C1', -2, 0),
    Fog: CLOUD('#8C949E', 0, -8) + '<g stroke="#8C949E" stroke-width="5" stroke-linecap="round"><line x1="24" y1="76" x2="76" y2="76"/><line x1="32" y1="87" x2="84" y2="87"/></g>',
    Showers: CLOUD('#9AA4AE', 0, -8) + drops(2),
    Rain: CLOUD('#7E8996', 0, -8) + drops(3),
    Sleet: CLOUD('#8A95A1', 0, -8) + `<line x1="40" y1="80" x2="35" y2="92" stroke="#5AA9FF" stroke-width="4" stroke-linecap="round"/><circle cx="58" cy="86" r="3.5" fill="#E6EEF5"/><line x1="72" y1="80" x2="67" y2="92" stroke="#5AA9FF" stroke-width="4" stroke-linecap="round"/>`,
    Snow: CLOUD('#9AA4AE', 0, -8) + flakes(3),
    Thunder: CLOUD('#5F6874', 0, -8) + '<polygon points="54,66 40,86 52,86 46,100 68,78 55,78 62,66" fill="#F5C542"/>',
    Hail: CLOUD('#6F7A87', 0, -8) + '<circle cx="40" cy="86" r="4" fill="#DDF0FF"/><circle cx="54" cy="91" r="4" fill="#DDF0FF"/><circle cx="68" cy="86" r="4" fill="#DDF0FF"/>',
  }[cond] || CLOUD();
  return `<svg viewBox="0 0 100 100" class="wicon">${body}</svg>`;
}
