// UI stroke icons (24 viewBox, stroke 2, round caps) and weather icons (64 viewBox).
const P = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  weather: '<path d="M7 18.5a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17 9.4a4.5 4.5 0 0 1 .5 9.1z"/>',
  bins: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/><path d="M10 11v6M14 11v6"/>',
  plane: '<path d="M12 2.5 14 9l7 4.5v2l-7-2-.5 4.5 2 1.5V21l-3.5-1-3.5 1v-1.5l2-1.5-.5-4.5-7 2v-2L10 9z"/>',
  tree: '<path d="M12 3 7 10h3l-4 6h4l-2 3h10l-2-3h4l-4-6h3z"/><path d="M12 19v2.5"/>',
  planet: '<circle cx="12" cy="12" r="4.5"/><path d="M3 17c-1-2.3 3.7-6.2 10-8.7s11-2.3 12-.1c.9 2.2-3.5 5.3-9.3 7.7" transform="translate(-1 .5) scale(.96)"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2H4.5z"/><path d="M10 21h4"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.7 16a5 5 0 0 1 6.6 0"/><circle cx="12" cy="19.2" r=".6" fill="currentColor"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  'chev-l': '<path d="M15 5l-7 7 7 7"/>',
  'chev-r': '<path d="M9 5l7 7-7 7"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="M5 12.5 10 17.5 19 7"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
};
export function ui(name, size = 20) {
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[name] || ''}</svg>`;
}

// Weather icons: cloud #9BA3AD/#AEB4BB, sun #FFD60A, moon #E5E5EA, rain #64B5FF (64 viewBox)
const CLOUD = (a = '#9BA3AD', b = '#AEB4BB', dx = 0, dy = 0) => `<g transform="translate(${dx} ${dy})"><path d="M19 46a10 10 0 0 1-.8-19.97A14 14 0 0 1 45 24a11 11 0 0 1 .5 22z" fill="${b}"/><path d="M14 46a9 9 0 0 1 2-17.8" fill="none"/><path d="M19 46a10 10 0 0 1-.8-19.97A14 14 0 0 1 32 22c-6 2-10 7-10 14 0 3.7 1.3 7 3.4 9.7z" fill="${a}" opacity=".55"/></g>`;
const SUN = (cx = 32, cy = 32, r = 11) => { let rays = ''; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; rays += `<line x1="${cx + Math.cos(a) * (r + 5)}" y1="${cy + Math.sin(a) * (r + 5)}" x2="${cx + Math.cos(a) * (r + 10)}" y2="${cy + Math.sin(a) * (r + 10)}" stroke="#FFD60A" stroke-width="3" stroke-linecap="round"/>`; } return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#FFD60A"/>${rays}`; };
const MOON = (cx = 32, cy = 32) => `<path d="M${cx + 7} ${cy - 16}a17 17 0 1 0 10 27a14 14 0 0 1 -10 -27z" fill="#E5E5EA"/>`;
const drops = (n = 3, y = 50) => Array.from({ length: n }, (_, i) => `<line x1="${22 + i * 10}" y1="${y}" x2="${19 + i * 10}" y2="${y + 9}" stroke="#64B5FF" stroke-width="3" stroke-linecap="round"/>`).join('');
const flakes = (n = 3) => Array.from({ length: n }, (_, i) => `<circle cx="${23 + i * 10}" cy="${53 + (i % 2) * 3}" r="2.6" fill="#E6EEF5"/>`).join('');

export function icon(cond, isDay = true) {
  const body = {
    Clear: isDay ? SUN() : MOON(),
    PartlyCloudy: (isDay ? SUN(24, 24, 9) : MOON(24, 24)) + CLOUD('#9BA3AD', '#AEB4BB', 4, 6),
    Cloudy: CLOUD(),
    Fog: CLOUD('#8A9199', '#9BA3AD', 0, -6) + '<g stroke="#8E8E93" stroke-width="3.5" stroke-linecap="round"><line x1="16" y1="50" x2="48" y2="50"/><line x1="22" y1="57" x2="54" y2="57"/></g>',
    Showers: CLOUD('#8E959D', '#9BA3AD', 0, -8) + drops(2),
    Rain: CLOUD('#7D858E', '#8E959D', 0, -8) + drops(3),
    Sleet: CLOUD('#8A9199', '#9BA3AD', 0, -8) + '<line x1="24" y1="50" x2="21" y2="58" stroke="#64B5FF" stroke-width="3" stroke-linecap="round"/><circle cx="34" cy="55" r="2.6" fill="#E6EEF5"/><line x1="44" y1="50" x2="41" y2="58" stroke="#64B5FF" stroke-width="3" stroke-linecap="round"/>',
    Snow: CLOUD('#8E959D', '#9BA3AD', 0, -8) + flakes(3),
    Thunder: CLOUD('#6B737C', '#7D858E', 0, -8) + '<polygon points="34,44 25,57 32,57 29,64 42,50 35,50 39,44" fill="#FFD60A"/>',
    Hail: CLOUD('#6B737C', '#7D858E', 0, -8) + '<circle cx="24" cy="54" r="2.8" fill="#DDF0FF"/><circle cx="33" cy="58" r="2.8" fill="#DDF0FF"/><circle cx="42" cy="54" r="2.8" fill="#DDF0FF"/>',
  }[cond] || CLOUD();
  return `<svg viewBox="0 0 64 64" class="wicon">${body}</svg>`;
}
