// Builds the podcast RSS feed and a simple web player from episodes.json.
// Only episodes whose release date has arrived are listed, so a daily deploy "drips" one new episode each morning.
// Usage: node podcast/build-feed.mjs <outDir> [YYYY-MM-DD override for "today"]
import fs from 'node:fs';
import path from 'node:path';
const BASE = 'https://wattcm-rgb.github.io/FamilyHub/podcast';
const here = path.dirname(new URL(import.meta.url).pathname);
const cfg = JSON.parse(fs.readFileSync(path.join(here, 'episodes.json'), 'utf8'));
const out = process.argv[2] || '_site/podcast';
const today = process.argv[3] || new Date().toISOString().slice(0, 10);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const hms = (sec) => { const m = Math.floor(sec / 60), s = Math.round(sec % 60); return `${m}:${String(s).padStart(2, '0')}`; };

export function released(episodes, start, todayISO) {
  return episodes.map((e) => ({ ...e, date: addDays(start, e.day === 1 ? -1 : e.day - 1) })).filter((e) => e.date <= todayISO);
}
const list = released(cfg.episodes, cfg.start, today).sort((a, b) => b.day - a.day);

const items = list.map((e) => `    <item>
      <title>Day ${e.day}: ${esc(e.title)}</title>
      <description>${esc(e.summary)}</description>
      <pubDate>${new Date(e.date + 'T05:00:00Z').toUTCString()}</pubDate>
      <guid isPermaLink="false">universe-university-day-${e.day}</guid>
      <enclosure url="${BASE}/audio/day${String(e.day).padStart(2, '0')}.mp3" length="${e.bytes}" type="audio/mpeg"/>
      <itunes:duration>${hms(e.seconds)}</itunes:duration>
      <itunes:episode>${e.day}</itunes:episode>
      <itunes:episodeType>full</itunes:episodeType>
    </item>`).join('\n');

const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
  <channel>
    <title>Universe University</title>
    <link>${BASE}/</link>
    <language>en-GB</language>
    <description>A few minutes every morning: one thing bigger than you, one thing smaller, explained in plain English by Fiona and James.</description>
    <itunes:author>Universe University</itunes:author>
    <itunes:explicit>false</itunes:explicit>
    <itunes:type>serial</itunes:type>
    <itunes:category text="Science"/>
    <itunes:image href="${BASE}/cover.png"/>
${items}
  </channel>
</rss>
`;
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'feed.xml'), feed);

const rows = list.map((e) => `<section><h2>Day ${e.day}: ${esc(e.title)}</h2><p>${esc(e.summary)}</p><audio controls preload="none" src="audio/day${String(e.day).padStart(2, '0')}.mp3"></audio></section>`).join('\n');
fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Universe University</title>
<style>:root{color-scheme:dark}body{margin:0;background:#05070d;color:#f5f5f7;font:17px/1.5 system-ui,sans-serif;padding:20px 16px;max-width:640px;margin-inline:auto}h1{font-size:28px;margin:0 0 4px}.sub{color:#9aa0aa;margin:0 0 24px}section{border:1px solid #ffffff1a;border-radius:16px;padding:14px 16px;margin:0 0 14px;background:#ffffff0a}h2{font-size:18px;margin:0 0 6px}p{margin:0 0 10px;color:#c7cbd3}audio{width:100%}a{color:#ffc46b}</style></head><body>
<h1>Universe University</h1><p class="sub">One new episode every morning. Podcast feed: <a href="feed.xml">feed.xml</a></p>
${rows}
</body></html>
`);
console.log(`built ${list.length} episode(s) up to ${today} into ${out}`);
