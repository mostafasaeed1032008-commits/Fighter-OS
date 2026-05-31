/**
 * ui.js
 * ─────────────────────────────────────────────────────────────
 * Fighter OS — UI Layer
 *
 * Owns:
 *   • Toast notifications
 *   • Exercise detail modal
 *   • Preset modal
 *   • Points badge updates
 *   • Workout page partial refresh helpers
 *   • Mobile sidebar toggle
 *   • Global event listeners (keyboard, overlay clicks)
 *
 * This is the only module that directly manipulates the DOM
 * outside of rendering HTML strings.
 *
 * Depends on: App, Builder, Workouts, Media, Storage
 */

const UI = (() => {

  // ── Init ───────────────────────────────────────────────────

  function init() {
    _bindNavItems();
    _bindGlobalEvents();
    updateBadge();
  }

  function _bindNavItems() {
    document.querySelectorAll('.nav-item[data-page]').forEach(el => {
      el.addEventListener('click', () => App.navigate(el.dataset.page));
    });
  }

  function _bindGlobalEvents() {
    // Close exercise modal on overlay click
    document.getElementById('ex-modal')?.addEventListener('click', e => {
      if (e.target === document.getElementById('ex-modal')) closeModal();
    });

    // Close lightbox on click
    document.getElementById('lightbox')?.addEventListener('click', () => {
      Media.closeLightbox();
    });

    // Keyboard: Escape closes modals
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        closeModal();
        Media.closeLightbox();
        closePresetModal();
      }
    });

    // Mobile hamburger
    document.getElementById('hamburger-btn')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.toggle('open');
    });
  }

  // ── Points Badge ───────────────────────────────────────────

  function updateBadge() {
    const el = document.getElementById('total-pts-badge');
    if (el) el.textContent = Storage.getTotalPoints().toLocaleString() + ' PTS';
  }

  // ── Toast ──────────────────────────────────────────────────

  let _toastTimer = null;

  function showToast(message, type = 'success') {
    const toast   = document.getElementById('toast');
    const icon    = document.getElementById('toast-icon');
    const msgEl   = document.getElementById('toast-msg');
    if (!toast || !icon || !msgEl) return;

    icon.className = `toast-icon ${type}`;
    icon.textContent = type === 'success' ? '✓' : '!';
    msgEl.textContent = message;
    toast.classList.add('show');

    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
  }

  // ── Exercise Detail Modal ──────────────────────────────────

  function openExerciseModal(exId) {
    const ex = App.getExerciseById(exId);
    if (!ex) return;

    // Header
    document.getElementById('m-bank-cat').textContent = `${ex.bank} › ${ex.category}`;
    document.getElementById('m-name').textContent = ex.name;

    // Meta row
    const metaEl = document.getElementById('m-meta');
    const dots = Array.from({ length: 5 }, (_, i) =>
      `<div class="ex-diff-dot ${i < ex.difficulty ? 'on' : ''}" style="width:8px;height:8px"></div>`
    ).join('');

    metaEl.innerHTML = `
      <div style="display:flex;gap:3px;align-items:center">${dots}</div>
      <span style="font-size:12px;color:var(--text3)">Difficulty ${ex.difficulty}/5</span>
      <span style="font-family:var(--font-mono);font-size:13px;color:var(--gold);
        background:rgba(240,180,41,.1);padding:3px 10px;border-radius:4px">+${ex.basePoints} pts</span>
      ${(ex.sports || []).map(s => `<span class="sport-tag">${s}</span>`).join('')}
    `;

    // Body
    document.getElementById('m-body').innerHTML = Builder.renderExerciseModalBody(ex);

    // Show
    document.getElementById('ex-modal').classList.add('open');
  }

  function closeModal() {
    document.getElementById('ex-modal')?.classList.remove('open');
  }

  // ── Preset Modal ───────────────────────────────────────────

  function showPresetModal() {
    const presets = App.getPresets();
    if (!presets.length) { showToast('No presets available', 'error'); return; }

    const overlay = document.getElementById('preset-modal');
    const body    = document.getElementById('preset-modal-body');
    if (!overlay || !body) return;

    body.innerHTML = presets.map(p => `
      <div class="card" style="margin-bottom:10px;cursor:pointer"
        onclick="UI.loadPreset('${p.id}')">
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div>
            <div style="font-size:14px;font-weight:600;margin-bottom:4px">${p.name}</div>
            <div style="font-size:12px;color:var(--text2)">${p.description}</div>
            <div style="display:flex;gap:4px;margin-top:8px">
              ${(p.sports || []).map(s => `<span class="sport-tag">${s}</span>`).join('')}
            </div>
          </div>
          <div style="font-size:12px;color:var(--text3);white-space:nowrap;padding-left:12px">
            ${p.slots.length} exercises
          </div>
        </div>
      </div>`).join('');

    overlay.classList.add('open');
  }

  function closePresetModal() {
    document.getElementById('preset-modal')?.classList.remove('open');
  }

  function loadPreset(presetId) {
    const preset = App.getPresets().find(p => p.id === presetId);
    if (!preset) return;
    Workouts.loadPreset(preset);
    closePresetModal();
    showToast(`Loaded: ${preset.name}`, 'success');
    refreshWorkoutPage();
  }

  // ── Finish Workout ─────────────────────────────────────────

  function finishWorkout() {
    const result = Workouts.finishWorkout();
    if (!result.success) {
      showToast(result.error, 'error');
      return;
    }
    updateBadge();
    showToast(`Workout saved! +${result.points} pts`, 'success');
    App.navigate('history');
  }

  // ── Workout Page Partial Refresh ───────────────────────────

  /**
   * Full workout page refresh (slots + stats).
   */
  function refreshWorkoutPage() {
    const slotsEl = document.getElementById('workout-slots');
    const statsEl = document.getElementById('workout-stats');
    if (slotsEl) slotsEl.innerHTML = Workouts.renderSlots();
    if (statsEl) statsEl.innerHTML = Workouts.renderStats();
  }

  /**
   * Stats-only refresh (called on input changes to sets/reps/rest).
   */
  function refreshWorkoutStats() {
    const statsEl = document.getElementById('workout-stats');
    if (statsEl) statsEl.innerHTML = Workouts.renderStats();
    // Also update per-slot points labels
    Workouts.getSlots().forEach((_, idx) => {
      const ptsEl = document.querySelector(`.workout-slot[data-index="${idx}"] .workout-slot-pts`);
      if (ptsEl) ptsEl.textContent = Workouts.getSlotPoints(idx) + ' pts';
    });
  }

  /**
   * Update workout search results panel.
   */
  function onWorkoutSearch(query) {
    const el = document.getElementById('workout-search-results');
    if (el) el.innerHTML = Workouts.renderExerciseSearch(App.getExercises(), query);
  }

  // ── Public API ────────────────────────────────────────────

  return {
    init,
    updateBadge,
    showToast,
    openExerciseModal,
    closeModal,
    showPresetModal,
    closePresetModal,
    loadPreset,
    finishWorkout,
    refreshWorkoutPage,
    refreshWorkoutStats,
    onWorkoutSearch,
  };

})();
