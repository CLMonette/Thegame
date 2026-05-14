/* ═══════════════════════════════════════════════════════════════
   thegame — ID-CARD.JS
   Step 6: ID Card preview + html2canvas portrait capture.
   Renders the ID card DOM element, captures it to PNG DataURL,
   stores in PersonaState.id_card_png.
   ═══════════════════════════════════════════════════════════════ */

'use strict';

const IdCard = (() => {

  /* ── RENDER STEP 6 ───────────────────────────────────────────── */

  function renderStep5() {
    const section = Utils.el('step-5');
    if (!section) return;

    section.innerHTML = `
      <div class="step-header">
        <div class="step-number">Step 05</div>
        <h2>Your Identity Card</h2>
        <p>
          This is what the floor knows about you.
          It travels with your identity package.
          Review it. Once you proceed, the record is sealed.
        </p>
      </div>

      <div class="id-card-preview-section">

        <!-- Live ID card preview -->
        <div class="id-card-preview-wrapper">
          <div id="id-card-live" class="id-card" role="img" aria-label="Your identity card">
            <!-- Populated by _populateCard() -->
          </div>
          <div class="label text-muted" style="text-align:center; margin-top:var(--space-3);">
            Identity Card — v1.0
          </div>
        </div>

        <!-- Notes / metadata -->
        <div class="id-card-notes">

          <div>
            <div class="overline" style="margin-bottom:var(--space-4);">Card Contents</div>
            <div class="flex-col gap-3">
              ${_metaRow('Tag',       'tag')}
              ${_metaRow('Rank',      'rank')}
              ${_metaRow('Play Style','style')}
              ${_metaRow('Motto',     'motto')}
              ${_metaRow('Serial',    'serial')}
              ${_metaRow('Status',    'status')}
            </div>
          </div>

          <div class="card-ritual" style="margin-top:var(--space-6);">
            <div class="overline" style="margin-bottom:var(--space-3);">Founding Member Record</div>
            <p class="t-body text-muted" style="font-size:var(--text-sm); line-height:var(--lh-loose);">
              A founding member badge is embedded in all pre-launch identity packages.
              The floor will know you were here before it opened.
            </p>
          </div>

          <!-- Capture status -->
          <div id="card-capture-status" class="label text-muted" aria-live="polite" style="min-height:20px;"></div>

        </div>
      </div>

      <div class="step-actions" style="margin-top:var(--space-10);">
        <button class="btn btn-ghost" id="btn-card-back" aria-label="Back">← BACK</button>
        <button class="btn btn-primary btn-lg" id="btn-card-continue" aria-label="Continue to record">
          SEAL THE CARD
        </button>
      </div>
    `;

    _populateCard();
    _captureCard();
    _bindStep6();
  }

  function _metaRow(label, id) {
    return `
      <div class="flex-between" style="padding:var(--space-2) 0; border-bottom:1px solid var(--color-border);">
        <span class="label text-muted">${label}</span>
        <span class="t-technical text-primary" id="meta-${id}" style="font-size:var(--text-sm);"></span>
      </div>
    `;
  }

  /* ── POPULATE CARD DOM ───────────────────────────────────────── */

  function _populateCard() {
    const card = Utils.el('id-card-live');
    if (!card) return;

    const s = PersonaState.getAll();
    const tag      = s.tag        || '—';
    const rank     = s.rank_intent|| 'SERF';
    const style    = s.play_style || '—';
    const motto    = s.motto      || '';
    const serial   = s.serial     || '—';
    const portrait = s.avatar_config?.portrait_blob || null;

    // Derive rank display label
    const rankClass = Utils.rankClass(rank);

    card.innerHTML = `
      <!-- Background texture -->
      <div class="bg-grid-texture" style="opacity:0.4;"></div>

      <!-- Watermark -->
      <div class="id-card-watermark">tg</div>

      <!-- Header row -->
      <div class="id-card-header">
        <div class="id-card-wordmark">thegame</div>
        <div class="id-card-badge">FOUNDING</div>
      </div>

      <!-- Avatar portrait zone -->
      <div class="id-card-avatar-zone" id="id-card-portrait-zone">
        ${portrait
          ? `<img src="${portrait}" alt="Avatar portrait" />`
          : `<svg width="40" height="50" viewBox="0 0 40 50" fill="none">
               <circle cx="20" cy="16" r="10" stroke="rgba(240,180,41,0.3)" stroke-width="1"/>
               <path d="M4 46 Q4 30 20 30 Q36 30 36 46" stroke="rgba(240,180,41,0.3)" stroke-width="1" fill="none"/>
             </svg>`
        }
      </div>

      <!-- Main info -->
      <div class="id-card-main">
        <div class="id-card-tag">${_escHtml(tag)}</div>
        <div class="id-card-rank">${rank} · ${_escHtml(style)}</div>
        ${motto ? `<div class="id-card-motto">"${_escHtml(motto)}"</div>` : ''}

        <!-- Attribute bars (mini) -->
        <div class="id-card-attrs" id="id-card-attrs-row">
          ${_attrMiniBar('COM', s.attributes?.COMBAT    ?? 50)}
          ${_attrMiniBar('INT', s.attributes?.INTELLECT ?? 50)}
          ${_attrMiniBar('REF', s.attributes?.REFLEX    ?? 50)}
        </div>
      </div>

      <!-- Footer -->
      <div class="id-card-footer">
        <div class="id-card-serial">${serial}</div>
        <div class="id-card-founding">PRE-LAUNCH</div>
      </div>
    `;

    // Populate metadata sidebar
    _setMeta('tag',    tag);
    _setMeta('rank',   rank);
    _setMeta('style',  style);
    _setMeta('motto',  motto || '—');
    _setMeta('serial', serial);
    _setMeta('status', '◆ Founding Member');

    const rankMeta = Utils.el('meta-rank');
    if (rankMeta) rankMeta.style.color = Utils.rankColor(rank);

    const statusMeta = Utils.el('meta-status');
    if (statusMeta) statusMeta.style.color = 'var(--color-gold-dim)';
  }

  function _attrMiniBar(label, value) {
    const pct = Math.round((value / 100) * 100);
    return `
      <div class="id-card-attr">
        <div class="id-card-attr-label">${label}</div>
        <div class="id-card-attr-value">${value}</div>
      </div>
    `;
  }

  function _setMeta(id, value) {
    const el = Utils.el(`meta-${id}`);
    if (el) el.textContent = value;
  }

  /* ── CAPTURE CARD ────────────────────────────────────────────── */

  async function _captureCard() {
    const statusEl = Utils.el('card-capture-status');
    if (statusEl) statusEl.textContent = 'Capturing card…';

    // First write the full card into the off-screen render target
    const renderTarget = Utils.el('id-card-render-target');
    if (!renderTarget) return;

    const s = PersonaState.getAll();
    const tag      = s.tag        || '—';
    const rank     = s.rank_intent|| 'SERF';
    const style    = s.play_style || '—';
    const motto    = s.motto      || '';
    const serial   = s.serial     || '—';
    const portrait = s.avatar_config?.portrait_blob || null;

    renderTarget.innerHTML = `
      <div class="id-card" style="
        width:360px; height:224px;
        background:linear-gradient(135deg,#0d1117 0%,#111823 50%,#0d1117 100%);
        border:1px solid rgba(240,180,41,0.4);
        border-radius:4px;
        padding:20px;
        position:relative;
        overflow:hidden;
        font-family:'Rajdhani',sans-serif;
      ">
        <!-- Watermark -->
        <div style="position:absolute;right:-20px;bottom:-20px;font-family:'Orbitron',monospace;font-size:96px;font-weight:900;color:rgba(240,180,41,0.04);user-select:none;">tg</div>

        <!-- Header -->
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px;">
          <div style="font-family:'Cinzel',serif;font-size:13px;font-weight:700;letter-spacing:0.15em;color:#f0b429;">thegame</div>
          <div style="font-family:'Rajdhani',sans-serif;font-size:9px;font-weight:700;letter-spacing:0.2em;text-transform:uppercase;color:#4a4440;border:1px solid rgba(240,180,41,0.15);padding:2px 6px;">FOUNDING</div>
        </div>

        <!-- Portrait zone -->
        <div style="position:absolute;right:20px;top:50%;transform:translateY(-50%);width:72px;height:88px;border:1px solid rgba(240,180,41,0.15);background:#1a2332;display:flex;align-items:center;justify-content:center;overflow:hidden;">
          ${portrait
            ? `<img src="${portrait}" style="width:100%;height:100%;object-fit:cover;" crossorigin="anonymous" />`
            : `<div style="color:rgba(240,180,41,0.3);font-size:28px;font-family:Cinzel,serif;">?</div>`
          }
        </div>

        <!-- Main info -->
        <div style="padding-right:88px;">
          <div style="font-family:'Orbitron',monospace;font-size:18px;font-weight:700;color:#f0b429;letter-spacing:0.06em;margin-bottom:4px;">${_escHtml(tag)}</div>
          <div style="font-family:'Rajdhani',sans-serif;font-size:10px;font-weight:700;letter-spacing:0.25em;text-transform:uppercase;color:#8a8070;margin-bottom:8px;">${rank} · ${_escHtml(style)}</div>
          ${motto ? `<div style="font-family:'Crimson Pro',serif;font-size:12px;font-style:italic;color:#8a8070;margin-bottom:12px;">"${_escHtml(motto)}"</div>` : ''}
          <div style="display:flex;gap:16px;">
            ${_inlineAttr('COM', s.attributes?.COMBAT    ?? 50)}
            ${_inlineAttr('INT', s.attributes?.INTELLECT ?? 50)}
            ${_inlineAttr('REF', s.attributes?.REFLEX    ?? 50)}
          </div>
        </div>

        <!-- Footer -->
        <div style="position:absolute;bottom:16px;left:20px;right:20px;display:flex;justify-content:space-between;align-items:flex-end;">
          <div style="font-family:'Rajdhani',sans-serif;font-size:9px;letter-spacing:0.15em;color:#4a4440;">${serial}</div>
          <div style="font-family:'Rajdhani',sans-serif;font-size:8px;letter-spacing:0.2em;text-transform:uppercase;color:rgba(240,180,41,0.6);border:1px solid rgba(240,180,41,0.15);padding:1px 4px;">PRE-LAUNCH</div>
        </div>
      </div>
    `;

    // Use html2canvas if available
    if (typeof html2canvas !== 'undefined') {
      try {
        const canvas = await html2canvas(renderTarget.firstElementChild, {
          backgroundColor: null,
          scale:           2,
          useCORS:         true,
          allowTaint:      true,
          logging:         false,
        });
        const dataUrl = canvas.toDataURL('image/png');
        PersonaState.set('id_card_png', dataUrl);
        if (statusEl) statusEl.textContent = '✓ Card captured.';

        // Update the live preview portrait if portrait exists but wasn't in live card
        const livePortraitZone = Utils.el('id-card-portrait-zone');
        if (livePortraitZone && PersonaState.get('avatar_config.portrait_blob')) {
          // Already set in _populateCard — nothing to do
        }
      } catch (err) {
        console.warn('[IdCard] html2canvas failed:', err);
        if (statusEl) statusEl.textContent = 'Card preview ready (capture unavailable).';
      }
    } else {
      // Fallback: use canvas portrait from Three.js renderer directly
      const portrait = PersonaState.get('avatar_config.portrait_blob');
      if (portrait) PersonaState.set('id_card_png', portrait);
      if (statusEl) statusEl.textContent = 'Card ready.';
    }
  }

  function _inlineAttr(label, value) {
    return `
      <div style="display:flex;flex-direction:column;gap:2px;">
        <div style="font-family:'Rajdhani',sans-serif;font-size:8px;letter-spacing:0.2em;text-transform:uppercase;color:#4a4440;">${label}</div>
        <div style="font-family:'Orbitron',monospace;font-size:13px;font-weight:600;color:rgba(240,180,41,0.6);">${value}</div>
      </div>
    `;
  }

  /* ── BIND STEP 6 ─────────────────────────────────────────────── */

  function _bindStep6() {
    const btnBack     = Utils.el('btn-card-back');
    const btnContinue = Utils.el('btn-card-continue');

    if (btnBack) {
      btnBack.addEventListener('click', () => PersonaSteps.goToStep(4));
    }

    if (btnContinue) {
      btnContinue.addEventListener('click', () => {
        PersonaState.completeStep(5);
        PersonaSteps.goToStep(6);
      });
    }
  }

  /* ── GENERATE CARD FOR PITCH SCREEN ─────────────────────────── */
  // Called by pitch.js to embed the ID card in the membership pitch.

  function renderCardForPitch(container) {
    if (!container) return;
    const s = PersonaState.getAll();
    const tag      = s.tag        || '—';
    const rank     = s.rank_intent|| 'SERF';
    const style    = s.play_style || '—';
    const motto    = s.motto      || '';
    const serial   = s.serial     || '—';
    const portrait = s.avatar_config?.portrait_blob || null;
    const match    = s.demo_match || null;

    container.innerHTML = `
      <div class="id-card" style="width:340px;">
        <div class="bg-grid-texture" style="opacity:0.4;"></div>
        <div class="id-card-watermark">tg</div>

        <div class="id-card-header">
          <div class="id-card-wordmark">thegame</div>
          <div class="id-card-badge">FOUNDING</div>
        </div>

        <div class="id-card-avatar-zone">
          ${portrait
            ? `<img src="${portrait}" alt="Portrait" />`
            : `<div style="color:rgba(240,180,41,0.3);font-size:24px;font-family:Cinzel,serif;display:flex;align-items:center;justify-content:center;height:100%;">?</div>`
          }
        </div>

        <div class="id-card-main">
          <div class="id-card-tag">${_escHtml(tag)}</div>
          <div class="id-card-rank">${rank} · ${_escHtml(style)}</div>
          ${motto ? `<div class="id-card-motto">"${_escHtml(motto)}"</div>` : ''}
          ${match ? `<div class="id-card-rank" style="color:var(--color-maestro-dim);margin-top:4px;">
            ${match.result === 'WIN' ? '◆' : '◇'} ${_escHtml(match.game)}
          </div>` : ''}
          <div class="id-card-attrs">
            ${_attrMiniBar('COM', s.attributes?.COMBAT    ?? 50)}
            ${_attrMiniBar('INT', s.attributes?.INTELLECT ?? 50)}
            ${_attrMiniBar('REF', s.attributes?.REFLEX    ?? 50)}
          </div>
        </div>

        <div class="id-card-footer">
          <div class="id-card-serial">${serial}</div>
          <div class="id-card-founding">PRE-LAUNCH</div>
        </div>
      </div>
    `;
  }

  /* ── UTILS ───────────────────────────────────────────────────── */

  function _escHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ── PUBLIC API ──────────────────────────────────────────────── */
  return {
    renderStep5,
    renderCardForPitch,
    captureCard: _captureCard,
  };

})();

window.IdCard = IdCard;
