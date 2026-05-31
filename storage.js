/**
 * storage.js
 * ─────────────────────────────────────────────────────────────
 * Single source of truth for all persistence.
 * All other modules read/write through this interface only.
 * Never access localStorage directly outside this file.
 */

const Storage = (() => {

  const KEYS = {
    CUSTOM_EXERCISES : 'fos_exercises',
    WORKOUT_HISTORY  : 'fos_history',
    ACTIVE_WORKOUT   : 'fos_active_workout',
    TOTAL_POINTS     : 'fos_points',
    SETTINGS         : 'fos_settings',
  };

  // ── Helpers ────────────────────────────────────────────────

  function _get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.warn(`[Storage] Failed to read key "${key}":`, e);
      return fallback;
    }
  }

  function _set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.warn(`[Storage] Failed to write key "${key}":`, e);
      return false;
    }
  }

  function _remove(key) {
    try { localStorage.removeItem(key); } catch (e) { /* noop */ }
  }

  // ── Custom Exercises ───────────────────────────────────────

  function getCustomExercises() {
    return _get(KEYS.CUSTOM_EXERCISES, []);
  }

  function saveCustomExercises(exercises) {
    return _set(KEYS.CUSTOM_EXERCISES, exercises);
  }

  function addCustomExercise(exercise) {
    const existing = getCustomExercises();
    existing.push(exercise);
    return _set(KEYS.CUSTOM_EXERCISES, existing);
  }

  function deleteCustomExercise(id) {
    const existing = getCustomExercises().filter(e => e.id !== id);
    return _set(KEYS.CUSTOM_EXERCISES, existing);
  }

  // ── Workout History ────────────────────────────────────────

  function getWorkoutHistory() {
    return _get(KEYS.WORKOUT_HISTORY, []);
  }

  function appendWorkoutHistory(entry) {
    const history = getWorkoutHistory();
    history.push(entry);
    return _set(KEYS.WORKOUT_HISTORY, history);
  }

  function clearWorkoutHistory() {
    _remove(KEYS.WORKOUT_HISTORY);
    _remove(KEYS.TOTAL_POINTS);
  }

  // ── Active (in-progress) Workout ──────────────────────────

  function getActiveWorkout() {
    return _get(KEYS.ACTIVE_WORKOUT, []);
  }

  function saveActiveWorkout(slots) {
    return _set(KEYS.ACTIVE_WORKOUT, slots);
  }

  function clearActiveWorkout() {
    _remove(KEYS.ACTIVE_WORKOUT);
  }

  // ── Points ────────────────────────────────────────────────

  function getTotalPoints() {
    return _get(KEYS.TOTAL_POINTS, 0);
  }

  function addPoints(amount) {
    const current = getTotalPoints();
    return _set(KEYS.TOTAL_POINTS, current + amount);
  }

  function resetPoints() {
    return _set(KEYS.TOTAL_POINTS, 0);
  }

  // ── Settings ──────────────────────────────────────────────

  function getSettings() {
    return _get(KEYS.SETTINGS, { theme: 'dark', units: 'metric' });
  }

  function saveSetting(key, value) {
    const settings = getSettings();
    settings[key] = value;
    return _set(KEYS.SETTINGS, settings);
  }

  // ── Public API ────────────────────────────────────────────

  return {
    getCustomExercises,
    saveCustomExercises,
    addCustomExercise,
    deleteCustomExercise,
    getWorkoutHistory,
    appendWorkoutHistory,
    clearWorkoutHistory,
    getActiveWorkout,
    saveActiveWorkout,
    clearActiveWorkout,
    getTotalPoints,
    addPoints,
    resetPoints,
    getSettings,
    saveSetting,
  };

})();
