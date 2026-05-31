/**
 * stats.js
 * ─────────────────────────────────────────────────────────────
 * All score calculation, muscle analysis and training analytics.
 * Pure functions — no DOM, no side effects.
 * Input: exercise data + workout slots. Output: numbers/objects.
 */

const Stats = (() => {

  // ── Point System ───────────────────────────────────────────

  /**
   * Rest multiplier table.
   * Longer rest = more points (heavier / more intense effort).
   */
  const REST_MULTIPLIERS = [
    { min: 180, mult: 2.0 },
    { min: 120, mult: 1.5 },
    { min:  60, mult: 1.2 },
    { min:   0, mult: 1.0 },
  ];

  /**
   * Difficulty multiplier.
   * Difficulty 1 = 1.0×, difficulty 5 = 2.0×
   */
  function difficultyMultiplier(difficulty) {
    return 1 + (Math.max(1, Math.min(5, difficulty)) - 1) * 0.25;
  }

  function restMultiplier(restSeconds) {
    const row = REST_MULTIPLIERS.find(r => restSeconds >= r.min);
    return row ? row.mult : 1.0;
  }

  /**
   * Calculate points for a single workout slot.
   *
   * Formula:
   *   points = basePoints × sets × reps × restMultiplier × difficultyMultiplier
   */
  function calcSlotPoints(slot, exercise) {
    if (!exercise) return 0;
    const base  = exercise.basePoints || 1;
    const sets  = Math.max(1, slot.sets  || 1);
    const reps  = Math.max(1, slot.reps  || 1);
    const rMult = restMultiplier(slot.rest || 0);
    const dMult = difficultyMultiplier(exercise.difficulty || 1);
    return Math.round(base * sets * reps * rMult * dMult);
  }

  /**
   * Calculate total points for all slots in a workout.
   */
  function calcWorkoutPoints(slots, exerciseMap) {
    return slots.reduce((total, slot) => {
      return total + calcSlotPoints(slot, exerciseMap[slot.exId]);
    }, 0);
  }

  // ── Muscle Analysis ────────────────────────────────────────

  /**
   * Sum muscle activation across a set of workout slots.
   * Weighted by sets (volume = sets × activation level).
   *
   * @param {Object[]} slots       - [{exId, sets, reps, rest}]
   * @param {Object}   exerciseMap - { exId: exerciseObject }
   * @param {string[]} muscleKeys  - list of muscle names to track
   * @returns {Object}             - { chest: 0, back: 0, ... }
   */
  function sumMuscleVolume(slots, exerciseMap, muscleKeys) {
    const result = {};
    muscleKeys.forEach(m => { result[m] = 0; });

    slots.forEach(slot => {
      const ex = exerciseMap[slot.exId];
      if (!ex || !ex.muscles) return;
      const sets = Math.max(1, slot.sets || 1);
      muscleKeys.forEach(m => {
        result[m] += (ex.muscles[m] || 0) * sets;
      });
    });

    return result;
  }

  /**
   * Aggregate muscle volume across all history entries.
   */
  function aggregateMuscleHistory(history, muscleKeys) {
    const result = {};
    muscleKeys.forEach(m => { result[m] = 0; });

    history.forEach(entry => {
      (entry.muscles || []).forEach(({ name, val }) => {
        if (result[name] !== undefined) result[name] += val;
      });
    });

    return result;
  }

  /**
   * Identify neglected muscle groups.
   * A muscle is "neglected" if its volume is below threshold% of the max.
   */
  function findNeglectedMuscles(muscleVolume, threshold = 0.3) {
    const values  = Object.values(muscleVolume).filter(v => v > 0);
    if (!values.length) return [];
    const maxVal  = Math.max(...values);
    return Object.entries(muscleVolume)
      .filter(([, v]) => v > 0 && v < maxVal * threshold)
      .map(([m]) => m);
  }

  /**
   * Rank muscles from most to least trained.
   */
  function rankMuscles(muscleVolume) {
    return Object.entries(muscleVolume)
      .sort((a, b) => b[1] - a[1]);
  }

  // ── Sport Coverage ─────────────────────────────────────────

  /**
   * Count how many workouts involved each sport.
   */
  function calcSportCoverage(history, sportNames) {
    const result = {};
    sportNames.forEach(s => { result[s] = 0; });
    history.forEach(entry => {
      (entry.sports || []).forEach(s => {
        if (result[s] !== undefined) result[s]++;
      });
    });
    return result;
  }

  // ── Workout Metadata ───────────────────────────────────────

  /**
   * Build the muscle tracking array saved into history.
   * [ { name: 'chest', val: 42 }, ... ]
   */
  function buildMuscleTracking(slots, exerciseMap, muscleKeys) {
    const volume = sumMuscleVolume(slots, exerciseMap, muscleKeys);
    return Object.entries(volume)
      .filter(([, v]) => v > 0)
      .map(([name, val]) => ({ name, val }));
  }

  /**
   * Get unique sports covered by the current workout.
   */
  function buildSportsList(slots, exerciseMap) {
    const sports = new Set();
    slots.forEach(slot => {
      const ex = exerciseMap[slot.exId];
      if (ex && ex.sports) ex.sports.forEach(s => sports.add(s));
    });
    return [...sports];
  }

  /**
   * Get max difficulty in a set of slots.
   */
  function maxDifficulty(slots, exerciseMap) {
    return slots.reduce((max, slot) => {
      const ex = exerciseMap[slot.exId];
      return ex ? Math.max(max, ex.difficulty || 1) : max;
    }, 1);
  }

  // ── Streak Calculation ─────────────────────────────────────

  /**
   * Calculate current streak (consecutive days with at least one workout).
   * Uses ISO date strings (YYYY-MM-DD).
   */
  function calcStreak(history) {
    if (!history.length) return 0;

    const dates = [...new Set(history.map(w => w.date))].sort().reverse();
    let streak = 0;
    const d = new Date();

    for (let i = 0; i < 730; i++) {
      const ds = d.toLocaleDateString('en-CA');
      if (dates.includes(ds)) {
        streak++;
        d.setDate(d.getDate() - 1);
      } else if (i === 0) {
        // Allow today to not have a workout yet (don't break streak)
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }

    return streak;
  }

  /**
   * Average points per workout.
   */
  function avgPoints(history) {
    if (!history.length) return 0;
    const total = history.reduce((s, w) => s + (w.points || 0), 0);
    return Math.round(total / history.length);
  }

  // ── Rendering ──────────────────────────────────────────────

  /**
   * Render a muscle bar HTML row.
   * @param {string} muscle
   * @param {number} value
   * @param {number} max   - the reference max for scaling (100%)
   */
  function renderMuscleBar(muscle, value, max) {
    const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
    const cls = pct < 30 ? 'low' : pct < 70 ? 'mid' : 'high';
    return `<div class="muscle-row">
      <div class="muscle-name">${muscle}</div>
      <div class="muscle-bar-wrap">
        <div class="muscle-bar-fill ${cls}" style="width:${pct}%"></div>
      </div>
      <div class="muscle-val">${value}</div>
    </div>`;
  }

  /**
   * Render muscle bars for the top N muscles.
   */
  function renderTopMuscles(muscleVolume, topN = 6) {
    const ranked = rankMuscles(muscleVolume).slice(0, topN);
    const max    = ranked[0]?.[1] || 1;
    if (!ranked.some(([, v]) => v > 0)) return '<p class="muted-text">No data yet</p>';
    return ranked.map(([m, v]) => renderMuscleBar(m, v, max)).join('');
  }

  /**
   * Render all muscles sorted by volume.
   */
  function renderAllMuscles(muscleVolume) {
    const ranked = rankMuscles(muscleVolume);
    const max    = ranked[0]?.[1] || 1;
    if (!ranked.some(([, v]) => v > 0)) return '<p class="muted-text">Complete workouts to see muscle balance.</p>';
    return ranked.map(([m, v]) => renderMuscleBar(m, v, max)).join('');
  }

  // ── Public API ────────────────────────────────────────────

  return {
    calcSlotPoints,
    calcWorkoutPoints,
    sumMuscleVolume,
    aggregateMuscleHistory,
    findNeglectedMuscles,
    rankMuscles,
    calcSportCoverage,
    buildMuscleTracking,
    buildSportsList,
    maxDifficulty,
    calcStreak,
    avgPoints,
    renderMuscleBar,
    renderTopMuscles,
    renderAllMuscles,
    difficultyMultiplier,
    restMultiplier,
  };

})();
