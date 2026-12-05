// Bin artwork (assets/bins/*.svg). The food caddy is drawn at about 0.55 of a bin's height.
const KNOWN = ['grey', 'green', 'blue', 'orange', 'food'];
export const CADDY_RATIO = 0.55;
export function binImg(key, binHeight) {
  const k = KNOWN.includes(key) ? key : 'grey';
  const h = Math.round(k === 'food' ? binHeight * CADDY_RATIO : binHeight);
  return `<img class="bin-img" src="assets/bins/${k}.svg" alt="" style="height:${h}px">`;
}
