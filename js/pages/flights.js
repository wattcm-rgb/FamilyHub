// Flights page — shell (M0). Real implementation lands in its milestone.
export default {
  id: 'flights',
  title: 'Flights',
  create(ctx) {
    const el = document.createElement('section');
    el.className = 'page';
    el.innerHTML = '<div class="empty">Flights — coming soon</div>';
    return { el, onShow() {}, onHide() {}, tick() {}, isStale: () => false };
  },
};
