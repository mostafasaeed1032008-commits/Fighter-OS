/**
 * builder.js
 * ─────────────────────────────────────────────────────────────
 * Page renderers: Dashboard, Exercise Database, Muscle Analysis, History.
 * Each renderer returns HTML strings. DOM injection done by UI module.
 *
 * Depends on: Stats, Banks, Media, Storage, Workouts
 */

const Builder = (() => {

  // ══════════════════════════════════════════════════════════
  // DASHBOARD
  // ══════════════════════════════════════════════════════════

  function renderDashboard(exercises) {
    const history   = Storage.getWorkoutHistory();
    const totalPts  = Storage.getTotalPoints();
    const streak    = Stats.calcStreak(history);
    const muscles   = Banks.getMuscles();
    const muscleVol = Stats.aggregateMuscleHistory(history, muscles);
    const neglected = Stats.findNeglectedMuscles(muscleVol);
    const recent    = [...history].reverse().slice(0, 5);

    return `
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-label">Total Points</div>
        <div class="stat-value">${totalPts.toLocaleString()}</div>
        <div class="stat-sub">lifetime earned</div>
      </div>
      <div class="stat-card teal">
        <div class="stat-label">Workouts</div>
        <div class="stat-value">${history.length}</div>
        <div class="stat-sub">completed</div>
      </div>
      <div class="stat-card gold">
        <div class="stat-label">Streak</div>
        <div class="stat-value">${streak}</div>
        <div class="stat-sub">days active</div>
      </div>
      <div class="stat-card blue">
        <div class="stat-label">Exercises</div>
        <div class="stat-value">${exercises.length}</div>
        <div class="stat-sub">in database</div>
      </div>
    </div>

    <div class="two-col-grid">
      <div class="card">
        <div class="card-header">
          <div class="card-title">MUSCLE BALANCE</div>
          <button class="btn btn-sm btn-ghost" onclick="App.navigate('muscles')">Full Report →</button>
        </div>
        ${Stats.renderTopMuscles(muscleVol, 6)}
      </div>
      <div class="card">
        <div class="card-header">
          <div class="card-title">RECENT WORKOUTS</div>
          <button class="btn btn-sm btn-ghost" onclick="App.navigate('history')">All →</button>
        </div>
        ${recent.length ? recent.map(renderHistoryRow).join('') : '<p class="muted-text">No workouts yet</p>'}
      </div>
    </div>

    <div class="card" style="margin-top:14px">
      <div class="card-header">
        <div class="card-title">QUICK START</div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn btn-primary" onclick="App.navigate('workout')">⊕ Build Workout</button>
        <button class="btn" onclick="App.navigate('exercises')">◈ Browse Exercises</button>
        <button class="btn" onclick="App.navigate('add')">+ Add Exercise</button>
      </div>
      ${neglected.length ? `
      <div class="alert-box alert-box--warn" style="margin-top:14px">
        <span class="alert-label">⚠ Neglected:</span>
        Consider adding more <strong>${neglected.slice(0,3).join(', ')}</strong> work.
      </div>` : history.length ? `
      <div class="alert-box alert-box--ok" style="margin-top:14px">
        <span class="alert-label">✓ Balanced:</span> Good muscle coverage in your recent sessions.
      </div>` : ''}
    </div>`;
  }

  // ══════════════════════════════════════════════════════════
  // EXERCISE DATABASE
  // ══════════════════════════════════════════════════════════

  function renderExercises(exercises, filters) {
    const filtered  = Banks.filterExercises(exercises, filters);
    const bankChips = Banks.renderBankChips(filters.bank || 'all');
    const sportChips = Banks.renderSportChips(filters.sport || 'all');

    return `
    <div class="filter-bar">
      <input
        class="search-input"
        id="ex-search"
        placeholder="Search exercises…"
        value="${esc(filters.query || '')}"
        oninput="App.setFilter('query', this.value)"
      >
    </div>
    <div class="filter-bar">${bankChips}</div>
    <div class="filter-bar">
      <span class="filter-label">Sport:</span>
      ${sportChips}
    </div>
    <div class="ex-count">${filtered.length} exercise${filtered.length !== 1 ? 's' : ''}</div>
    <div class="exercise-grid">
      ${filtered.length
        ? filtered.map(ex => renderExerciseCard(ex)).join('')
        : `<div class="empty" style="grid-column:1/-1">
             <div class="empty-icon">◈</div>
             <div class="empty-text">No exercises match your filters</div>
           </div>`
      }
    </div>`;
  }

  function renderExerciseCard(ex) {
    const dots  = diffDots(ex.difficulty);
    const thumb = Media.renderThumbnail(ex.media, ex.name);
    const isCustom = ex.id.startsWith('custom_');

    return `<div class="ex-card" onclick="UI.openExerciseModal('${ex.id}')">
      <div class="ex-thumb">
        ${thumb}
        <div class="ex-thumb-overlay">
          <div class="ex-thumb-bank">${ex.bank}</div>
          ${isCustom ? `<div class="ex-thumb-bank" style="background:rgba(46,196,182,.7);color:#fff">Custom</div>` : ''}
        </div>
      </div>
      <div class="ex-body">
        <div class="ex-name">${ex.name}</div>
        <div class="ex-category">${ex.category}</div>
        <div class="ex-meta">
          <div class="ex-diff">${dots}</div>
          <div class="ex-points">+${ex.basePoints}pts</div>
        </div>
        ${ex.sports?.length ? `<div class="ex-sports">${ex.sports.map(s =>
          `<span class="sport-tag">${s}</span>`
        ).join('')}</div>` : ''}
      </div>
    </div>`;
  }

  // ══════════════════════════════════════════════════════════
  // EXERCISE MODAL BODY
  // ══════════════════════════════════════════════════════════

  function renderExerciseModalBody(ex) {
    const topMuscles = Object.entries(ex.muscles || {})
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);
    const maxMuscle = topMuscles[0]?.[1] || 1;

    return `
    <p class="ex-description">${ex.description || 'No description provided.'}</p>

    ${topMuscles.length ? `
    <div class="modal-section">
      <div class="modal-section-title">TARGET MUSCLES</div>
      ${topMuscles.map(([m, v]) => Stats.renderMuscleBar(m, v, maxMuscle)).join('')}
    </div>` : ''}

    ${ex.tags?.length ? `
    <div class="modal-section">
      <div class="modal-section-title">TAGS</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px">
        ${ex.tags.map(t => `<span class="tag-chip">${t}</span>`).join('')}
      </div>
    </div>` : ''}

    ${ex.sports?.length ? `
    <div class="modal-section">
      <div class="modal-section-title">SPORTS</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px">
        ${ex.sports.map(s => `<span class="sport-tag">${s}</span>`).join('')}
      </div>
    </div>` : ''}

    ${Media.renderGallery(ex.media)}

    <div class="modal-section" style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn btn-primary" onclick="Workouts.addSlotAndRefresh('${ex.id}');UI.closeModal()">
        + Add to Workout
      </button>
      ${ex.id.startsWith('custom_') ? `
      <button class="btn" style="color:var(--accent);border-color:rgba(232,68,58,.3)"
        onclick="if(confirm('Delete this exercise?')){Tracker.deleteCustomExercise('${ex.id}');UI.closeModal();}">
        🗑 Delete
      </button>` : ''}
      <button class="btn btn-ghost" onclick="UI.closeModal()">Close</button>
    </div>`;
  }

  // ══════════════════════════════════════════════════════════
  // MUSCLE ANALYSIS
  // ══════════════════════════════════════════════════════════

  function renderMuscleAnalysis() {
    const history   = Storage.getWorkoutHistory();
    const muscles   = Banks.getMuscles();
    const muscleVol = Stats.aggregateMuscleHistory(history, muscles);
    const neglected = Stats.findNeglectedMuscles(muscleVol);
    const sportCov  = Stats.calcSportCoverage(history, Banks.getSportNames());
    const maxSport  = Math.max(...Object.values(sportCov), 1);

    return `
    <div class="two-col-grid">
      <div class="card">
        <div class="card-header">
          <div class="card-title">VOLUME BY MUSCLE</div>
        </div>
        ${Stats.renderAllMuscles(muscleVol)}
      </div>
      <div>
        <div class="card" style="margin-bottom:14px">
          <div class="card-title" style="margin-bottom:12px">ANALYSIS</div>
          ${neglected.length ? `
          <div class="alert-box alert-box--warn" style="margin-bottom:12px">
            <div style="font-size:12px;font-weight:600;color:var(--accent);margin-bottom:6px">⚠ NEGLECTED MUSCLE GROUPS</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px">
              ${neglected.map(m => `<span class="tag-chip">${m}</span>`).join('')}
            </div>
          </div>` : `
          <div class="alert-box alert-box--ok" style="margin-bottom:12px">
            <div style="font-size:12px;font-weight:600;color:var(--teal)">✓ WELL BALANCED</div>
            <div style="font-size:12px;color:var(--text2);margin-top:4px">Your training covers muscle groups evenly.</div>
          </div>`}
          <p class="muted-text">
            Based on <strong style="color:var(--text)">${history.length}</strong> completed workout${history.length !== 1 ? 's' : ''}.
            Total volume tracked across all sessions.
          </p>
        </div>
        <div class="card">
          <div class="card-title" style="margin-bottom:12px">SPORT COVERAGE</div>
          ${Banks.getSportNames().map(s => Stats.renderMuscleBar(s, sportCov[s] || 0, maxSport)).join('')}
        </div>
      </div>
    </div>`;
  }

  // ══════════════════════════════════════════════════════════
  // HISTORY
  // ══════════════════════════════════════════════════════════

  function renderHistory() {
    const history  = Storage.getWorkoutHistory();
    const totalPts = Storage.getTotalPoints();

    if (!history.length) {
      return `<div class="empty">
        <div class="empty-icon">◫</div>
        <div class="empty-text">No workout history yet.<br>Complete a workout to see it here.</div>
        <button class="btn btn-primary" style="margin-top:16px" onclick="App.navigate('workout')">
          Build a Workout
        </button>
      </div>`;
    }

    const reversed = [...history].reverse();
    const avgPts   = Stats.avgPoints(history);

    return `
    <div class="stats-grid" style="margin-bottom:20px">
      <div class="stat-card">
        <div class="stat-label">Total Points</div>
        <div class="stat-value">${totalPts.toLocaleString()}</div>
      </div>
      <div class="stat-card teal">
        <div class="stat-label">Workouts</div>
        <div class="stat-value">${history.length}</div>
      </div>
      <div class="stat-card gold">
        <div class="stat-label">Avg Points</div>
        <div class="stat-value">${avgPts.toLocaleString()}</div>
      </div>
    </div>
    <div class="card">
      <div class="card-header">
        <div class="card-title">WORKOUT LOG</div>
        <button class="btn btn-sm btn-ghost"
          onclick="if(confirm('Clear all history? This cannot be undone.')){Storage.clearWorkoutHistory();Storage.resetPoints();App.navigate('history');}">
          Clear All
        </button>
      </div>
      ${reversed.map(renderHistoryRow).join('')}
    </div>`;
  }

  function renderHistoryRow(w) {
    const sports  = (w.sports || []).join(', ') || '—';
    const muscles = (w.muscles || []).slice(0, 4).map(m =>
      `<span class="tag-chip">${m.name}</span>`).join('');
    return `<div class="history-item">
      <div class="history-date">${w.date}</div>
      <div style="flex:1">
        <div style="font-size:14px;font-weight:500">${w.name}</div>
        <div style="font-size:12px;color:var(--text2);margin-top:2px">${w.exercises} exercises · ${sports}</div>
        ${muscles ? `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px">${muscles}</div>` : ''}
      </div>
      <div class="history-pts">+${w.points}</div>
    </div>`;
  }

  // ══════════════════════════════════════════════════════════
  // WORKOUT PAGE
  // ══════════════════════════════════════════════════════════

  function renderWorkoutPage(exercises, presets) {
    return `
    <div class="workout-layout">
      <div class="workout-main">
        <div class="card" style="margin-bottom:14px">
          <div class="card-header">
            <div class="card-title">CURRENT WORKOUT</div>
            <div style="display:flex;gap:8px">
              <button class="btn btn-sm btn-ghost" onclick="UI.showPresetModal()">Presets</button>
              <button class="btn btn-sm btn-ghost" onclick="Workouts.clearSlots();UI.refreshWorkoutPage()">Clear</button>
              <button class="btn btn-sm btn-primary" onclick="UI.finishWorkout()">✓ Finish</button>
            </div>
          </div>
          <div id="workout-slots">${Workouts.renderSlots()}</div>
        </div>
      </div>
      <div class="workout-sidebar">
        <div class="card" style="margin-bottom:14px">
          <div class="card-title" style="margin-bottom:12px">WORKOUT STATS</div>
          <div id="workout-stats">${Workouts.renderStats()}</div>
        </div>
        <div class="card">
          <div class="card-title" style="margin-bottom:12px">ADD EXERCISE</div>
          <input class="search-input" placeholder="Search exercises…"
            style="width:100%;margin-bottom:10px"
            oninput="UI.onWorkoutSearch(this.value)" id="workout-search">
          <div id="workout-search-results" style="max-height:340px;overflow-y:auto">
            ${Workouts.renderExerciseSearch(exercises, '')}
          </div>
        </div>
      </div>
    </div>`;
  }

  // ══════════════════════════════════════════════════════════
  // SHARED HELPERS
  // ══════════════════════════════════════════════════════════

  function diffDots(difficulty) {
    return Array.from({ length: 5 }, (_, i) =>
      `<div class="ex-diff-dot ${i < difficulty ? 'on' : ''}"></div>`
    ).join('');
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // ── Public API ────────────────────────────────────────────

  return {
    renderDashboard,
    renderExercises,
    renderExerciseCard,
    renderExerciseModalBody,
    renderMuscleAnalysis,
    renderHistory,
    renderHistoryRow,
    renderWorkoutPage,
  };

})();
