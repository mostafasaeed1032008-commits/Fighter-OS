/**
 * banks.js
 * ─────────────────────────────────────────────────────────────
 * Bank and category management.
 * Reads structure from data/banks.json (loaded by app.js on init).
 * Provides filtering, querying and rendering helpers.
 *
 * The bank structure drives all filtering UI automatically —
 * adding a new bank to banks.json is all that's required.
 */

const Banks = (() => {

  let _banks   = [];
  let _sports  = [];
  let _muscles = [];

  // ── Init ───────────────────────────────────────────────────

  /**
   * Initialise from the parsed banks.json object.
   * Called once by app.js after fetch.
   */
  function init(banksData) {
    _banks   = banksData.banks   || [];
    _sports  = banksData.sports  || [];
    _muscles = banksData.muscles || [];
  }

  // ── Accessors ──────────────────────────────────────────────

  function getBanks()    { return _banks; }
  function getSports()   { return _sports; }
  function getMuscles()  { return _muscles; }
  function getSportNames() { return _sports.map(s => s.name); }
  function getBankNames()  { return _banks.map(b => b.name); }

  function getBankByName(name) {
    return _banks.find(b => b.name === name) || null;
  }

  function getCategoriesForBank(bankName) {
    const bank = getBankByName(bankName);
    return bank ? bank.categories : [];
  }

  function getSportColor(sportName) {
    const s = _sports.find(s => s.name === sportName);
    return s ? s.color : '#888';
  }

  // ── Exercise Filtering ─────────────────────────────────────

  /**
   * Filter an array of exercises by bank, sport, and text query.
   * All params are optional — pass null/'' to skip that filter.
   *
   * @param {Object[]} exercises
   * @param {Object}   opts
   * @param {string}   opts.bank    - bank name, or 'all'
   * @param {string}   opts.sport   - sport name, or 'all'
   * @param {string}   opts.query   - free-text search
   * @param {string}   opts.category - category name, or 'all'
   * @returns {Object[]}
   */
  function filterExercises(exercises, { bank, sport, query, category } = {}) {
    let result = exercises;

    if (bank && bank !== 'all') {
      result = result.filter(e => e.bank === bank);
    }

    if (category && category !== 'all') {
      result = result.filter(e => e.category === category);
    }

    if (sport && sport !== 'all') {
      result = result.filter(e => Array.isArray(e.sports) && e.sports.includes(sport));
    }

    if (query && query.trim()) {
      const q = query.trim().toLowerCase();
      result = result.filter(e =>
        e.name.toLowerCase().includes(q) ||
        (e.description || '').toLowerCase().includes(q) ||
        (e.category || '').toLowerCase().includes(q) ||
        (e.bank || '').toLowerCase().includes(q) ||
        (e.tags || []).some(t => t.toLowerCase().includes(q)) ||
        (e.sports || []).some(s => s.toLowerCase().includes(q))
      );
    }

    return result;
  }

  /**
   * Group exercises by bank, then by category.
   * Returns a nested object: { BankName: { CategoryName: [exercises] } }
   */
  function groupByBankCategory(exercises) {
    const result = {};
    exercises.forEach(ex => {
      if (!result[ex.bank]) result[ex.bank] = {};
      if (!result[ex.bank][ex.category]) result[ex.bank][ex.category] = [];
      result[ex.bank][ex.category].push(ex);
    });
    return result;
  }

  // ── Render Helpers ─────────────────────────────────────────

  /**
   * Build the bank filter chip bar HTML.
   * Reads bank list from banks.json automatically.
   */
  function renderBankChips(activeBank) {
    const all = `<button class="filter-chip ${activeBank === 'all' ? 'active' : ''}" onclick="App.setFilter('bank','all')">All Banks</button>`;
    const chips = _banks.map(b =>
      `<button class="filter-chip ${activeBank === b.name ? 'active' : ''}" onclick="App.setFilter('bank','${b.name}')">${b.icon ? b.icon + ' ' : ''}${b.name}</button>`
    ).join('');
    return all + chips;
  }

  /**
   * Build the sport filter chip bar HTML.
   */
  function renderSportChips(activeSport) {
    const all = `<button class="filter-chip ${activeSport === 'all' ? 'active' : ''}" onclick="App.setFilter('sport','all')">All Sports</button>`;
    const chips = _sports.map(s =>
      `<button class="filter-chip ${activeSport === s.name ? 'active' : ''}" onclick="App.setFilter('sport','${s.name}')">${s.name}</button>`
    ).join('');
    return all + chips;
  }

  /**
   * Build the category <select> options for a given bank.
   */
  function renderCategoryOptions(bankName) {
    const cats = getCategoriesForBank(bankName);
    return '<option value="all">All Categories</option>' +
      cats.map(c => `<option value="${c}">${c}</option>`).join('');
  }

  /**
   * Build the category <select> options for the Add Exercise form.
   */
  function renderCategoryOptionsForForm(bankName, selectedCategory) {
    const cats = getCategoriesForBank(bankName);
    return cats.map(c =>
      `<option value="${c}" ${c === selectedCategory ? 'selected' : ''}>${c}</option>`
    ).join('');
  }

  /**
   * Build bank <select> options for the Add Exercise form.
   */
  function renderBankOptionsForForm(selectedBank) {
    return _banks.map(b =>
      `<option value="${b.name}" ${b.name === selectedBank ? 'selected' : ''}>${b.name}</option>`
    ).join('');
  }

  /**
   * Build sport checkboxes for the Add Exercise form.
   */
  function renderSportCheckboxes(checkedSports = []) {
    return _sports.map(s =>
      `<label class="sport-check">
        <input type="checkbox" class="sport-cb" value="${s.name}" ${checkedSports.includes(s.name) ? 'checked' : ''}>
        <span>${s.name}</span>
      </label>`
    ).join('');
  }

  /**
   * Build muscle activation inputs for the Add Exercise form.
   */
  function renderMuscleInputs(muscleValues = {}) {
    return _muscles.map(m =>
      `<div class="muscle-input-row">
        <label>${m}</label>
        <input type="number" class="muscle-inp" data-muscle="${m}" value="${muscleValues[m] || 0}" min="0" max="10">
      </div>`
    ).join('');
  }

  // ── Public API ────────────────────────────────────────────

  return {
    init,
    getBanks,
    getSports,
    getMuscles,
    getSportNames,
    getBankNames,
    getBankByName,
    getCategoriesForBank,
    getSportColor,
    filterExercises,
    groupByBankCategory,
    renderBankChips,
    renderSportChips,
    renderCategoryOptions,
    renderCategoryOptionsForForm,
    renderBankOptionsForForm,
    renderSportCheckboxes,
    renderMuscleInputs,
  };

})();
