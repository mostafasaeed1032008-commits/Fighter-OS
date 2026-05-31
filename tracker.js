/**
 * tracker.js
 * ─────────────────────────────────────────────────────────────
 * Exercise management: Add, edit and delete custom exercises.
 * Reads bank/category/sport/muscle definitions from Banks module.
 * Saves to Storage. Never modifies the default exercises.json data.
 *
 * Depends on: Storage, Banks, UI
 */

const Tracker = (() => {

  // ── Internal state ─────────────────────────────────────────

  let _selectedDifficulty = 1;

  // ── Form Rendering ─────────────────────────────────────────

  /**
   * Render the full Add Exercise form HTML.
   * All dropdowns and checkboxes are driven by banks.json data.
   */
  function renderAddForm(prefill = {}) {
    const bankName = prefill.bank || Banks.getBankNames()[0] || '';
    _selectedDifficulty = prefill.difficulty || 1;

    return `
    <div class="card" style="max-width:740px">
      <div class="card-title" style="margin-bottom:20px">NEW EXERCISE</div>
      <div class="form-grid">

        <div class="form-group full">
          <label class="form-label">Exercise Name *</label>
          <input class="form-input" id="f-name" placeholder="e.g. Dragon Flag" value="${esc(prefill.name || '')}">
        </div>

        <div class="form-group">
          <label class="form-label">Bank</label>
          <select class="form-select" id="f-bank" onchange="Tracker.onBankChange()">
            ${Banks.renderBankOptionsForForm(bankName)}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Category</label>
          <select class="form-select" id="f-category">
            ${Banks.renderCategoryOptionsForForm(bankName, prefill.category || '')}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Difficulty (1–5)</label>
          <div class="diff-select" id="diff-btns">
            ${[1,2,3,4,5].map(n =>
              `<button class="diff-btn ${n === _selectedDifficulty ? 'active' : ''}"
                onclick="Tracker.setDifficulty(${n})" id="diff-btn-${n}">${n}</button>`
            ).join('')}
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Base Points</label>
          <input class="form-input" type="number" id="f-pts"
            value="${prefill.basePoints || 3}" min="1" max="50">
        </div>

        <div class="form-group full">
          <label class="form-label">Description</label>
          <textarea class="form-textarea" id="f-desc"
            placeholder="Describe the exercise, cues, and training benefits…">${esc(prefill.description || '')}</textarea>
        </div>

        <div class="form-group full">
          <label class="form-label">Sports</label>
          <div class="sport-checks">
            ${Banks.renderSportCheckboxes(prefill.sports || [])}
          </div>
        </div>

        <div class="form-group full">
          <label class="form-label">Tags <span style="color:var(--text3);font-weight:400">(comma-separated)</span></label>
          <input class="form-input" id="f-tags"
            placeholder="e.g. calisthenics, core, advanced"
            value="${esc((prefill.tags || []).join(', '))}">
        </div>

      </div>

      <div style="margin-top:24px">
        <div class="card-title" style="font-size:14px;margin-bottom:4px">MUSCLE ACTIVATION</div>
        <div style="font-size:12px;color:var(--text3);margin-bottom:12px">Rate each muscle group 0 (not involved) to 10 (primary mover).</div>
        <div class="muscle-grid">
          ${Banks.renderMuscleInputs(prefill.muscles || {})}
        </div>
      </div>

      <div style="margin-top:24px">
        <div class="card-title" style="font-size:14px;margin-bottom:4px">MEDIA</div>
        <div style="font-size:12px;color:var(--text3);margin-bottom:12px">
          Supports: local paths, external URLs, Google Drive, YouTube, Dropbox, Cloudinary. One per line.
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Thumbnail URL</label>
            <input class="form-input" id="f-thumbnail"
              placeholder="https://... or media/images/..."
              value="${esc(prefill.media?.thumbnail || '')}">
          </div>
          <div class="form-group">
            <label class="form-label" style="opacity:0">_</label>
            <div style="font-size:12px;color:var(--text3);padding-top:8px;line-height:1.7">
              First image is used as fallback thumbnail if left blank.
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Image URLs <span style="color:var(--text3);font-weight:400">(one per line)</span></label>
            <textarea class="form-textarea" id="f-images"
              placeholder="https://example.com/image.jpg&#10;media/images/pushup.jpg&#10;https://drive.google.com/...">${esc((prefill.media?.images || []).join('\n'))}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label">Video URLs <span style="color:var(--text3);font-weight:400">(one per line)</span></label>
            <textarea class="form-textarea" id="f-videos"
              placeholder="https://www.youtube.com/embed/...&#10;media/videos/pushup.mp4&#10;https://youtu.be/...">${esc((prefill.media?.videos || []).join('\n'))}</textarea>
          </div>
        </div>
      </div>

      <div style="margin-top:24px;display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn btn-primary" onclick="Tracker.submitForm()">✓ Save Exercise</button>
        <button class="btn btn-ghost" onclick="Tracker.resetForm()">↺ Reset</button>
      </div>
    </div>`;
  }

  // ── Form Events ────────────────────────────────────────────

  function onBankChange() {
    const bank = document.getElementById('f-bank')?.value;
    const sel  = document.getElementById('f-category');
    if (sel && bank) {
      sel.innerHTML = Banks.renderCategoryOptionsForForm(bank, '');
    }
  }

  function setDifficulty(n) {
    _selectedDifficulty = n;
    document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(`diff-btn-${n}`)?.classList.add('active');
  }

  // ── Form Read ──────────────────────────────────────────────

  function _readForm() {
    const name = document.getElementById('f-name')?.value.trim();
    if (!name) return null;

    const muscles = {};
    Banks.getMuscles().forEach(m => {
      const el = document.querySelector(`.muscle-inp[data-muscle="${m}"]`);
      muscles[m] = Math.min(10, Math.max(0, parseInt(el?.value || 0) || 0));
    });

    const sports = [...document.querySelectorAll('.sport-cb:checked')].map(el => el.value);
    const tags   = (document.getElementById('f-tags')?.value || '')
                    .split(',').map(t => t.trim()).filter(Boolean);
    const images = (document.getElementById('f-images')?.value || '')
                    .split('\n').map(s => s.trim()).filter(Boolean);
    const videos = (document.getElementById('f-videos')?.value || '')
                    .split('\n').map(s => s.trim()).filter(Boolean);
    const thumb  = document.getElementById('f-thumbnail')?.value.trim() || images[0] || '';

    return {
      id         : `custom_${Date.now()}`,
      name,
      bank       : document.getElementById('f-bank')?.value || '',
      category   : document.getElementById('f-category')?.value || '',
      description: document.getElementById('f-desc')?.value.trim() || '',
      difficulty : _selectedDifficulty,
      basePoints : Math.max(1, parseInt(document.getElementById('f-pts')?.value || 3) || 3),
      muscles,
      sports,
      tags,
      media      : { thumbnail: thumb, images, videos },
    };
  }

  // ── Submit ─────────────────────────────────────────────────

  function submitForm() {
    const exercise = _readForm();
    if (!exercise) {
      UI.showToast('Exercise name is required', 'error');
      document.getElementById('f-name')?.focus();
      return;
    }

    Storage.addCustomExercise(exercise);
    App.addExerciseToRuntime(exercise);
    UI.showToast(`"${exercise.name}" saved!`, 'success');
    resetForm();
  }

  // ── Reset ──────────────────────────────────────────────────

  function resetForm() {
    ['f-name', 'f-desc', 'f-tags', 'f-images', 'f-videos', 'f-thumbnail'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    const ptsEl = document.getElementById('f-pts');
    if (ptsEl) ptsEl.value = 3;
    document.querySelectorAll('.muscle-inp').forEach(el => { el.value = 0; });
    document.querySelectorAll('.sport-cb').forEach(el => { el.checked = false; });
    setDifficulty(1);
  }

  // ── Delete custom exercise ─────────────────────────────────

  function deleteCustomExercise(id) {
    Storage.deleteCustomExercise(id);
    App.removeExerciseFromRuntime(id);
    UI.showToast('Exercise deleted', 'success');
  }

  // ── Utility ────────────────────────────────────────────────

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // ── Public API ────────────────────────────────────────────

  return {
    renderAddForm,
    onBankChange,
    setDifficulty,
    submitForm,
    resetForm,
    deleteCustomExercise,
  };

})();
