/* ═══════════════════════════════════════════════════════════════
   thegame — PITCH.JS
   Fullscreen Citizen membership pitch.
   Triggered after match result auto-advance.
   Iris-wipe transition, ID card embed, charter tiers,
   email capture, download with demo_match, Maestro final line.
   ═══════════════════════════════════════════════════════════════ */

'use strict';

const MembershipPitch = (() => {

  /* ── INIT ────────────────────────────────────────────────────── */

  function init() {
    _render();
    _transition();
  }

  /* ── TRANSITION ──────────────────────────────────────────────── */

  function _transition() {
    const pitchEl = Utils.el('membership-pitch');
    if (!pitchEl) return;

    Utils.show(pitchEl);

    // Iris wipe: CSS clip-path circle expand per spec
    pitchEl.style.clipPath   = 'circle(0% at 50% 50%)';
    pitchEl.style.transition = 'clip-path 600ms cubic-bezier(0.16,1,0.3,1)';

    void pitchEl.offsetWidth; // reflow

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        pitchEl.style.clipPath = 'circle(150% at 50% 50%)';
      });
    });
  }

  /* ── RENDER ──────────────────────────────────────────────────── */

  function _render() {
    const pitchEl = Utils.el('membership-pitch');
    if (!pitchEl) return;

    const s        = PersonaState.getAll();
    const tag      = s.tag         || 'Citizen';
    const match    = s.demo_match  || null;
    const email    = s.email       || '';
    const captured = s.email_captured || false;

    pitchEl.innerHTML = _buildHTML(tag, match, email, captured);

    // Embed ID card (with demo_match data)
    const cardContainer = Utils.el('pitch-id-card-container');
    if (cardContainer) {
      IdCard.renderCardForPitch(cardContainer);
    }

    _bind(tag, captured);
  }

  /* ── HTML BUILDER ────────────────────────────────────────────── */

  function _buildHTML(tag, match, email, captured) {
    const matchRecord = match ? `
      <div style="margin-top:var(--space-4); text-align:center;">
        <div class="overline" style="margin-bottom:var(--space-2);">Match Record</div>
        <div class="t-scifi" style="font-size:var(--text-sm);
          color:${match.result === 'WIN' ? 'var(--color-gold)' : 'var(--color-accent-silver)'};
          letter-spacing:var(--ls-wide);">
          ${match.result === 'WIN' ? '◆ VICTORY' : '◇ DEFEATED'}
        </div>
        <div class="label text-muted" style="margin-top:var(--space-1);">
          ${_esc(match.game)} &middot; ${match.category} &times; ${match.mode}
        </div>
        <div class="label text-dim" style="margin-top:var(--space-1);">
          vs. ${_esc(match.opponent_name)} (${_esc(match.opponent_rank)})
        </div>
      </div>
    ` : '';

    const emailRow = captured ? '' : `
      <div class="email-input-row" id="pitch-email-input-row">
        <input
          type="email"
          id="pitch-email-input"
          class="input"
          placeholder="your@email.com"
          value="${_esc(email)}"
          autocomplete="email"
          aria-label="Email address"
        />
        <button class="btn btn-primary" id="btn-pitch-email">
          JOIN THE RECORD
        </button>
      </div>
      <button class="ghost-link" id="btn-pitch-skip-email">
        No thanks &mdash; just give me my identity
      </button>
    `;

    const emailConfirm = captured ? `
      <div class="email-confirm-message visible" aria-live="polite">
        &#x2713; You're on the founding record.
      </div>
    ` : `
      <div class="email-confirm-message" id="pitch-email-confirm" aria-live="polite"></div>
    `;

    return `
      <!-- Background atmosphere -->
      <div class="bg-grid-texture" style="opacity:0.25;position:fixed;inset:0;pointer-events:none;"></div>
      <div class="bg-radial-glow" style="position:fixed;inset:0;pointer-events:none;"></div>

      <!-- WORDMARK -->
      <div class="pitch-wordmark anim-fadeInUp">
        <div class="wordmark-large">thegame</div>
        <div class="founding-label">Founding Citizen</div>
      </div>

      <!-- BODY -->
      <div class="pitch-body">

        <!-- Left: ID Card -->
        <div class="pitch-id-card-wrapper anim-fadeInUp delay-1">
          <div id="pitch-id-card-container"></div>
          ${matchRecord}
        </div>

        <!-- Right: Offer -->
        <div class="pitch-offer anim-fadeInUp delay-2">

          <div>
            <div class="pitch-offer-heading">
              YOU WALKED THE FLOOR<br>BEFORE IT OPENED.
            </div>
            <div class="pitch-offer-subheading">That is not nothing.</div>
          </div>

          <div class="pitch-offer-body">
            thegame opens in Clarksville, TN. Founding Citizens lock in
            charter rates before the doors open. Your rank is a seed &mdash;
            not a guarantee. But seeds planted early grow deeper.
            Your identity package carries a founding member record.
            The floor will know you were here first.
          </div>

          <!-- Charter tiers -->
          <div>
            <div class="label text-muted" style="margin-bottom:var(--space-4);">Charter Tiers</div>
            <div class="pitch-tier-cards">
              <div class="pitch-tier-card">
                <div class="pitch-tier-name">Serf Pass</div>
                <div class="pitch-tier-tagline">Floor access. Earn your place.</div>
              </div>
              <div class="pitch-tier-card highlighted">
                <div class="pitch-tier-name">Citizen Pass</div>
                <div class="pitch-tier-tagline">Priority queue. Founding rate.</div>
              </div>
              <div class="pitch-tier-card">
                <div class="pitch-tier-name">Adept Pass</div>
                <div class="pitch-tier-tagline">Full access. Legacy rank entry.</div>
              </div>
            </div>
            <div class="pitch-tier-note">
              Rates and tiers finalized at launch. This is a reservation of interest.
            </div>
          </div>

          <!-- Email capture -->
          <div class="pitch-email-section">
            <div class="label text-muted">Notify me when memberships open &#x2192;</div>
            ${emailRow}
            ${emailConfirm}
          </div>

          <!-- Maestro final line -->
          <div class="pitch-maestro-line">
            "The grid remembers every player. Earned, not purchased."
          </div>

        </div>
      </div>

      <!-- DOWNLOAD -->
      <div class="pitch-download anim-fadeInUp delay-3">

        <div id="pitch-download-progress" style="display:none; flex-direction:column; align-items:center; gap:var(--space-3);">
          <div class="download-progress-bar">
            <div class="download-progress-fill" id="pitch-progress-fill"></div>
          </div>
          <div class="label text-muted" id="pitch-progress-label">Preparing&#x2026;</div>
        </div>

        <button
          class="btn btn-primary btn-lg pulsing"
          id="btn-pitch-download"
          aria-label="Download identity package for ${_esc(tag)}"
        >
          Download My Identity &#x2014; ${_esc(tag)}
        </button>

        <div
          id="pitch-download-complete"
          style="display:none; color:var(--color-maestro); font-family:var(--font-technical);
                 font-size:var(--text-sm); letter-spacing:var(--ls-wider); text-transform:uppercase;
                 text-align:center;"
          aria-live="polite"
        >
          Your identity is yours. See you on the floor.
        </div>

      </div>
    `;
  }

  /* ── BIND ────────────────────────────────────────────────────── */

  function _bind(tag, alreadyCaptured) {
    // Email submit
    const emailInput   = Utils.el('pitch-email-input');
    const emailBtn     = Utils.el('btn-pitch-email');
    const emailConfirm = Utils.el('pitch-email-confirm');
    const emailSkip    = Utils.el('btn-pitch-skip-email');
    const emailRow     = Utils.el('pitch-email-input-row');

    function _submitEmail() {
      if (!emailInput) return;
      const val = emailInput.value.trim();
      if (!val || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return;

      PersonaState.set('email', val);
      PersonaState.set('email_captured', true);

      if (emailRow)     emailRow.style.display     = 'none';
      if (emailSkip)    emailSkip.style.display    = 'none';
      if (emailConfirm) {
        emailConfirm.textContent = '✓ You\'re on the founding record.';
        emailConfirm.classList.add('visible');
      }
    }

    if (emailBtn)  emailBtn.addEventListener('click', _submitEmail);
    if (emailInput) {
      emailInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') _submitEmail();
      });
    }
    if (emailSkip) {
      emailSkip.addEventListener('click', () => {
        if (emailRow)  emailRow.style.display  = 'none';
        if (emailSkip) emailSkip.style.display = 'none';
      });
    }

    // Download button
    const dlBtn           = Utils.el('btn-pitch-download');
    const dlProgress      = Utils.el('pitch-download-progress');
    const dlProgressFill  = Utils.el('pitch-progress-fill');
    const dlProgressLabel = Utils.el('pitch-progress-label');
    const dlComplete      = Utils.el('pitch-download-complete');

    if (dlBtn) {
      dlBtn.addEventListener('click', async () => {
        dlBtn.disabled     = true;
        dlBtn.textContent  = 'Preparing\u2026';

        if (dlProgress) dlProgress.style.display = 'flex';

        // Progress relay — PersonaDownload drives progress internally,
        // we mirror it via a lightweight overlay here
        _animateLocalProgress(dlProgressFill, dlProgressLabel);

        await PersonaDownload.downloadWithMatchData();

        if (dlProgress)  dlProgress.style.display  = 'none';
        if (dlBtn)       dlBtn.style.display        = 'none';
        if (dlComplete)  dlComplete.style.display   = 'block';
      });
    }
  }

  /* ── PROGRESS ANIMATION ──────────────────────────────────────── */

  function _animateLocalProgress(fillEl, labelEl) {
    const stages = [
      { pct: 15,  label: 'Reading identity\u2026',  delay: 0   },
      { pct: 35,  label: 'Encoding portrait\u2026', delay: 300 },
      { pct: 60,  label: 'Sealing record\u2026',    delay: 700 },
      { pct: 80,  label: 'Packaging files\u2026',   delay: 1200},
      { pct: 95,  label: 'Compressing\u2026',       delay: 1800},
    ];

    stages.forEach(({ pct, label, delay }) => {
      setTimeout(() => {
        if (fillEl)  fillEl.style.width    = `${pct}%`;
        if (labelEl) labelEl.textContent   = label;
      }, delay);
    });
  }

  /* ── UTIL ────────────────────────────────────────────────────── */

  function _esc(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ── PUBLIC API ──────────────────────────────────────────────── */
  return { init };

})();

window.MembershipPitch = MembershipPitch;
