// Christmas page — shell (M0). Real implementation lands in its milestone.
export default {
  id: 'christmas',
  title: 'Christmas',
  create(ctx) {
    const el = document.createElement('section');
    el.className = 'page';
    el.innerHTML = '<div class="empty">Christmas — coming soon</div>';
    return { el, onShow() {}, onHide() {}, tick() {}, isStale: () => false };
  },
};
