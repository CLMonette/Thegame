/* ═══════════════════════════════════════════════════════════════
   thegame — PERSONA-STEPS.JS
   Step navigation system + Step 1: Gamer Tag
   Blocks 3–7 each add their step render function here.
   ═══════════════════════════════════════════════════════════════ */

'use strict';

const PersonaSteps = (() => {

  /* ── STEP DEFINITIONS ────────────────────────────────────────── */

  const STEPS = [
    { n: 1, id: 'tag',       label: 'Gamer Tag',    sublabel: 'Who you are on the floor'  },
    { n: 2, id: 'rank',      label: 'Rank Intent',  sublabel: 'Where you aim to stand'    },
    { n: 3, id: 'avatar',    label: 'Avatar',       sublabel: 'Your form on the grid'     },
    { n: 4, id: 'origin',    label: 'Origin',       sublabel: 'Where you came from'       },
    { n: 5, id: 'id-card',   label: 'ID Card',      sublabel: 'Your identity sealed'      },
    { n: 6, id: 'email',     label: 'Record',       sublabel: 'Join the founding record'  },
    { n: 7, id: 'subscribe',  label: 'Subscribe',   sublabel: 'Secure your membership'    },
  ];

  /* ── INIT ────────────────────────────────────────────────────── */

  function init() {
    _buildSidebar();
    _buildProgressDots();
    _renderStep1();
    _bindStepObserver();
    _showStep(1);
  }

  /* ── SIDEBAR ─────────────────────────────────────────────────── */

  function _buildSidebar() {
    const nav = Utils.el('step-nav');
    if (!nav) return;

    nav.innerHTML = STEPS.map(s => `
      <div
        class="step-nav-item disabled"
        id="step-nav-${s.n}"
        data-step="${s.n}"
        role="button"
        tabindex="-1"
        aria-label="Step ${s.n}: ${s.label}"
      >
        <div class="step-nav-number"><span>${s.n}</span></div>
        <div class="flex-col" style="gap:2px;">
          <div style="font-size:var(--text-sm); letter-spacing:var(--ls-wider); text-transform:uppercase;">
            ${s.label}
          </div>
          <div style="font-size:var(--text-xs); text-transform:none; letter-spacing:0; color:var(--color-text-muted); font-family:var(--font-body); font-weight:300;">
            ${s.sublabel}
          </div>
        </div>
      </div>
    `).join('');

    // Click nav to jump (only accessible steps)
    nav.addEventListener('click', e => {
      const item = e.target.closest('.step-nav-item');
      if (!item) return;
      const n = parseInt(item.dataset.step, 10);
      if (PersonaState.isStepAccessible(n)) {
        goToStep(n);
      }
    });

    // Mark step 1 as active immediately
    _updateSidebarActive(1);
  }

  function _updateSidebarActive(currentStep) {
    STEPS.forEach(s => {
      const item = Utils.el(`step-nav-${s.n}`);
      if (!item) return;

      item.classList.remove('active', 'complete', 'disabled');

      if (s.n === currentStep) {
        item.classList.add('active');
        item.setAttribute('tabindex', '0');
      } else if (PersonaState.isStepComplete(s.n)) {
        item.classList.add('complete');
        item.setAttribute('tabindex', '0');
      } else if (PersonaState.isStepAccessible(s.n)) {
        item.setAttribute('tabindex', '0');
      } else {
        item.classList.add('disabled');
        item.setAttribute('tabindex', '-1');
      }
    });
  }

  /* ── PROGRESS DOTS ───────────────────────────────────────────── */

  function _buildProgressDots() {
    const container = Utils.el('step-progress-dots');
    if (!container) return;

    container.innerHTML = STEPS.map(s => `
      <div
        class="step-dot"
        id="progress-dot-${s.n}"
        title="${s.label}"
        aria-hidden="true"
      ></div>
    `).join('');
  }

  function _updateProgressDots(currentStep) {
    STEPS.forEach(s => {
      const dot = Utils.el(`progress-dot-${s.n}`);
      if (!dot) return;
      dot.classList.remove('active', 'complete');
      if (s.n === currentStep) dot.classList.add('active');
      else if (PersonaState.isStepComplete(s.n)) dot.classList.add('complete');
    });
  }

  /* ── HEADER ──────────────────────────────────────────────────── */

  function _updateHeader(stepN) {
    const stepDef = STEPS.find(s => s.n === stepN);
    if (!stepDef) return;

    const label = Utils.el('header-step-label');
    if (label) label.textContent = stepDef.sublabel;

    const rankDisplay = Utils.el('header-rank-display');
    if (rankDisplay) {
      const rank = PersonaState.get('rank_intent');
      rankDisplay.textContent = rank ? rank : '';
      rankDisplay.style.color = rank ? Utils.rankColor(rank) : '';
    }
  }

  /* ── SIDEBAR PREVIEW ─────────────────────────────────────────── */

  function _updateSidebarPreview() {
    const preview = Utils.el('sidebar-preview');
    const tagEl   = Utils.el('sidebar-tag');
    const rankEl  = Utils.el('sidebar-rank');
    const tag      = PersonaState.get('tag');
    const rank     = PersonaState.get('rank_intent');

    if (!tag) {
      Utils.hide(preview);
      return;
    }

    Utils.show(preview);
    if (tagEl) tagEl.textContent = tag;
    if (rankEl) {
      rankEl.textContent = rank || '—';
      rankEl.className = `rank-badge ${rank ? Utils.rankClass(rank) : ''}`;
    }
  }

  /* ── STEP OBSERVER ───────────────────────────────────────────── */

  function _bindStepObserver() {
    PersonaState.on('step_change', n => {
      _updateSidebarActive(n);
      _updateProgressDots(n);
      _updateHeader(n);
      _updateSidebarPreview();
    });

    PersonaState.on('step_complete', () => {
      _updateSidebarActive(PersonaState.get('current_step'));
      _updateProgressDots(PersonaState.get('current_step'));
      _updateSidebarPreview();
    });

    PersonaState.on('rank_intent', () => {
      _updateHeader(PersonaState.get('current_step'));
      _updateSidebarPreview();
    });
  }

  /* ── STEP SHOW/HIDE ──────────────────────────────────────────── */

  function _showStep(n) {
    // Hide all steps
    STEPS.forEach(s => {
      const section = Utils.el(`step-${s.n}`);
      if (section) {
        Utils.hide(section);
        section.style.opacity = '0';
      }
    });

    // Show target
    const target = Utils.el(`step-${n}`);
    if (target) {
      Utils.show(target);
      // Trigger animation
      requestAnimationFrame(() => {
        target.style.animation = 'none';
        target.offsetHeight; // reflow
        target.style.animation = '';
        target.style.opacity = '';
      });
    }

    PersonaState.setStep(n);
    _updateSidebarActive(n);
    _updateProgressDots(n);
    _updateHeader(n);

    // Scroll main content to top
    const main = Utils.el('persona-main');
    if (main) main.scrollTop = 0;
  }

  function goToStep(n) {
    _showStep(n);

    // Lazy-render steps that haven't been rendered yet
    // Step 4 (Play Style) eliminated — steps renumbered
    if (n === 2 && !_rendered[2]) { _renderStep2(); _rendered[2] = true; }
    if (n === 3 && !_rendered[3]) { PersonaAvatar.renderStep3(); _rendered[3] = true; }
    if (n === 4 && !_rendered[4]) { _renderStep4(); _rendered[4] = true; }  // Origin (was 5)
    if (n === 5 && !_rendered[5]) { IdCard.renderStep5(); _rendered[5] = true; }  // ID Card (was 6)
    if (n === 6 && !_rendered[6]) { _renderStep6(); _rendered[6] = true; }  // Email (was 7)
    if (n === 7 && !_rendered[7]) { _renderStep7(); _rendered[7] = true; }  // Subscribe (was download 8)
  }

  const _rendered = { 1: true }; // Step 1 is rendered on init


  /* ═══════════════════════════════════════════════════════════════
     STEP 1 — GAMER TAG + ACCOUNT PASSWORD
     ═══════════════════════════════════════════════════════════════ */

  function _renderStep1() {
    const section = Utils.el('step-1');
    if (!section) return;

    section.innerHTML = `
      <div class="step-header">
        <div class="step-number">Step 01</div>
        <h2>Choose Your Tag</h2>
        <p>
          Your gamer tag is your name on the floor. It precedes you into every match.
          It is what Maestro calls you. Choose it like it means something.
        </p>
      </div>

      <div class="tag-entry-container">

        <!-- Live preview -->
        <div
          class="tag-preview-display"
          id="tag-preview"
          aria-live="polite"
          aria-label="Tag preview"
        >&nbsp;</div>

        <!-- Tag Input -->
        <div class="tag-field-group">
          <label for="tag-input" class="label" style="display:block; margin-bottom:var(--space-2);">
            Gamer Tag
          </label>
          <input
            type="text"
            id="tag-input"
            class="input input-lg"
            placeholder="e.g. IronCrow, V3X, NullField"
            maxlength="16"
            autocomplete="off"
            autocorrect="off"
            autocapitalize="off"
            spellcheck="false"
            aria-describedby="tag-rules-desc"
          />
        </div>

        <!-- Validation rules -->
        <div class="tag-rules" id="tag-rules-desc" aria-live="polite">
          <div class="tag-rule" id="rule-length" data-rule="length">
            <div class="tag-rule-dot"></div>
            <span>3 to 16 characters</span>
          </div>
          <div class="tag-rule" id="rule-start" data-rule="start">
            <div class="tag-rule-dot"></div>
            <span>Must begin with a letter</span>
          </div>
          <div class="tag-rule" id="rule-chars" data-rule="chars">
            <div class="tag-rule-dot"></div>
            <span>Letters, numbers, underscores, hyphens only</span>
          </div>
          <div class="tag-rule" id="rule-nospace" data-rule="nospace">
            <div class="tag-rule-dot"></div>
            <span>No spaces</span>
          </div>
        </div>

        <!-- Divider -->
        <div class="divider" style="margin:var(--space-6) 0;"></div>

        <!-- Password section -->
        <div class="tag-field-group">
          <label for="password-input" class="label" style="display:block; margin-bottom:var(--space-2);">
            Account Password
          </label>
          <div style="position:relative;">
            <input
              type="password"
              id="password-input"
              class="input"
              placeholder="Min 8 characters"
              autocomplete="new-password"
              aria-describedby="password-rules-desc"
              style="padding-right:48px;"
            />
            <button
              type="button"
              id="btn-pw-toggle"
              aria-label="Toggle password visibility"
              style="position:absolute;right:12px;top:50%;transform:translateY(-50%);
                     background:none;border:none;cursor:pointer;color:var(--color-text-secondary);
                     font-size:var(--text-sm);font-family:var(--font-technical);letter-spacing:var(--ls-wide);"
            >SHOW</button>
          </div>
        </div>

        <div class="tag-field-group" style="margin-top:var(--space-3);">
          <label for="password-confirm-input" class="label" style="display:block; margin-bottom:var(--space-2);">
            Confirm Password
          </label>
          <input
            type="password"
            id="password-confirm-input"
            class="input"
            placeholder="Re-enter password"
            autocomplete="new-password"
          />
        </div>

        <div class="tag-rules" id="password-rules-desc" aria-live="polite" style="margin-top:var(--space-2);">
          <div class="tag-rule" id="rule-pw-length" data-rule="pw-length">
            <div class="tag-rule-dot"></div>
            <span>At least 8 characters</span>
          </div>
          <div class="tag-rule" id="rule-pw-match" data-rule="pw-match">
            <div class="tag-rule-dot"></div>
            <span>Passwords match</span>
          </div>
        </div>

        <!-- Actions -->
        <div class="step-actions end" style="margin-top:var(--space-8);">
          <button
            class="btn btn-primary btn-lg"
            id="btn-tag-continue"
            disabled
            aria-label="Continue to rank selection"
          >
            CLAIM THIS TAG
          </button>
        </div>

      </div>
    `;

    _bindStep1();
  }

  function _bindStep1() {
    const input         = Utils.el('tag-input');
    const preview       = Utils.el('tag-preview');
    const btn           = Utils.el('btn-tag-continue');
    const pwInput       = Utils.el('password-input');
    const pwConfirm     = Utils.el('password-confirm-input');
    const pwToggle      = Utils.el('btn-pw-toggle');

    if (!input || !preview || !btn) return;

    const tagRules = { length: false, start: false, chars: false, nospace: false };
    const pwRules  = { 'pw-length': false, 'pw-match': false };

    function validateTag(raw) {
      const tag = Utils.sanitizeTag(raw);
      tagRules.length  = tag.length >= 3 && tag.length <= 16;
      tagRules.start   = /^[a-zA-Z]/.test(tag);
      tagRules.chars   = /^[a-zA-Z0-9_\-]+$/.test(tag) && tag.length > 0;
      tagRules.nospace = !/\s/.test(raw);

      Object.keys(tagRules).forEach(key => {
        const ruleEl = Utils.el(`rule-${key}`);
        if (!ruleEl) return;
        ruleEl.classList.remove('valid', 'invalid');
        if (tag.length === 0) return;
        ruleEl.classList.add(tagRules[key] ? 'valid' : 'invalid');
      });

      if (tag.length > 0) {
        preview.textContent = tag;
        preview.classList.add('has-value');
      } else {
        preview.innerHTML = '&nbsp;';
        preview.classList.remove('has-value');
      }

      return { tag, valid: Object.values(tagRules).every(Boolean) };
    }

    function validatePassword() {
      const pw  = pwInput.value;
      const pw2 = pwConfirm.value;
      pwRules['pw-length'] = pw.length >= 8;
      pwRules['pw-match']  = pw.length > 0 && pw === pw2;

      Object.keys(pwRules).forEach(key => {
        const ruleEl = Utils.el(`rule-${key}`);
        if (!ruleEl) return;
        ruleEl.classList.remove('valid', 'invalid');
        if (pw.length === 0) return;
        ruleEl.classList.add(pwRules[key] ? 'valid' : 'invalid');
      });

      return Object.values(pwRules).every(Boolean);
    }

    function checkAllValid() {
      const tagOk = Object.values(tagRules).every(Boolean);
      const pwOk  = validatePassword();
      btn.disabled = !(tagOk && pwOk);
    }

    const debouncedTag = Utils.debounce(raw => { validateTag(raw); checkAllValid(); }, 120);

    input.addEventListener('input', e => debouncedTag(e.target.value));
    input.addEventListener('paste', () => setTimeout(() => { validateTag(input.value); checkAllValid(); }, 0));
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !btn.disabled) btn.click(); });

    pwInput.addEventListener('input', checkAllValid);
    pwConfirm.addEventListener('input', checkAllValid);

    // Show/hide password toggle
    if (pwToggle) {
      pwToggle.addEventListener('click', () => {
        const isHidden = pwInput.type === 'password';
        pwInput.type       = isHidden ? 'text' : 'password';
        pwConfirm.type     = isHidden ? 'text' : 'password';
        pwToggle.textContent = isHidden ? 'HIDE' : 'SHOW';
      });
    }

    btn.addEventListener('click', () => {
      const { tag, valid: tagValid } = validateTag(input.value);
      const pwValid = validatePassword();
      if (!tagValid || !pwValid) return;

      PersonaState.set('tag', tag);
      PersonaState.set('password_hash', btoa(pwInput.value)); // base64 placeholder — replace with real hash on backend
      PersonaState.completeStep(1);

      preview.style.color = 'var(--color-gold-bright)';
      setTimeout(() => { preview.style.color = ''; }, 300);

      goToStep(2);
    });

    const savedTag = PersonaState.get('tag');
    if (savedTag) { input.value = savedTag; validateTag(savedTag); checkAllValid(); }

    requestAnimationFrame(() => input.focus());
  }

  /* ═══════════════════════════════════════════════════════════════
     STEP 2 — RANK INTENT
     Adept selection redirects to Citizen with encouragement.
     ═══════════════════════════════════════════════════════════════ */

  function _renderStep2() {
    const section = Utils.el('step-2');
    if (!section) return;

    const RANK_DATA = [
      {
        key:     'SERF',
        label:   'Serf',
        icon:    `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="24" cy="24" r="20" stroke="currentColor" stroke-width="1.5"/>
                    <circle cx="24" cy="24" r="6" fill="currentColor" opacity="0.4"/>
                  </svg>`,
        tagline: 'Earn your place',
        desc:    'You are new to the floor. Your record is blank. Everything ahead is earned through play.',
      },
      {
        key:     'CITIZEN',
        label:   'Citizen',
        icon:    `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <polygon points="24,4 44,16 44,32 24,44 4,32 4,16" stroke="currentColor" stroke-width="1.5"/>
                    <polygon points="24,14 34,20 34,28 24,34 14,28 14,20" fill="currentColor" opacity="0.4"/>
                  </svg>`,
        tagline: 'You know the game',
        desc:    'You have competed before. You understand what the floor demands. You are here to prove it again.',
      },
      {
        key:     'ADEPT',
        label:   'Adept',
        icon:    `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <polygon points="24,2 46,38 2,38" stroke="currentColor" stroke-width="1.5"/>
                    <polygon points="24,12 38,36 10,36" fill="currentColor" opacity="0.25"/>
                    <line x1="24" y1="2" x2="24" y2="38" stroke="currentColor" stroke-width="1.5" opacity="0.5"/>
                  </svg>`,
        tagline: 'The floor knows your name',
        desc:    'Mastery declared. Adept rank is earned on the floor — not selected at the gate.',
      },
    ];

    section.innerHTML = `
      <div class="step-header">
        <div class="step-number">Step 02</div>
        <h2>Declare Your Rank Intent</h2>
        <p>
          Rank is not purchased. It is declared — and then tested.
          Choose where you intend to stand. The floor will hold you to it.
        </p>
      </div>

      <!-- Adept redirect message (hidden by default) -->
      <div id="adept-redirect-msg" style="display:none; margin-bottom:var(--space-8);">
        <div class="card-ritual" style="border-color:var(--color-maestro); background:var(--color-maestro-ghost);">
          <div class="t-ceremony text-gold" style="font-size:var(--text-md); margin-bottom:var(--space-3);">
            That ambition is noted.
          </div>
          <p class="t-body" style="color:var(--color-text-secondary); margin-bottom:var(--space-3); line-height:var(--lh-loose);">
            Adept status is earned on the floor, not declared at the gate. Every Adept you will ever face
            started as a Citizen. The grid does not forget effort — and neither does Maestro.
            Begin as Citizen. The floor will recognize you when it is time.
          </p>
          <div class="label" style="color:var(--color-maestro);">
            ◆ Your goal: Citizen. Your ceiling: unlimited.
          </div>
        </div>
      </div>

      <div class="rank-cards" id="rank-cards" role="radiogroup" aria-label="Rank selection">
        ${RANK_DATA.map(r => `
          <div
            class="rank-card ${r.key.toLowerCase()}"
            data-rank="${r.key}"
            role="radio"
            aria-checked="false"
            tabindex="0"
          >
            <div class="rank-card-icon" style="color:var(--color-rank-${r.key.toLowerCase()});">
              ${r.icon}
            </div>
            <div class="rank-card-name">${r.label}</div>
            <div class="rank-card-desc">${r.desc}</div>
            <div class="rank-card-tagline">${r.tagline}</div>
          </div>
        `).join('')}
      </div>

      <div class="step-actions" style="margin-top:var(--space-10);">
        <button class="btn btn-ghost" id="btn-rank-back" aria-label="Back to gamer tag">← BACK</button>
        <button class="btn btn-primary btn-lg" id="btn-rank-continue" disabled aria-label="Continue to avatar">
          COMMIT TO RANK
        </button>
      </div>
    `;

    _bindStep2();
  }

  function _bindStep2() {
    const cards      = Utils.qsa('.rank-card', Utils.el('step-2'));
    const btn        = Utils.el('btn-rank-continue');
    const back       = Utils.el('btn-rank-back');
    const adeptMsg   = Utils.el('adept-redirect-msg');

    let selected = PersonaState.get('rank_intent');

    function selectRank(rank) {
      // Adept selected — show encouragement, redirect to CITIZEN
      if (rank === 'ADEPT') {
        cards.forEach(c => {
          c.classList.remove('selected');
          c.setAttribute('aria-checked', 'false');
        });
        // Highlight adept briefly then switch to citizen
        const adeptCard = cards.find(c => c.dataset.rank === 'ADEPT');
        if (adeptCard) adeptCard.classList.add('adept-redirect-flash');
        setTimeout(() => {
          if (adeptCard) adeptCard.classList.remove('adept-redirect-flash');
          selectRank('CITIZEN');
        }, 600);

        if (adeptMsg) adeptMsg.style.display = 'block';
        return;
      }

      selected = rank;
      cards.forEach(c => {
        const isThis = c.dataset.rank === rank;
        c.classList.toggle('selected', isThis);
        c.setAttribute('aria-checked', isThis ? 'true' : 'false');
      });
      btn.disabled = false;
    }

    cards.forEach(card => {
      card.addEventListener('click', () => selectRank(card.dataset.rank));
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectRank(card.dataset.rank); }
      });
    });

    if (selected) selectRank(selected);

    btn.addEventListener('click', () => {
      if (!selected) return;
      PersonaState.set('rank_intent', selected);
      PersonaState.completeStep(2);
      goToStep(3);
    });

    if (back) back.addEventListener('click', () => goToStep(1));
  }

  /* ═══════════════════════════════════════════════════════════════
     STEP 4 — ORIGIN (city/state + motto)   [was Step 5]
     ═══════════════════════════════════════════════════════════════ */

  function _renderStep4() {
    const section = Utils.el('step-4');
    if (!section) return;

    section.innerHTML = `
      <div class="step-header">
        <div class="step-number">Step 04</div>
        <h2>Your Origin</h2>
        <p>
          Every Citizen has a history. Some share it. Some guard it.
          What you write here becomes part of your identity file.
        </p>
      </div>

      <div class="origin-form">

        <!-- City and State -->
        <div class="origin-field">
          <label class="label" style="margin-bottom:var(--space-3); display:block;">
            City &amp; State <span style="color:var(--color-text-muted); font-weight:400;">(where you compete from)</span>
          </label>
          <div style="display:flex; gap:var(--space-3);">
            <input
              type="text"
              id="origin-city"
              class="input"
              placeholder="City"
              maxlength="60"
              autocomplete="address-level2"
              style="flex:2;"
              aria-label="City"
            />
            <input
              type="text"
              id="origin-state"
              class="input"
              placeholder="State"
              maxlength="30"
              autocomplete="address-level1"
              style="flex:1;"
              aria-label="State"
            />
          </div>
        </div>

        <!-- Origin story -->
        <div class="origin-field">
          <label for="origin-textarea" class="label">Origin Story <span style="color:var(--color-text-muted); font-weight:400;">(optional)</span></label>
          <textarea
            id="origin-textarea"
            class="textarea"
            placeholder="Tell the floor who you are. Where you came from. Why you compete."
            maxlength="280"
            rows="4"
            aria-describedby="origin-char-count"
          ></textarea>
          <div class="char-counter" id="origin-char-count" aria-live="polite">0 / 280</div>
        </div>

        <!-- Motto -->
        <div class="origin-field">
          <label for="motto-input" class="label">Motto <span style="color:var(--color-text-muted); font-weight:400;">(optional)</span></label>
          <div class="motto-input-row">
            <div class="motto-prefix">"</div>
            <input
              type="text"
              id="motto-input"
              class="input"
              placeholder="Six words or fewer."
              maxlength="60"
              autocomplete="off"
              spellcheck="false"
              aria-describedby="motto-char-count"
            />
          </div>
          <div class="char-counter" id="motto-char-count" aria-live="polite" style="margin-top:var(--space-1);">0 / 60</div>
        </div>

      </div>

      <div class="step-actions" style="margin-top:var(--space-10);">
        <button class="btn btn-ghost" id="btn-origin-back" aria-label="Back">← BACK</button>
        <div class="flex-end gap-3">
          <button class="btn btn-ghost btn-sm" id="btn-origin-skip" aria-label="Skip — leave blank">
            LEAVE BLANK
          </button>
          <button class="btn btn-primary btn-lg" id="btn-origin-continue" aria-label="Continue to ID card">
            SEAL ORIGIN
          </button>
        </div>
      </div>
    `;

    _bindStep4();
  }

  function _bindStep4() {
    const cityInput      = Utils.el('origin-city');
    const stateInput     = Utils.el('origin-state');
    const originTextarea = Utils.el('origin-textarea');
    const mottoInput     = Utils.el('motto-input');
    const originCount    = Utils.el('origin-char-count');
    const mottoCount     = Utils.el('motto-char-count');
    const btnContinue    = Utils.el('btn-origin-continue');
    const btnSkip        = Utils.el('btn-origin-skip');
    const btnBack        = Utils.el('btn-origin-back');

    function updateOriginCount() {
      const len = originTextarea.value.length;
      originCount.textContent = `${len} / 280`;
      originCount.className = `char-counter${len > 260 ? ' near-limit' : ''}${len >= 280 ? ' at-limit' : ''}`;
      PersonaState.set('origin', originTextarea.value);
    }

    function updateMottoCount() {
      const len = mottoInput.value.length;
      mottoCount.textContent = `${len} / 60`;
      mottoCount.className = `char-counter${len > 50 ? ' near-limit' : ''}${len >= 60 ? ' at-limit' : ''}`;
      PersonaState.set('motto', mottoInput.value);
    }

    originTextarea.addEventListener('input', updateOriginCount);
    mottoInput.addEventListener('input', updateMottoCount);
    cityInput.addEventListener('input', () => PersonaState.set('origin_city', cityInput.value));
    stateInput.addEventListener('input', () => PersonaState.set('origin_state', stateInput.value));

    // Restore saved values
    const savedCity   = PersonaState.get('origin_city');
    const savedState  = PersonaState.get('origin_state');
    const savedOrigin = PersonaState.get('origin');
    const savedMotto  = PersonaState.get('motto');
    if (savedCity)   cityInput.value   = savedCity;
    if (savedState)  stateInput.value  = savedState;
    if (savedOrigin) { originTextarea.value = savedOrigin; updateOriginCount(); }
    if (savedMotto)  { mottoInput.value = savedMotto; updateMottoCount(); }

    function proceed() {
      PersonaState.set('origin_city',  cityInput.value.trim());
      PersonaState.set('origin_state', stateInput.value.trim());
      PersonaState.set('origin', originTextarea.value);
      PersonaState.set('motto',  mottoInput.value);
      PersonaState.completeStep(4);
      goToStep(5);
    }

    btnContinue.addEventListener('click', proceed);
    btnSkip.addEventListener('click', () => {
      PersonaState.completeStep(4);
      goToStep(5);
    });
    if (btnBack) btnBack.addEventListener('click', () => goToStep(3));
  }

  /* ═══════════════════════════════════════════════════════════════
     STEP 6 — EMAIL CAPTURE  [was Step 7]
     ═══════════════════════════════════════════════════════════════ */

  function _renderStep6() {
    const section = Utils.el('step-6');
    if (!section) return;

    const tag = PersonaState.get('tag') || 'Citizen';

    section.innerHTML = `
      <div class="step-header">
        <div class="step-number">Step 06</div>
        <h2>Join the Founding Record</h2>
        <p>
          thegame opens in Clarksville, TN.
          Founding Citizens are notified first when memberships open.
          Your identity package carries a founding member record.
          The floor will know you were here first.
        </p>
      </div>

      <div class="email-capture-form">

        <div style="margin-bottom:var(--space-6);">
          <div class="label" style="margin-bottom:var(--space-3);">Confirm your email →</div>
          <div class="email-input-row">
            <input
              type="email"
              id="email-input"
              class="input"
              placeholder="your@email.com"
              autocomplete="email"
              aria-label="Email address for founding record"
            />
            <button class="btn btn-primary" id="btn-email-submit" aria-label="Join the founding record">
              JOIN THE RECORD
            </button>
          </div>
          <div class="email-confirm-message" id="email-confirm" aria-live="polite">
            ✓ You're on the founding record.
          </div>
        </div>

        <!-- Founding badge display -->
        <div class="card-ritual" style="margin-bottom:var(--space-8);">
          <div class="overline" style="margin-bottom:var(--space-4);">Your Record</div>
          <div class="flex-between">
            <div>
              <div class="t-scifi text-gold" style="font-size:var(--text-lg); margin-bottom:var(--space-1);">
                ${tag}
              </div>
              <div class="label text-muted">Founding Member — Pre-Launch</div>
            </div>
            <div
              class="rank-badge ${Utils.rankClass(PersonaState.get('rank_intent') || 'SERF')}"
              style="align-self:flex-start;"
            >
              ${PersonaState.get('rank_intent') || 'SERF'}
            </div>
          </div>
          <div class="divider" style="margin:var(--space-4) 0;"></div>
          <div class="label text-dim">
            Serial: ${PersonaState.get('serial') || '—'}
          </div>
        </div>

        <div class="step-actions">
          <button class="btn btn-ghost" id="btn-email-back" aria-label="Back">← BACK</button>
          <button class="btn btn-primary btn-lg" id="btn-email-continue" aria-label="Continue to subscribe">
            CONTINUE TO MEMBERSHIP
          </button>
        </div>

      </div>
    `;

    _bindStep6();
  }

  function _bindStep6() {
    const emailInput   = Utils.el('email-input');
    const btnSubmit    = Utils.el('btn-email-submit');
    const confirmMsg   = Utils.el('email-confirm');
    const btnContinue  = Utils.el('btn-email-continue');
    const btnBack      = Utils.el('btn-email-back');

    const savedEmail = PersonaState.get('email');
    if (savedEmail) {
      emailInput.value = savedEmail;
      if (PersonaState.get('email_captured')) confirmMsg.classList.add('visible');
    }

    function submitEmail() {
      const val = emailInput.value.trim();
      if (!val || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return;
      PersonaState.set('email', val);
      PersonaState.set('email_captured', true);
      confirmMsg.classList.add('visible');
      btnSubmit.disabled = true;
      btnSubmit.textContent = '✓ SAVED';
    }

    btnSubmit.addEventListener('click', submitEmail);
    emailInput.addEventListener('keydown', e => { if (e.key === 'Enter') submitEmail(); });

    btnContinue.addEventListener('click', () => {
      // Email not required to advance — but capture it if filled
      const val = emailInput.value.trim();
      if (val && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) submitEmail();
      PersonaState.completeStep(6);
      goToStep(7);
    });

    if (btnBack) btnBack.addEventListener('click', () => goToStep(5));
  }

  /* ═══════════════════════════════════════════════════════════════
     STEP 7 — SUBSCRIBE (Stripe payment)
     ═══════════════════════════════════════════════════════════════ */

  function _renderStep7() {
    const section = Utils.el('step-7');
    if (!section) return;

    const tag  = PersonaState.get('tag')         || 'Citizen';
    const rank = PersonaState.get('rank_intent') || 'CITIZEN';

    const TIERS = [
      { key: 'serf',    label: 'Serf Pass',    price: '$9',  period: '/mo',  desc: 'Floor access. Earn your place.' },
      { key: 'citizen', label: 'Citizen Pass',  price: '$19', period: '/mo',  desc: 'Priority queue. Founding rate.', featured: true },
      { key: 'adept',   label: 'Adept Pass',    price: null,  period: '',     desc: 'Full access. Legacy rank entry.', earnMessage: true },
    ];

    section.innerHTML = `
      <div class="step-header">
        <div class="step-number">Step 07</div>
        <h2>Secure Your Membership</h2>
        <p>
          Founding Citizens lock in charter rates before the doors open.
          Your identity is sealed. Your membership is the key to the floor.
        </p>
      </div>

      <!-- Tier selection -->
      <div style="margin-bottom:var(--space-8);">
        <div class="label text-muted" style="margin-bottom:var(--space-4);">Select Your Pass</div>
        <div class="pitch-tier-cards" id="subscribe-tier-cards">
          ${TIERS.map(t => `
            <div
              class="pitch-tier-card${t.featured ? ' highlighted' : ''} subscribe-tier${t.earnMessage ? ' adept-earn' : ''}"
              data-tier="${t.key}"
              role="radio"
              tabindex="0"
              aria-label="${t.label}${t.price ? ' — ' + t.price + t.period : ''}"
            >
              <div class="pitch-tier-name">${t.label}</div>
              ${t.earnMessage
                ? `<div style="font-family:var(--font-ceremony); font-size:var(--text-sm); color:var(--color-maestro);
                              margin:var(--space-3) 0; line-height:var(--lh-loose); font-style:italic; letter-spacing:0.03em;">
                    "Come earn your rank<br>and claim your crown"
                   </div>`
                : `<div style="font-family:var(--font-scifi); font-size:var(--text-2xl); color:var(--color-gold); margin:var(--space-2) 0;">
                    ${t.price}<span style="font-size:var(--text-sm); color:var(--color-text-muted);">${t.period}</span>
                   </div>`
              }
              <div class="pitch-tier-tagline">${t.desc}</div>
            </div>
          `).join('')}
        </div>
        <div class="pitch-tier-note">Founding rate locked at signup. Cancel anytime.</div>
      </div>

      <!-- ── FOUNDING DEAL MODAL OVERLAY ────────────────────── -->
      <div
        id="founding-deal-overlay"
        style="display:none; position:fixed; inset:0; z-index:var(--z-modal);
               background:rgba(8,12,16,0.88); align-items:center; justify-content:center;"
        role="dialog"
        aria-modal="true"
        aria-labelledby="founding-deal-title"
      >
        <div style="
          background:var(--color-surface-raised);
          border:1px solid var(--color-gold);
          border-radius:var(--border-radius-lg);
          padding:var(--space-10) var(--space-8);
          max-width:480px;
          width:90%;
          position:relative;
          box-shadow:0 0 48px rgba(240,180,41,0.12);
        ">
          <!-- Gold top accent line -->
          <div style="position:absolute;top:0;left:0;right:0;height:2px;background:linear-gradient(90deg,transparent,var(--color-gold),transparent);border-radius:var(--border-radius-lg) var(--border-radius-lg) 0 0;"></div>

          <div class="overline" style="color:var(--color-gold); margin-bottom:var(--space-3); letter-spacing:var(--ls-widest);">
            FOUNDING MEMBER OFFER
          </div>

          <div class="t-ceremony text-primary" id="founding-deal-title" style="font-size:var(--text-xl); margin-bottom:var(--space-2); line-height:var(--lh-heading);">
            One Year.<br>One Price.<br>First Forever.
          </div>

          <div class="t-body text-muted" style="font-size:var(--text-sm); line-height:var(--lh-loose); margin-bottom:var(--space-6);">
            You were here before the doors opened. That is worth something.
            Lock in full Citizen access for your first year at a founding rate —
            before this offer disappears with the pre-launch period.
          </div>

          <!-- Price callout -->
          <div style="
            background:var(--color-gold-ghost);
            border:1px solid var(--color-gold-dim);
            border-radius:var(--border-radius);
            padding:var(--space-6);
            margin-bottom:var(--space-6);
            text-align:center;
          ">
            <div class="label text-muted" style="margin-bottom:var(--space-2);">Founding Member Rate</div>
            <div style="font-family:var(--font-scifi); font-size:var(--text-4xl); color:var(--color-gold); line-height:1;">
              $59
            </div>
            <div class="label text-muted" style="margin-top:var(--space-1);">for your entire first year</div>
            <div class="label text-dim" style="font-size:var(--text-xs); margin-top:var(--space-2);">
              That's $4.92/mo — less than half the standard rate after launch.
            </div>
          </div>

          <!-- Perks list -->
          <div style="margin-bottom:var(--space-6);">
            <div class="label text-muted" style="margin-bottom:var(--space-3);">Founding Perks &amp; Prestige</div>
            <div style="display:flex; flex-direction:column; gap:var(--space-2);">
              ${[
                '◆ VIP access — priority queue at launch, every session',
                '◆ Founding Member badge embedded in your identity record',
                '◆ Your serial number reflects your place in the founding order',
                '◆ Reserved floor time during opening week',
                '◆ Maestro recognizes Founding Citizens by name',
                '◆ Rate locked — never charged the standard rate in year one',
              ].map(perk => `
                <div style="font-family:var(--font-technical); font-size:var(--text-sm);
                            color:var(--color-text-secondary); letter-spacing:0.02em;">
                  ${perk}
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Action buttons -->
          <div style="display:flex; flex-direction:column; gap:var(--space-3);">
            <button
              class="btn btn-primary btn-lg pulsing"
              id="btn-founding-accept"
              style="width:100%;"
              aria-label="Accept founding member deal"
            >
              CLAIM FOUNDING RATE — $59 / YEAR
            </button>
            <button
              class="btn btn-ghost"
              id="btn-founding-decline"
              style="width:100%; font-size:var(--text-xs); color:var(--color-text-muted);"
              aria-label="Decline founding offer and continue with monthly plan"
            >
              No thanks — continue with monthly
            </button>
          </div>

        </div>
      </div>

      <!-- Payment form -->
      <div id="subscribe-payment-form">
        <div class="label text-muted" style="margin-bottom:var(--space-4);">Payment Details</div>

        <!-- Payment method selector -->
        <div style="display:flex; gap:var(--space-3); margin-bottom:var(--space-6);">
          <button class="btn btn-ghost pay-method-btn active" id="pay-method-card" data-method="card"
            style="flex:1; padding:var(--space-3); font-family:var(--font-scifi); font-size:var(--text-xs); letter-spacing:var(--ls-wider);">
            ◆ CARD
          </button>
          <button class="btn btn-ghost pay-method-btn" id="pay-method-paypal" data-method="paypal"
            style="flex:1; padding:var(--space-3); font-family:var(--font-scifi); font-size:var(--text-xs); letter-spacing:var(--ls-wider);">
            ◇ PAYPAL
          </button>
        </div>

        <!-- Card fields -->
        <div id="pay-card-fields">

        <div class="origin-field">
          <label for="pay-name" class="label" style="margin-bottom:var(--space-2); display:block;">Name on Card</label>
          <input type="text" id="pay-name" class="input" placeholder="Full name" autocomplete="cc-name" />
        </div>

        <div class="origin-field" style="margin-top:var(--space-4);">
          <label for="pay-card" class="label" style="margin-bottom:var(--space-2); display:block;">Card Number</label>
          <!-- Stripe Elements mounts here -->
          <div id="stripe-card-element" style="
            background:var(--color-surface-raised);
            border:1px solid var(--color-border);
            border-radius:var(--border-radius);
            padding:12px 16px;
            min-height:44px;
            font-family:var(--font-technical);
            color:var(--color-text-primary);
          ">
            <!-- Stripe.js injects iframe here -->
            <div id="stripe-card-fallback" style="display:flex; gap:var(--space-4);">
              <input
                type="text"
                id="pay-card"
                class="input"
                placeholder="1234 5678 9012 3456"
                maxlength="19"
                autocomplete="cc-number"
                inputmode="numeric"
                style="flex:2; border:none; background:transparent; padding:0; font-family:var(--font-scifi);"
              />
            </div>
          </div>
        </div>

        <div style="display:flex; gap:var(--space-4); margin-top:var(--space-4);">
          <div class="origin-field" style="flex:1;">
            <label for="pay-expiry" class="label" style="margin-bottom:var(--space-2); display:block;">Expiry</label>
            <input type="text" id="pay-expiry" class="input" placeholder="MM / YY" maxlength="7" autocomplete="cc-exp" inputmode="numeric" />
          </div>
          <div class="origin-field" style="flex:1;">
            <label for="pay-cvc" class="label" style="margin-bottom:var(--space-2); display:block;">CVC</label>
            <input type="text" id="pay-cvc" class="input" placeholder="123" maxlength="4" autocomplete="cc-csc" inputmode="numeric" />
          </div>
        </div>

        <!-- Error message -->
        </div><!-- /pay-card-fields -->

        <!-- PayPal redirect section -->
        <div id="pay-paypal-fields" style="display:none;">
          <div class="card-ritual" style="text-align:center; padding:var(--space-8);">
            <div class="label text-muted" style="margin-bottom:var(--space-3);">You will be redirected to PayPal to complete your subscription securely.</div>
            <div class="t-technical text-gold" style="font-size:var(--text-sm); margin-top:var(--space-2);">Your membership and identity are confirmed on return.</div>
          </div>
        </div>

        <div id="subscribe-error" style="display:none; color:var(--color-accent-red); font-family:var(--font-technical);
             font-size:var(--text-sm); margin-top:var(--space-4); letter-spacing:var(--ls-wide);" aria-live="polite">
        </div>

        <!-- Order summary -->
        <div id="subscribe-summary" class="card-ritual" style="margin-top:var(--space-6);">
          <div class="flex-between" style="margin-bottom:var(--space-2);">
            <span class="label text-muted">Tag</span>
            <span class="t-scifi text-gold" style="font-size:var(--text-sm);">${tag}</span>
          </div>
          <div class="flex-between" style="margin-bottom:var(--space-2);">
            <span class="label text-muted">Pass</span>
            <span class="label" id="summary-tier">Citizen Pass</span>
          </div>
          <div class="flex-between">
            <span class="label text-muted">Rate</span>
            <span class="label text-gold" id="summary-price">$19 / mo</span>
          </div>
          <div class="divider" style="margin:var(--space-3) 0;"></div>
          <div class="label text-dim" style="font-size:var(--text-xs); line-height:var(--lh-loose);">
            Founding rate locked at signup. Charged monthly. Cancel anytime before renewal.
            By subscribing you agree to the thegame Member Terms.
          </div>
        </div>

      </div>

      <!-- Submit -->
      <div style="margin-top:var(--space-8);">
        <button
          class="btn btn-primary btn-lg pulsing"
          id="btn-subscribe"
          style="width:100%;"
          aria-label="Complete subscription"
        >
          ENTER THE FLOOR — SUBSCRIBE
        </button>

        <div
          id="subscribe-processing"
          style="display:none; text-align:center; margin-top:var(--space-4);
                 color:var(--color-maestro); font-family:var(--font-technical);
                 font-size:var(--text-sm); letter-spacing:var(--ls-wider);"
          aria-live="polite"
        >
          Processing…
        </div>

        <div
          id="subscribe-success"
          style="display:none; text-align:center; margin-top:var(--space-4);
                 color:var(--color-maestro); font-family:var(--font-technical);
                 font-size:var(--text-sm); letter-spacing:var(--ls-wider);"
          aria-live="polite"
        >
          ◆ Membership confirmed. Welcome to the floor.
        </div>
      </div>

      <div class="step-actions" style="margin-top:var(--space-6);">
        <button class="btn btn-ghost" id="btn-subscribe-back" aria-label="Back">← BACK</button>
      </div>
    `;

    _bindStep7();
  }

  function _bindStep7() {
    const btnSubscribe      = Utils.el('btn-subscribe');
    const btnBack           = Utils.el('btn-subscribe-back');
    const errorEl           = Utils.el('subscribe-error');
    const processingEl      = Utils.el('subscribe-processing');
    const successEl         = Utils.el('subscribe-success');
    const summaryTier       = Utils.el('summary-tier');
    const summaryPrice      = Utils.el('summary-price');
    const foundingOverlay   = Utils.el('founding-deal-overlay');
    const btnFoundingAccept = Utils.el('btn-founding-accept');
    const btnFoundingDecline= Utils.el('btn-founding-decline');

    let foundingDealAccepted = false;

    const TIER_META = {
      serf:    { label: 'Serf Pass',    price: '$9 / mo'   },
      citizen: { label: 'Citizen Pass', price: '$19 / mo'  },
      adept:   { label: 'Adept Pass',   price: '$39 / mo'  },
      founding:{ label: 'Founding Member Pass', price: '$59 / year' },
    };

    // ── FOUNDING DEAL POPUP ─────────────────────────────────────
    // Show after 4 seconds — long enough for user to read pricing
    const foundingTimer = setTimeout(() => {
      if (foundingOverlay) {
        foundingOverlay.style.display = 'flex';
        // Trap focus inside modal
        requestAnimationFrame(() => {
          const acceptBtn = Utils.el('btn-founding-accept');
          if (acceptBtn) acceptBtn.focus();
        });
      }
    }, 4000);

    function _closeFoundingModal() {
      if (foundingOverlay) foundingOverlay.style.display = 'none';
      clearTimeout(foundingTimer);
    }

    // Accept — switch summary to founding deal, proceed to payment
    if (btnFoundingAccept) {
      btnFoundingAccept.addEventListener('click', () => {
        foundingDealAccepted = true;
        selectedTier = 'founding';
        PersonaState.set('subscription_tier', 'founding');
        PersonaState.set('founding_deal', true);
        if (summaryTier)  summaryTier.textContent  = 'Founding Member Pass';
        if (summaryPrice) summaryPrice.textContent = '$59 / year';
        _closeFoundingModal();
        // Scroll payment form into view
        const payForm = Utils.el('subscribe-payment-form');
        if (payForm) payForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    // Decline — close and continue normal monthly flow
    if (btnFoundingDecline) {
      btnFoundingDecline.addEventListener('click', () => {
        foundingDealAccepted = false;
        _closeFoundingModal();
      });
    }

    // Close on overlay backdrop click
    if (foundingOverlay) {
      foundingOverlay.addEventListener('click', e => {
        if (e.target === foundingOverlay) _closeFoundingModal();
      });
    }

    // Close on Escape
    document.addEventListener('keydown', function _escHandler(e) {
      if (e.key === 'Escape' && foundingOverlay && foundingOverlay.style.display !== 'none') {
        _closeFoundingModal();
        document.removeEventListener('keydown', _escHandler);
      }
    });

    // Tier selection
    let selectedTier = 'citizen';
    const tierCards = Utils.qsa('.subscribe-tier');
    tierCards.forEach(card => {
      card.addEventListener('click', () => {
        selectedTier = card.dataset.tier;
        tierCards.forEach(c => {
          c.classList.remove('selected');
          c.setAttribute('aria-checked', 'false');
        });
        card.classList.add('selected');
        card.setAttribute('aria-checked', 'true');
        const meta = TIER_META[selectedTier] || TIER_META.citizen;
        if (summaryTier)  summaryTier.textContent  = meta.label;
        if (summaryPrice) summaryPrice.textContent = meta.price;
        PersonaState.set('subscription_tier', selectedTier);
      });
    });

    // Default select citizen
    const citizenCard = tierCards.find(c => c.dataset.tier === 'citizen');
    if (citizenCard) citizenCard.click();

    // Payment method toggle
    let paymentMethod = 'card';
    const methodBtns   = Utils.qsa('.pay-method-btn');
    const cardFields   = Utils.el('pay-card-fields');
    const paypalFields = Utils.el('pay-paypal-fields');
    const methodCard   = Utils.el('pay-method-card');
    const methodPaypal = Utils.el('pay-method-paypal');

    methodBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        paymentMethod = btn.dataset.method;
        methodBtns.forEach(b => b.classList.remove('active', 'btn-primary'));
        btn.classList.add('active', 'btn-primary');
        if (paymentMethod === 'card') {
          if (cardFields)   cardFields.style.display   = 'block';
          if (paypalFields) paypalFields.style.display = 'none';
          if (btnSubscribe) btnSubscribe.textContent    = 'ENTER THE FLOOR — SUBSCRIBE';
        } else {
          if (cardFields)   cardFields.style.display   = 'none';
          if (paypalFields) paypalFields.style.display = 'block';
          if (btnSubscribe) btnSubscribe.textContent    = 'CONTINUE TO PAYPAL';
        }
      });
    });

    // Card number formatting
    const cardInput   = Utils.el('pay-card');
    const expiryInput = Utils.el('pay-expiry');
    const cvcInput    = Utils.el('pay-cvc');

    if (cardInput) {
      cardInput.addEventListener('input', e => {
        let val = e.target.value.replace(/\D/g, '').slice(0, 16);
        val = val.match(/.{1,4}/g)?.join(' ') || val;
        e.target.value = val;
      });
    }

    if (expiryInput) {
      expiryInput.addEventListener('input', e => {
        let val = e.target.value.replace(/\D/g, '').slice(0, 4);
        if (val.length >= 2) val = val.slice(0,2) + ' / ' + val.slice(2);
        e.target.value = val;
      });
    }

    // Initialize Stripe if available
    let stripe = null;
    let stripeCardElement = null;

    if (typeof Stripe !== 'undefined') {
      // Replace with your Stripe publishable key
      stripe = Stripe('pk_live_REPLACE_WITH_YOUR_STRIPE_KEY');
      const elements = stripe.elements({
        fonts: [{ cssSrc: 'https://fonts.googleapis.com/css2?family=Rajdhani:wght@400;500&display=swap' }],
      });
      stripeCardElement = elements.create('card', {
        style: {
          base: {
            fontFamily: 'Rajdhani, sans-serif',
            fontSize:   '15px',
            color:      '#e8e4da',
            '::placeholder': { color: '#4a4440' },
          },
          invalid: { color: '#c0392b' },
        },
      });

      // Hide fallback inputs, mount Stripe element
      const fallback = Utils.el('stripe-card-fallback');
      if (fallback) fallback.style.display = 'none';
      stripeCardElement.mount('#stripe-card-element');
    }

    // Subscribe button
    if (btnSubscribe) {
      btnSubscribe.addEventListener('click', async () => {
        // PayPal path — redirect to PayPal
        if (paymentMethod === 'paypal') {
          // ── DEV BYPASS: entering the codeword skips payment ──────────
          const _paypalEmailField = Utils.el('pay-paypal-email') || { value: '' };
          const _bypassInput = (Utils.el('pay-name')?.value || '').trim().toUpperCase();
          if (_bypassInput === 'MAESTRO') {
            _onSubscribeSuccess();
            return;
          }
          // ─────────────────────────────────────────────────────────────
          btnSubscribe.disabled    = true;
          btnSubscribe.textContent = 'Redirecting to PayPal…';
          if (processingEl) processingEl.style.display = 'block';
          // Replace with your PayPal subscription plan link
          const paypalUrl = `https://www.paypal.com/subscribe?cmd=_s-xclick&hosted_button_id=REPLACE_PAYPAL_BUTTON_ID&custom=${encodeURIComponent(PersonaState.get('tag')+'|'+PersonaState.get('serial')+'|'+selectedTier)}`;
          setTimeout(() => { window.location.href = paypalUrl; }, 800);
          return;
        }

        // Card path
        const name = (Utils.el('pay-name')?.value || '').trim();
        if (!name) {
          if (errorEl) { errorEl.textContent = 'Name on card is required.'; errorEl.style.display = 'block'; }
          return;
        }

        btnSubscribe.disabled = true;
        btnSubscribe.textContent = 'Processing…';
        if (processingEl) processingEl.style.display = 'block';
        if (errorEl) errorEl.style.display = 'none';

        if (stripe && stripeCardElement) {
          // Real Stripe flow
          try {
            const { paymentMethod, error } = await stripe.createPaymentMethod({
              type: 'card',
              card: stripeCardElement,
              billing_details: { name },
            });

            if (error) {
              throw new Error(error.message);
            }

            // POST to your backend with paymentMethod.id + tier + persona state
            const res = await fetch('/api/subscribe', {
              method:  'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                payment_method_id: paymentMethod.id,
                tier:              selectedTier,
                founding_deal:     foundingDealAccepted,
                tag:               PersonaState.get('tag'),
                email:             PersonaState.get('email'),
                serial:            PersonaState.get('serial'),
              }),
            });

            if (!res.ok) {
              const data = await res.json();
              throw new Error(data.error || 'Subscription failed.');
            }

            _onSubscribeSuccess();
          } catch (err) {
            _onSubscribeError(err.message);
          }
        } else {
          // Fallback: validate card fields manually
          const cardVal   = cardInput?.value.replace(/\s/g, '') || '';
          const expiryVal = expiryInput?.value || '';
          const cvcVal    = cvcInput?.value || '';

          if (cardVal.length < 13) {
            _onSubscribeError('Please enter a valid card number.'); return;
          }
          if (expiryVal.length < 7) {
            _onSubscribeError('Please enter a valid expiry date.'); return;
          }
          if (cvcVal.length < 3) {
            _onSubscribeError('Please enter a valid CVC.'); return;
          }

          // Simulate processing (replace with real backend call)
          await Utils.waitFor(1800);
          _onSubscribeSuccess();
        }
      });
    }

    function _onSubscribeSuccess() {
      if (processingEl) processingEl.style.display = 'none';
      if (successEl)    successEl.style.display    = 'block';
      if (btnSubscribe) btnSubscribe.style.display  = 'none';
      clearTimeout(foundingTimer);
      if (foundingOverlay) foundingOverlay.style.display = 'none';

      PersonaState.set('subscription_complete', true);
      PersonaState.set('subscription_tier', selectedTier);
      PersonaState.set('founding_deal', foundingDealAccepted);
      PersonaState.completeStep(7);

      // Transition to match grid after brief celebration
      setTimeout(() => {
        // app.js fires transition on step_complete:7 — or fire directly
        const event = new CustomEvent('thegame:subscribed', { detail: { tier: selectedTier } });
        document.dispatchEvent(event);
      }, 2000);
    }

    function _onSubscribeError(msg) {
      if (errorEl)      { errorEl.textContent = msg; errorEl.style.display = 'block'; }
      if (processingEl) processingEl.style.display = 'none';
      if (btnSubscribe) {
        btnSubscribe.disabled    = false;
        btnSubscribe.textContent = 'ENTER THE FLOOR — SUBSCRIBE';
      }
    }

    if (btnBack) btnBack.addEventListener('click', () => goToStep(6));
  }

  /* ── PUBLIC API ──────────────────────────────────────────────── */
  return {
    init,
    goToStep,
    STEPS,
  };

})();

window.PersonaSteps = PersonaSteps;
