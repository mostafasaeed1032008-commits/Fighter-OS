/**
 * app.js
 * ─────────────────────────────────────────────────────────────
 * Fighter OS — Application Bootstrap & Router
 *
 * Responsibilities:
 *   1. Load JSON data (exercises.json, banks.json, workouts.json)
 *   2. Merge default + custom exercises
 *   3. Initialise all modules
 *   4. Own the routing/page-switching logic
 *   5. Own the global filter state
 *   6. Expose a minimal global App API for inline event handlers
 *
 * Module load order (index.html script tags):
 *   storage.js → banks.js → stats.js → media.js →
 *   workouts.js → tracker.js → builder.js → app.js → ui.js
 */

const App = (() => {

  // ── Global State ───────────────────────────────────────────

  const state = {
    page      : 'dashboard',
    exercises : [],       // ALL exercises (default JSON + custom localStorage)
    presets   : [],       // workout presets from workouts.json
    filters   : {
      bank    : 'all',
      sport   : 'all',
      category: 'all',
      query   : '',
    },
  };

  // ── Boot ───────────────────────────────────────────────────

  async function boot() {
    try {
      // 1. Load all JSON data in parallel
      const [exercisesData, banksData, workoutsData] = await Promise.all([
        fetchJSON('data/exercises.json'),
        fetchJSON('data/banks.json'),
        fetchJSON('data/workouts.json'),
      ]);

      // 2. Initialise Banks (must be before any filter rendering)
      Banks.init(banksData);

      // 3. Merge default + custom exercises
      const customExercises = Storage.getCustomExercises();
      state.exercises = [...exercisesData, ...customExercises];

      // 4. Store presets
      state.presets = workoutsData.presets || [];

      // 5. Initialise Workouts (needs exercise map)
      Workouts.init(state.exercises);

      // 6. First render
      UI.init();
      navigate('dashboard');

    } catch (err) {
      console.error('[App] Boot failed:', err);
      _renderBootError(err);
    }
  }

  async function fetchJSON(path) {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`Failed to load ${path}: ${res.status}`);
    return res.json();
  }

  function _renderBootError(err) {
    document.getElementById('content').innerHTML = `
      <div class="empty">
        <div class="empty-icon">⚠</div>
        <div class="empty-text">
          Failed to load Fighter OS data.<br>
          <small style="font-size:11px;opacity:.6">${err.message}</small>
        </div>
        <div style="margin-top:12px;font-size:12px;color:var(--text3)">
          Make sure you're running this from a local server, not opening index.html directly.<br>
          Try: <code style="background:var(--bg3);padding:2px 6px;border-radius:3px">npx serve .</code>
        </div>
      </div>`;
  }

  // ── Routing ────────────────────────────────────────────────

  const PAGE_TITLES = {
    dashboard : 'DASHBOARD',
    exercises : 'EXERCISE DATABASE',
    workout   : 'WORKOUT BUILDER',
    muscles   : 'MUSCLE ANALYSIS',
    history   : 'TRAINING HISTORY',
    add       : 'ADD EXERCISE',
  };

  function navigate(page) {
    state.page = page;

    // Update nav highlight
    document.querySelectorAll('.nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.page === page);
    });

    // Update topbar title
    const titleEl = document.getElementById('page-title');
    if (titleEl) titleEl.textContent = PAGE_TITLES[page] || page.toUpperCase();

    // Render page into content area
    const content = document.getElementById('content');
    if (!content) return;
    content.innerHTML = '';
    _renderPage(page, content);

    // Update points badge
    UI.updateBadge();

    // Close mobile sidebar
    document.getElementById('sidebar')?.classList.remove('open');
  }

  function _renderPage(page, container) {
    switch (page) {
      case 'dashboard':
        container.innerHTML = Builder.renderDashboard(state.exercises);
        break;

      case 'exercises':
        container.innerHTML = Builder.renderExercises(state.exercises, state.filters);
        break;

      case 'workout':
        container.innerHTML = Builder.renderWorkoutPage(state.exercises, state.presets);
        break;

      case 'muscles':
        container.innerHTML = Builder.renderMuscleAnalysis();
        break;

      case 'history':
        container.innerHTML = Builder.renderHistory();
        break;

      case 'add':
        container.innerHTML = Tracker.renderAddForm();
        break;

      default:
        container.innerHTML = `<div class="empty">
          <div class="empty-icon">🔧</div>
          <div class="empty-text">Page not found: ${page}</div>
        </div>`;
    }
  }

  // ── Filter Management ──────────────────────────────────────

  /**
   * Set a filter value and re-render the exercises page.
   * Called from inline onclick handlers in filter chips.
   */
  function setFilter(key, value) {
    state.filters[key] = value;
    // If bank changes, reset category
    if (key === 'bank') state.filters.category = 'all';
    if (state.page === 'exercises') {
      navigate('exercises');
    }
  }

  function getFilters() { return { ...state.filters }; }

  // ── Exercise Runtime Management ────────────────────────────

  /**
   * Called by Tracker after saving a new custom exercise.
   * Adds to the runtime array immediately — no page reload needed.
   */
  function addExerciseToRuntime(exercise) {
    state.exercises.push(exercise);
    Workouts.init(state.exercises); // rebuild exercise map
  }

  /**
   * Called by Tracker after deleting a custom exercise.
   */
  function removeExerciseFromRuntime(id) {
    state.exercises = state.exercises.filter(e => e.id !== id);
    Workouts.init(state.exercises);
  }

  /**
   * Get all exercises (for modules that need the full list).
   */
  function getExercises() { return state.exercises; }

  /**
   * Get a single exercise by id.
   */
  function getExerciseById(id) {
    return state.exercises.find(e => e.id === id) || null;
  }

  /**
   * Get workout presets.
   */
  function getPresets() { return state.presets; }

  // ── Public API ────────────────────────────────────────────

  return {
    boot,
    navigate,
    setFilter,
    getFilters,
    addExerciseToRuntime,
    removeExerciseFromRuntime,
    getExercises,
    getExerciseById,
    getPresets,
  };

})();
