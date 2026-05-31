/**
 * workouts.js
 * ─────────────────────────────────────────────────────────────
 * Workout builder state and logic.
 * Manages the in-progress workout (slots), preset loading,
 * finishing a workout and saving to history.
 *
 * Depends on: Storage, Stats, Banks, UI (for toast/navigate)
 */

const Workouts = (() => {

  // In-memory workout slots for the current session
  let _slots = [];

  // Exercise map for fast lookup: { exId: exerciseObject }
  let _exerciseMap = {};

  // ── Init ───────────────────────────────────────────────────

  /**
   * Initialise with all available exercises (default + custom).
   * Also restores any in-progress workout from storage.
   */
  function init(exercises) {
    _exerciseMap = {};
    exercises.forEach(ex => { _exerciseMap[ex.id] = ex; });
    _slots = Storage.getActiveWorkout();
    // Validate slots — remove any that reference deleted exercises
    _slots = _slots.filter(s => !!_exerciseMap[s.exId]);
  }

  // ── Slot Management ────────────────────────────────────────

  function getSlots() { return _slots; }

  function addSlot(exId, sets = 3, reps = 10, rest = 60) {
    if (!_exerciseMap[exId]) {
      console.warn(`[Workouts] Unknown exercise id: ${exId}`);
      return false;
    }
    _slots.push({ exId, sets, reps, rest });
    _persist();
    return true;
  }

  function removeSlot(index) {
    _slots.splice(index, 1);
    _persist();
  }

  function updateSlot(index, field, value) {
    if (!_slots[index]) return;
    _slots[index][field] = Math.max(0, parseInt(value) || 0);
    _persist();
  }

  function clearSlots() {
    _slots = [];
    Storage.clearActiveWorkout();
  }

  function _persist() {
    Storage.saveActiveWorkout(_slots);
  }

  // ── Stats (live, for builder UI) ───────────────────────────

  function getLiveStats() {
    const muscles = Banks.getMuscles();
    const totalPts = Stats.calcWorkoutPoints(_slots, _exerciseMap);
    const muscleVol = Stats.sumMuscleVolume(_slots, _exerciseMap, muscles);
    const sports = Stats.buildSportsList(_slots, _exerciseMap);
    const maxDiff = Stats.maxDifficulty(_slots, _exerciseMap);
    return { totalPts, muscleVol, sports, maxDiff, count: _slots.length };
  }

  function getSlotPoints(index) {
    const slot = _slots[index];
    const ex   = _exerciseMap[slot?.exId];
    return slot && ex ? Stats.calcSlotPoints(slot, ex) : 0;
  }

  // ── Finish Workout ─────────────────────────────────────────

  /**
   * Validate, calculate, save to history, reset slots.
   * @returns {{ success: boolean, points: number, error?: string }}
   */
  function finishWorkout() {
    if (!_slots.length) {
      return { success: false, error: 'Add at least one exercise before finishing.' };
    }

    const muscles   = Banks.getMuscles();
    const totalPts  = Stats.calcWorkoutPoints(_slots, _exerciseMap);
    const muscleTrk = Stats.buildMuscleTracking(_slots, _exerciseMap, muscles);
    const sports    = Stats.buildSportsList(_slots, _exerciseMap);
    const history   = Storage.getWorkoutHistory();
    const workoutNum = history.length + 1;

    const entry = {
      id       : `wh_${Date.now()}`,
      date     : new Date().toLocaleDateString('en-CA'),
      name     : `Workout #${workoutNum}`,
      exercises: _slots.length,
      points   : totalPts,
      muscles  : muscleTrk,
      sports,
      slots    : [..._slots],
    };

    Storage.appendWorkoutHistory(entry);
    Storage.addPoints(totalPts);
    clearSlots();

    return { success: true, points: totalPts };
  }

  // ── Preset Loading ─────────────────────────────────────────

  /**
   * Load a preset workout from workouts.json.
   * Replaces current active workout.
   */
  function loadPreset(preset) {
    clearSlots();
    preset.slots.forEach(s => {
      if (_exerciseMap[s.exId]) {
        _slots.push({ ...s });
      }
    });
    _persist();
  }

  // ── Rendering ──────────────────────────────────────────────

  /**
   * Render all workout slots as HTML.
   */
  function renderSlots() {
    if (!_slots.length) {
      return `<div class="empty">
        <div class="empty-icon">◉</div>
        <div class="empty-text">Search for exercises and add them to your workout</div>
      </div>`;
    }

    return _slots.map((slot, idx) => {
      const ex  = _exerciseMap[slot.exId];
      if (!ex) return '';
      const pts = Stats.calcSlotPoints(slot, ex);
      return `<div class="workout-slot" data-index="${idx}">
        <button class="remove-slot" onclick="Workouts.removeSlotAndRefresh(${idx})" aria-label="Remove exercise">✕</button>
        <div class="workout-slot-name">
          <span>${ex.name}</span>
          <span class="ex-category-tiny">${ex.bank} · ${ex.category}</span>
        </div>
        <div class="slot-col">
          <input type="number" value="${slot.sets}" min="1" max="20"
            onchange="Workouts.updateSlotAndRefresh(${idx},'sets',this.value)">
          <div class="workout-slot-label">sets</div>
        </div>
        <div class="slot-col">
          <input type="number" value="${slot.reps}" min="1" max="100"
            onchange="Workouts.updateSlotAndRefresh(${idx},'reps',this.value)">
          <div class="workout-slot-label">reps</div>
        </div>
        <div class="slot-col">
          <input type="number" value="${slot.rest}" min="0" max="300" step="15"
            onchange="Workouts.updateSlotAndRefresh(${idx},'rest',this.value)">
          <div class="workout-slot-label">rest (s)</div>
        </div>
        <div class="workout-slot-pts">${pts} pts</div>
      </div>`;
    }).join('');
  }

  /**
   * Render live workout stats panel.
   */
  function renderStats() {
    if (!_slots.length) {
      return `<div class="muted-text" style="font-size:12px">Add exercises to see stats</div>`;
    }
    const { totalPts, muscleVol, sports, count } = getLiveStats();
    const muscles = Banks.getMuscles();
    const topMuscles = Stats.rankMuscles(muscleVol).filter(([, v]) => v > 0).slice(0, 5);
    const maxVol = topMuscles[0]?.[1] || 1;

    return `
      <div class="stats-grid" style="grid-template-columns:1fr 1fr;margin-bottom:14px">
        <div class="stat-card" style="padding:12px">
          <div class="stat-label">Points</div>
          <div class="stat-value" style="font-size:24px">${totalPts.toLocaleString()}</div>
        </div>
        <div class="stat-card" style="padding:12px">
          <div class="stat-label">Exercises</div>
          <div class="stat-value" style="font-size:24px">${count}</div>
        </div>
      </div>
      ${topMuscles.map(([m, v]) => Stats.renderMuscleBar(m, v, maxVol)).join('')}
      <div style="margin-top:12px;display:flex;flex-wrap:wrap;gap:4px">
        ${sports.map(s => `<span class="sport-tag">${s}</span>`).join('')}
      </div>`;
  }

  /**
   * Render the exercise search/add panel.
   */
  function renderExerciseSearch(exercises, query = '') {
    let filtered = exercises;
    if (query.trim()) {
      const q = query.toLowerCase();
      filtered = exercises.filter(e =>
        e.name.toLowerCase().includes(q) ||
        (e.tags || []).some(t => t.toLowerCase().includes(q)) ||
        (e.category || '').toLowerCase().includes(q) ||
        (e.bank || '').toLowerCase().includes(q)
      );
    }

    if (!filtered.length) {
      return `<div class="empty-text" style="font-size:12px;padding:12px 0;color:var(--text3)">No exercises found</div>`;
    }

    return filtered.slice(0, 30).map(ex => `
      <div class="search-result-row" onclick="Workouts.addSlotAndRefresh('${ex.id}')">
        <div style="flex:1">
          <div style="font-size:13px;font-weight:500">${ex.name}</div>
          <div style="font-size:11px;color:var(--text3)">${ex.bank} › ${ex.category}</div>
        </div>
        <span style="font-size:11px;color:var(--gold);font-family:var(--font-mono)">+${ex.basePoints}</span>
        <button class="btn btn-sm" style="padding:4px 10px;font-size:11px">+</button>
      </div>`).join('');
  }

  // ── DOM-integrated helpers (call render + refresh UI) ──────

  function addSlotAndRefresh(exId) {
    addSlot(exId);
    UI.refreshWorkoutPage();
    UI.showToast(`Added to workout`, 'success');
  }

  function removeSlotAndRefresh(idx) {
    removeSlot(idx);
    UI.refreshWorkoutPage();
  }

  function updateSlotAndRefresh(idx, field, value) {
    updateSlot(idx, field, value);
    UI.refreshWorkoutStats();
  }

  // ── Public API ────────────────────────────────────────────

  return {
    init,
    getSlots,
    addSlot,
    removeSlot,
    updateSlot,
    clearSlots,
    getLiveStats,
    getSlotPoints,
    finishWorkout,
    loadPreset,
    renderSlots,
    renderStats,
    renderExerciseSearch,
    addSlotAndRefresh,
    removeSlotAndRefresh,
    updateSlotAndRefresh,
  };

})();
