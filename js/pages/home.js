// Home page — shell (M0). Real implementation lands in its milestone.
export default {
  id: 'home',
  title: 'Home',
  create(ctx) {
    const el = document.createElement('section');
    el.className = 'page';
    el.innerHTML = '<div class="empty">Home — coming soon</div>';
    return { el, onShow() {}, onHide() {}, tick() {}, isStale: () => false };
  },
};
