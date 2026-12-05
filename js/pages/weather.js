// Weather page — shell (M0). Real implementation lands in its milestone.
export default {
  id: 'weather',
  title: 'Weather',
  create(ctx) {
    const el = document.createElement('section');
    el.className = 'page';
    el.innerHTML = '<div class="empty">Weather — coming soon</div>';
    return { el, onShow() {}, onHide() {}, tick() {}, isStale: () => false };
  },
};
