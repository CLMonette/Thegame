/* ═══════════════════════════════════════════════════════════════
   thegame — MATCHGRID.JS
   Dual 3D viewport layout + 7-step ritual state machine.
   Drives all center-panel transitions, grid cascade animation,
   cell lock, and avatar face-off logic.
   ═══════════════════════════════════════════════════════════════ */

'use strict';

const MatchGrid = (() => {

  /* ── HANDLES ─────────────────────────────────────────────────── */
  let _guestAvatarHandle   = null;
  let _opponentAvatarHandle = null;
  let _opponentProfile      = null;

  /* ── INIT ────────────────────────────────────────────────────── */

  async function init() {
    // Warning bar dismiss
    const dismissBtn = Utils.el('warning-dismiss');
    if (dismissBtn) {
      dismissBtn.addEventListener('click', () => {
        const bar = Utils.el('matchgrid-warning');
        if (bar) {
          bar.style.transition = 'opacity 300ms ease-out, max-height 400ms ease-out';
          bar.style.opacity    = '0';
          bar.style.maxHeight  = '0';
          bar.style.overflow   = 'hidden';
          setTimeout(() => Utils.hide(bar), 400);
        }
        MatchGridState.set('warningDismissed', true);
      });
    }

    // Boot avatar viewports
    await _initGuestAvatar();

    // Select + load opponent
    _opponentProfile = await Opponent.select(PersonaState.get('rank_intent'));
    await _initOpponentAvatar();

    // Populate guest info bar
    _populateGuestInfoBar();

    // Populate opponent info bar
    Opponent.renderInfoBar(_opponentProfile);

    // Maestro entry narration
    await Maestro.narrateEntry();
    await Utils.waitFor(600);
    await Maestro.narrateAvatarLock();

    // Start ritual at step 1
    await Utils.waitFor(800);
    _startStep1();
  }

  /* ── GUEST INFO BAR ──────────────────────────────────────────── */

  function _populateGuestInfoBar() {
    const tag  = PersonaState.get('tag')         || '—';
    const rank = PersonaState.get('rank_intent') || 'SERF';

    const tagEl  = Utils.el('guest-tag-display');
    const rankEl = Utils.el('guest-rank-display');
    const attrEl = Utils.el('guest-attrs-mini');

    if (tagEl)  tagEl.textContent = tag;
    if (rankEl) {
      rankEl.textContent = rank;
      rankEl.className   = `rank-badge ${Utils.rankClass(rank)}`;
    }
    if (attrEl) {
      const attrs = PersonaState.get('attributes') || {};
      const keys  = ['COMBAT','INTELLECT','REFLEX'];
      const labels = { COMBAT:'COM', INTELLECT:'INT', REFLEX:'REF' };
      attrEl.innerHTML = keys.map(k => {
        const pct = Math.round((attrs[k] || 50) / 100 * 100);
        return `
          <div class="attr-bar-mini-row">
            <div class="attr-bar-mini-label">${labels[k]}</div>
            <div class="attr-bar-mini-track">
              <div class="attr-bar-mini-fill" style="width:${pct}%;"></div>
            </div>
          </div>`;
      }).join('');
    }
  }

  /* ── AVATAR VIEWPORTS ────────────────────────────────────────── */

  async function _initGuestAvatar() {
    const container = Utils.el('guest-avatar-viewport');
    if (!container) return;
    _guestAvatarHandle = PersonaAvatar.createMatchAvatar(container, true);
  }

  async function _initOpponentAvatar() {
    const container = Utils.el('opponent-avatar-viewport');
    if (!container || !_opponentProfile) return;

    // Slide in from right per spec
    const panel = Utils.el('panel-opponent');
    if (panel) panel.classList.add('entering');

    _opponentAvatarHandle = await Opponent.loadAvatar(container);

    setTimeout(() => {
      if (panel) panel.classList.remove('entering');
    }, 400);
  }

  /* ── CENTER PANEL STEP DISPLAY ───────────────────────────────── */

  function _showCenterStep(stepId) {
    const stepIds = ['step-opponent','step-primary','step-grid','step-gamedecision'];
    stepIds.forEach(id => {
      const el = Utils.el(id);
      if (!el) return;
      if (id === stepId) {
        Utils.show(el);
        el.style.animation = 'none';
        el.offsetHeight;
        el.style.animation = 'fadeIn 300ms ease-out forwards';
      } else {
        Utils.hide(el);
      }
    });
  }

  /* ═══════════════════════════════════════════════════════════════
     STEP 1 — OPPONENT REVEAL
     ═══════════════════════════════════════════════════════════════ */

  function _startStep1() {
    MatchGridState.advanceStep(1);
    _showCenterStep('step-opponent');

    const opp = _opponentProfile;
    Utils.setText(Utils.el('opponent-name-reveal'), opp.name);

    const rankReveal = Utils.el('opponent-rank-reveal');
    if (rankReveal) {
      rankReveal.textContent = opp.rankLabel();
      rankReveal.className   = `rank-badge ${opp.rankBadgeClass()}`;
    }

    Utils.setText(Utils.el('opponent-flavor'), opp.flavor);

    // Maestro narrates (API call, fast)
    Maestro.narrateOpponentReveal(opp);

    // ACKNOWLEDGE button → Step 2
    const ackBtn = Utils.el('btn-acknowledge');
    if (ackBtn) {
      // Remove any previous listener
      const newBtn = ackBtn.cloneNode(true);
      ackBtn.parentNode.replaceChild(newBtn, ackBtn);
      newBtn.addEventListener('click', _startStep2);
    }
  }

  /* ═══════════════════════════════════════════════════════════════
     STEP 2 — PRIMARY ASSIGNMENT (CATEGORY vs MODE)
     ═══════════════════════════════════════════════════════════════ */

  function _startStep2() {
    MatchGridState.assignPrimary();
    MatchGridState.advanceStep(2);
    _showCenterStep('step-primary');

    const tag = PersonaState.get('tag') || 'Citizen';
    const gs  = MatchGridState.get('guestAssignment');
    const os  = MatchGridState.get('opponentAssignment');

    // Assignment cards
    const cardsEl = Utils.el('assignment-cards');
    if (cardsEl) {
      cardsEl.innerHTML = `
        <div class="assignment-card yours">
          <div class="assignment-card-owner">${tag}</div>
          <div class="assignment-card-role">${gs}</div>
        </div>
        <div class="assignment-card theirs">
          <div class="assignment-card-owner">${_opponentProfile.name}</div>
          <div class="assignment-card-role">${os}</div>
        </div>
      `;
    }

    // Choice grid — show guest's options
    _renderPrimaryChoices(gs);

    // Maestro narrates
    Maestro.narratePrimaryAssign(gs, tag);
  }

  function _renderPrimaryChoices(assignment) {
    const gridEl = Utils.el('primary-choice-grid');
    if (!gridEl) return;

    const CATEGORIES = [
      { key:'PHYSICAL', desc:'Body, speed, reaction, presence' },
      { key:'MENTAL',   desc:'Strategy, pattern, memory, logic' },
      { key:'CHANCE',   desc:'Fortune, risk, probability, fate' },
      { key:'ARTS',     desc:'Expression, rhythm, creativity, style' },
    ];
    const MODES = [
      { key:'NAKED',   desc:'No tools, no aids. Pure self.' },
      { key:'TOOL',    desc:'Hand-held implements. Skill through extension.' },
      { key:'MACHINE', desc:'Technology mediates. Systems compete.' },
      { key:'ANIMAL',  desc:'Biological partner or proxy. Living extension.' },
    ];

    const options = assignment === 'CATEGORY' ? CATEGORIES : MODES;

    gridEl.innerHTML = options.map(o => `
      <div
        class="choice-card"
        data-choice="${o.key}"
        role="button"
        tabindex="0"
        aria-label="${o.key}: ${o.desc}"
      >
        <div class="choice-card-name">${o.key}</div>
        <div class="choice-card-desc">${o.desc}</div>
      </div>
    `).join('');

    // Bind selection
    gridEl.querySelectorAll('.choice-card').forEach(card => {
      card.addEventListener('click', () => _onPrimaryChoice(card.dataset.choice, assignment));
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); }
      });
    });
  }

  function _onPrimaryChoice(choice, assignment) {
    // Lock UI
    const gridEl = Utils.el('primary-choice-grid');
    if (gridEl) {
      gridEl.querySelectorAll('.choice-card').forEach(c => {
        c.classList.toggle('selected', c.dataset.choice === choice);
        c.style.pointerEvents = 'none';
      });
    }

    // Write guest choice to state
    MatchGridState.setGuestPrimaryChoice(choice);

    // Simulate opponent choice simultaneously
    _simulateOpponentPrimary();

    // Show taunt
    const cat  = MatchGridState.get('guestCategoryChoice') || choice;
    const mode = MatchGridState.get('guestModeChoice')     || choice;
    Opponent.showTaunt(cat, mode);

    // Advance to step 3 (choices revealed)
    setTimeout(() => _startStep3(), 900);
  }

  function _simulateOpponentPrimary() {
    const opp = MatchGridState.get('opponentAssignment');
    const CATEGORIES = ['PHYSICAL','MENTAL','CHANCE','ARTS'];
    const MODES      = ['NAKED','TOOL','MACHINE','ANIMAL'];
    const pool       = opp === 'CATEGORY' ? CATEGORIES : MODES;
    const choice     = Utils.randFrom(pool);
    MatchGridState.setOpponentPrimaryChoice(choice);
  }

  /* ═══════════════════════════════════════════════════════════════
     STEP 3 — PRIMARY CHOICES REVEALED
     ═══════════════════════════════════════════════════════════════ */

  function _startStep3() {
    MatchGridState.advanceStep(3);

    const cat  = MatchGridState.get('guestCategoryChoice')    || MatchGridState.get('opponentCategoryChoice');
    const mode = MatchGridState.get('guestModeChoice')        || MatchGridState.get('opponentModeChoice');

    // Update assignment cards to show both revealed choices
    const cardsEl = Utils.el('assignment-cards');
    if (cardsEl) {
      const guestChoice = MatchGridState.get('guestAssignment') === 'CATEGORY' ? cat : mode;
      const oppChoice   = MatchGridState.get('opponentAssignment') === 'CATEGORY' ? cat : mode;
      const tag         = PersonaState.get('tag') || 'Citizen';

      cardsEl.innerHTML = `
        <div class="assignment-card yours" style="border-color:var(--color-gold);">
          <div class="assignment-card-owner">${tag}</div>
          <div class="assignment-card-role" style="color:var(--color-gold);">${guestChoice}</div>
        </div>
        <div class="assignment-card theirs" style="opacity:0.85;">
          <div class="assignment-card-owner">${_opponentProfile.name}</div>
          <div class="assignment-card-role">${oppChoice}</div>
        </div>
      `;
    }

    // Show resolved combination in grid area
    const gridEl = Utils.el('primary-choice-grid');
    if (gridEl) {
      gridEl.innerHTML = `
        <div class="flex-col flex-center gap-3" style="grid-column:1/-1; padding:var(--space-4);">
          <div class="overline">Game Domain</div>
          <div class="t-ceremony text-primary" style="font-size:var(--text-xl); letter-spacing:var(--ls-wide);">
            ${cat} × ${mode}
          </div>
          <div class="t-body text-muted" style="font-size:var(--text-sm); font-style:italic;">
            The grid will be drawn from this domain.
          </div>
        </div>
      `;
    }

    // Maestro narrates
    Maestro.narrateGridReveal(_opponentProfile, MatchGridState.get('guestDimension') || 'ROW');

    // Auto-advance to grid after 1.5s per spec
    setTimeout(() => _startStep4(), 1500);
  }

  /* ═══════════════════════════════════════════════════════════════
     STEP 4 — SECONDARY GRID REVEAL (5×5)
     ═══════════════════════════════════════════════════════════════ */

  function _startStep4() {
    MatchGridState.advanceStep(4);
    _showCenterStep('step-grid');

    const cat  = MatchGridState.get('guestCategoryChoice')    || MatchGridState.get('opponentCategoryChoice');
    const mode = MatchGridState.get('guestModeChoice')        || MatchGridState.get('opponentModeChoice');

    _buildGrid(cat, mode);

    // After grid finishes assembling (~800ms), show dimension assignment (step 5)
    setTimeout(() => _startStep5(), 850);
  }

  /* ── GRID BUILDER ────────────────────────────────────────────── */

  function _buildGrid(category, mode) {
    const gridEl = Utils.el('game-grid');
    if (!gridEl) return;

    const table = GAME_GRID_TABLES?.[category]?.[mode];
    if (!table) {
      gridEl.innerHTML = `<div class="label text-muted" style="grid-column:1/-1;text-align:center;">Grid unavailable.</div>`;
      return;
    }

    const COLS = ['A','B','C','D','E'];
    const ROWS = [1,2,3,4,5];
    let html   = '';

    // Top-left corner empty
    html += `<div class="grid-axis-label"></div>`;
    // Column headers
    COLS.forEach(c => html += `<div class="grid-axis-label">${c}</div>`);

    // Rows
    ROWS.forEach((row, ri) => {
      // Row label
      html += `<div class="grid-axis-label">${row}</div>`;
      // Cells
      COLS.forEach((col, ci) => {
        const game  = table[ri][ci] || '—';
        const index = ri * 5 + ci;
        html += `
          <div
            class="grid-cell"
            data-row="${row}"
            data-col="${col}"
            data-game="${game}"
            data-index="${index}"
            role="gridcell"
            aria-label="${game}"
          >
            <div class="grid-cell-text">${game}</div>
          </div>
        `;
      });
    });

    gridEl.innerHTML = html;

    // Cascade animation — 30ms stagger per cell per spec
    const cells = gridEl.querySelectorAll('.grid-cell');
    cells.forEach((cell, i) => {
      setTimeout(() => {
        cell.classList.add('visible');
        Maestro.playGridCell();
      }, i * 30);
    });
  }

  /* ═══════════════════════════════════════════════════════════════
     STEP 5 — ROW / COLUMN ASSIGNMENT
     ═══════════════════════════════════════════════════════════════ */

  function _startStep5() {
    MatchGridState.assignSecondary();
    MatchGridState.advanceStep(5);

    const tag     = PersonaState.get('tag') || 'Citizen';
    const guestDim = MatchGridState.get('guestDimension');
    const oppDim   = MatchGridState.get('opponentDimension');

    // Show dimension assignment below grid
    const selectorsEl = Utils.el('grid-selectors');
    if (selectorsEl) {
      selectorsEl.innerHTML = `
        <div class="flex-col gap-4" style="width:100%;">
          <div class="assignment-cards" style="margin-bottom:0;">
            <div class="assignment-card yours">
              <div class="assignment-card-owner">${tag}</div>
              <div class="assignment-card-role">${guestDim}</div>
            </div>
            <div class="assignment-card theirs">
              <div class="assignment-card-owner">${_opponentProfile.name}</div>
              <div class="assignment-card-role">${oppDim}</div>
            </div>
          </div>
          <div id="dimension-selectors" class="selector-row"></div>
        </div>
      `;
    }

    Maestro.narrateGridReveal(_opponentProfile, guestDim);

    // Small delay then show selectors
    setTimeout(() => _startStep6(), 600);
  }

  /* ═══════════════════════════════════════════════════════════════
     STEP 6 — ROW AND COLUMN SELECTION
     ═══════════════════════════════════════════════════════════════ */

  function _startStep6() {
    MatchGridState.advanceStep(6);

    const guestDim = MatchGridState.get('guestDimension');
    const dimEl    = Utils.el('dimension-selectors');
    if (!dimEl) return;

    const isRow   = guestDim === 'ROW';
    const options = isRow
      ? [1,2,3,4,5].map(n => ({ value: String(n), label: `Row ${n}` }))
      : ['A','B','C','D','E'].map(c => ({ value: c, label: `Col ${c}` }));

    dimEl.innerHTML = options.map(o => `
      <button
        class="selector-btn"
        data-value="${o.value}"
        aria-label="Select ${o.label}"
      >${o.label}</button>
    `).join('');

    dimEl.querySelectorAll('.selector-btn').forEach(btn => {
      btn.addEventListener('click', () => _onSecondaryChoice(btn.dataset.value, guestDim, dimEl));
    });
  }

  function _onSecondaryChoice(value, guestDim, dimEl) {
    // Lock selectors
    dimEl.querySelectorAll('.selector-btn').forEach(b => {
      b.classList.toggle('selected', b.dataset.value === value);
      b.disabled = true;
    });

    // Write to state
    MatchGridState.setGuestSecondaryChoice(value);

    // Simulate opponent
    const oppDim   = MatchGridState.get('opponentDimension');
    const oppPool  = oppDim === 'ROW' ? ['1','2','3','4','5'] : ['A','B','C','D','E'];
    const oppChoice = Utils.randFrom(oppPool);
    MatchGridState.setOpponentSecondaryChoice(oppChoice);

    // Highlight guest and opponent selections on grid
    _highlightGridSelections(guestDim, value, oppDim, oppChoice);

    // Advance to game lock after brief pause
    setTimeout(() => _startStep7(), 700);
  }

  /* ── GRID HIGHLIGHT ──────────────────────────────────────────── */

  function _highlightGridSelections(guestDim, guestVal, oppDim, oppVal) {
    const gridEl = Utils.el('game-grid');
    if (!gridEl) return;

    const cells = gridEl.querySelectorAll('.grid-cell');
    cells.forEach(cell => {
      const row = cell.dataset.row;
      const col = cell.dataset.col;

      cell.classList.remove('guest-row','guest-col','opp-row','opp-col');

      if (guestDim === 'ROW' && row === guestVal) cell.classList.add('guest-row');
      if (guestDim === 'COLUMN' && col === guestVal) cell.classList.add('guest-col');
      if (oppDim === 'ROW' && row === oppVal) cell.classList.add('opp-row');
      if (oppDim === 'COLUMN' && col === oppVal) cell.classList.add('opp-col');
    });
  }

  /* ═══════════════════════════════════════════════════════════════
     STEP 7 — GAME LOCK
     ═══════════════════════════════════════════════════════════════ */

  function _startStep7() {
    const resolved = MatchGridState.get('resolvedGame');
    if (!resolved) {
      // Recalculate manually if state machine missed it
      const cat  = MatchGridState.get('guestCategoryChoice')    || MatchGridState.get('opponentCategoryChoice');
      const mode = MatchGridState.get('guestModeChoice')        || MatchGridState.get('opponentModeChoice');
      const row  = MatchGridState.get('guestRowChoice')         || MatchGridState.get('opponentRowChoice');
      const col  = MatchGridState.get('guestColumnChoice')      || MatchGridState.get('opponentColumnChoice');
      const game = getGameFromGrid(cat, mode, row, col);
      if (game) MatchGridState.set('resolvedGame', game);
    }

    MatchGridState.advanceStep(7);
    _showCenterStep('step-gamedecision');

    const game   = MatchGridState.get('resolvedGame');
    const cat    = MatchGridState.get('guestCategoryChoice')    || MatchGridState.get('opponentCategoryChoice') || '';
    const mode   = MatchGridState.get('guestModeChoice')        || MatchGridState.get('opponentModeChoice')     || '';
    const gRow   = MatchGridState.get('guestRowChoice')         || MatchGridState.get('opponentRowChoice')      || '';
    const gCol   = MatchGridState.get('guestColumnChoice')      || MatchGridState.get('opponentColumnChoice')   || '';

    // Dim all non-selected cells on grid (still visible in background)
    _lockGridCell(gRow, gCol);

    // Populate game lock display
    const catModeEl = Utils.el('game-lock-category-mode');
    const nameEl    = Utils.el('game-lock-name');
    if (catModeEl) catModeEl.textContent = `${cat} × ${mode}`;
    if (nameEl)    nameEl.textContent    = game || '—';

    // Avatars face each other
    if (_guestAvatarHandle?.faceOpponent)   _guestAvatarHandle.faceOpponent();
    if (_opponentAvatarHandle?.faceOpponent) _opponentAvatarHandle.faceOpponent();

    // Maestro narrates (API)
    const tag  = PersonaState.get('tag') || 'Citizen';
    const rank = PersonaState.get('rank_intent') || 'SERF';
    Maestro.narrateGameLock(game, tag, rank, _opponentProfile);

    // Opponent API trash talk
    Opponent.showApiTrashTalk(game, cat, mode);

    // "ENTER THE FLOOR" button
    const enterBtn = Utils.el('btn-enter-floor');
    if (enterBtn) {
      const newBtn = enterBtn.cloneNode(true);
      enterBtn.parentNode.replaceChild(newBtn, enterBtn);
      newBtn.addEventListener('click', _resolveMatch);
    }
  }

  /* ── LOCK GRID CELL ──────────────────────────────────────────── */

  function _lockGridCell(row, col) {
    const gridEl = Utils.el('game-grid');
    if (!gridEl) return;

    const cells = gridEl.querySelectorAll('.grid-cell');
    cells.forEach(cell => {
      const isTarget = cell.dataset.row === String(row) && cell.dataset.col === String(col);
      if (isTarget) {
        cell.classList.add('locked');
        cell.classList.remove('guest-row','guest-col','opp-row','opp-col');
      } else {
        cell.classList.add('dimmed');
      }
    });

    Maestro.playGameLock();
    Utils.screenFlash('rgba(240,180,41,0.15)', 200);
  }

  /* ═══════════════════════════════════════════════════════════════
     MATCH RESULT
     ═══════════════════════════════════════════════════════════════ */

  async function _resolveMatch() {
    const result = MatchGridState.resolveMatchResult();
    const game   = MatchGridState.get('resolvedGame');
    const tag    = PersonaState.get('tag') || 'Citizen';
    const cat    = MatchGridState.get('guestCategoryChoice') || MatchGridState.get('opponentCategoryChoice');
    const mode   = MatchGridState.get('guestModeChoice')     || MatchGridState.get('opponentModeChoice');

    // Write to PersonaState
    PersonaState.setDemoMatch({
      game,
      category:      cat,
      mode,
      opponent_name: _opponentProfile.name,
      opponent_rank: _opponentProfile.rankLabel(),
      result,
    });

    // Show result screen
    await _showMatchResult(result, game, tag);
  }

  async function _showMatchResult(result, game, tag) {
    const resultEl   = Utils.el('matchresult');
    const flashEl    = Utils.el('result-flash');
    const titleEl    = Utils.el('result-title');
    const subtitleEl = Utils.el('result-subtitle');

    if (!resultEl) return;

    // Flash
    if (flashEl) {
      flashEl.classList.add(result === 'WIN' ? 'gold' : 'white');
    }

    Utils.show(resultEl);

    if (titleEl) {
      titleEl.textContent = result === 'WIN' ? 'VICTORY' : 'DEFEATED';
      titleEl.className   = `result-title ${result === 'WIN' ? 'win' : 'loss'}`;
    }

    if (subtitleEl) {
      subtitleEl.textContent = result === 'WIN'
        ? `${game} — ${tag} takes the floor.`
        : `${game} — ${_opponentProfile.name} holds this ground.`;
    }

    // Avatar animations
    if (result === 'WIN') {
      if (_guestAvatarHandle?.avatar)   _guestAvatarHandle.avatar.scale.setScalar(1.08);
      if (_opponentAvatarHandle?.avatar) _opponentAvatarHandle.avatar.traverse(c => {
        if (c.material) c.material.opacity = 0.6;
      });
    } else {
      if (_opponentAvatarHandle?.avatar) _opponentAvatarHandle.avatar.scale.setScalar(1.08);
      if (_guestAvatarHandle?.avatar)   _guestAvatarHandle.avatar.traverse(c => {
        if (c.material) c.material.opacity = 0.6;
      });
    }

    // Maestro narrates
    await Maestro.narrateResult(result, tag, _opponentProfile, game);

    // Auto-advance to pitch after 2.5s per spec
    setTimeout(async () => {
      await Maestro.narrateTransition();
      await Utils.waitFor(800);
      _transitionToPitch();
    }, 2500);
  }

  /* ── PITCH TRANSITION ────────────────────────────────────────── */

  function _transitionToPitch() {
    const matchresultEl = Utils.el('matchresult');
    const pitchEl       = Utils.el('membership-pitch');
    if (!pitchEl) return;

    // Fade out result screen
    Utils.fadeOut(matchresultEl, 300).then(() => {
      Utils.hide(matchresultEl);

      // Stop avatar render loops to free resources
      if (_guestAvatarHandle?.stopLoop)    _guestAvatarHandle.stopLoop();
      if (_opponentAvatarHandle?.stopLoop) _opponentAvatarHandle.stopLoop();

      // Init pitch
      MembershipPitch.init();
    });
  }

  /* ── PUBLIC API ──────────────────────────────────────────────── */
  return { init };

})();

window.MatchGrid = MatchGrid;
