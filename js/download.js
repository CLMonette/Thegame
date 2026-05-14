/* ═══════════════════════════════════════════════════════════════
   thegame — DOWNLOAD.JS
   Step 8: PersonaPackageBuilder.
   Assembles and downloads the identity ZIP:
     - persona.json  (full state, includes demo_match)
     - portrait.png  (avatar portrait DataURL → blob)
     - id-card.png   (html2canvas capture → blob)
     - README.txt    (brief identity manifest)
   ═══════════════════════════════════════════════════════════════ */

'use strict';

const PersonaDownload = (() => {

  /* ── RENDER STEP 8 ───────────────────────────────────────────── */

  function renderStep8() {
    const section = Utils.el('step-8');
    if (!section) return;

    const tag = PersonaState.get('tag') || 'Citizen';

    section.innerHTML = `
      <div class="step-header">
        <div class="step-number">Step 08</div>
        <h2>Claim Your Identity</h2>
        <p>
          Your identity package is ready.
          It contains everything the floor knows about you.
          Download it. Keep it. It proves you were here first.
        </p>
      </div>

      <div class="download-section">

        <!-- Package contents list -->
        <div class="download-package-list" role="list" aria-label="Package contents">
          <div class="download-package-item" role="listitem">
            <span class="item-icon">{ }</span>
            <span>persona.json — full identity record + match data</span>
          </div>
          <div class="download-package-item" role="listitem">
            <span class="item-icon">◈</span>
            <span>portrait.png — avatar portrait image</span>
          </div>
          <div class="download-package-item" role="listitem">
            <span class="item-icon">▣</span>
            <span>id-card.png — identity card render</span>
          </div>
          <div class="download-package-item" role="listitem">
            <span class="item-icon">≡</span>
            <span>README.txt — identity manifest</span>
          </div>
        </div>

        <!-- Download button -->
        <div id="download-btn-wrapper">
          <button
            class="btn btn-primary btn-lg pulsing"
            id="btn-download-package"
            aria-label="Download identity package for ${Utils.sanitizeTag(tag)}"
          >
            Download My Identity — ${Utils.sanitizeTag(tag)}
          </button>
        </div>

        <!-- Progress indicator (hidden until started) -->
        <div class="download-progress" id="download-progress" aria-live="polite">
          <div class="download-progress-bar">
            <div class="download-progress-fill" id="download-progress-fill"></div>
          </div>
          <div class="label text-muted" id="download-progress-label">Preparing…</div>
        </div>

        <!-- Completion message -->
        <div
          id="download-complete-msg"
          class="label"
          style="display:none; color:var(--color-maestro); margin-top:var(--space-4); text-align:center; letter-spacing:var(--ls-wider);"
          aria-live="polite"
        >
          Your identity is yours. See you on the floor.
        </div>

        <!-- Proceed to MatchGrid -->
        <div style="margin-top:var(--space-8); display:none;" id="matchgrid-cta">
          <div class="divider" style="margin-bottom:var(--space-6);"></div>
          <div class="t-ceremony text-muted" style="font-size:var(--text-base); text-align:center; margin-bottom:var(--space-5); font-style:italic; letter-spacing:var(--ls-wide);">
            The floor is ready for you.
          </div>
          <div class="flex-center">
            <button
              class="btn btn-primary btn-lg"
              id="btn-enter-matchgrid"
              aria-label="Enter the Match Grid"
            >
              ENTER THE MATCH GRID
            </button>
          </div>
        </div>

      </div>

      <div class="step-actions" style="margin-top:var(--space-10);">
        <button class="btn btn-ghost" id="btn-download-back" aria-label="Back">← BACK</button>
      </div>
    `;

    _bindStep8();
  }

  /* ── BIND STEP 8 ─────────────────────────────────────────────── */

  function _bindStep8() {
    const btnDownload = Utils.el('btn-download-package');
    const btnBack     = Utils.el('btn-download-back');
    const btnEnter    = Utils.el('btn-enter-matchgrid');

    if (btnDownload) {
      btnDownload.addEventListener('click', async () => {
        btnDownload.disabled = true;
        btnDownload.textContent = 'Preparing…';
        await buildAndDownload();
      });
    }

    if (btnBack) {
      btnBack.addEventListener('click', () => PersonaSteps.goToStep(7));
    }

    if (btnEnter) {
      btnEnter.addEventListener('click', () => {
        PersonaState.completeStep(8);
        // app.js listens for step_complete:8 and triggers transition
      });
    }
  }

  /* ── BUILD AND DOWNLOAD ──────────────────────────────────────── */

  async function buildAndDownload() {
    const progressEl   = Utils.el('download-progress');
    const progressFill = Utils.el('download-progress-fill');
    const progressLabel= Utils.el('download-progress-label');
    const completeMsg  = Utils.el('download-complete-msg');
    const matchgridCta = Utils.el('matchgrid-cta');
    const btnWrapper   = Utils.el('download-btn-wrapper');

    function setProgress(pct, label) {
      if (progressFill) progressFill.style.width = `${pct}%`;
      if (progressLabel) progressLabel.textContent = label;
    }

    // Show progress
    if (progressEl) progressEl.classList.add('visible');

    setProgress(10, 'Reading identity state…');
    await Utils.waitFor(80);

    // 1. Build persona.json
    const personaJson = _buildPersonaJSON();
    setProgress(30, 'Assembling persona record…');
    await Utils.waitFor(80);

    // 2. Portrait PNG
    const portraitDataUrl = PersonaState.get('avatar_config.portrait_blob');
    setProgress(50, 'Encoding portrait…');
    await Utils.waitFor(80);

    // 3. ID card PNG
    const idCardDataUrl = PersonaState.get('id_card_png');
    setProgress(65, 'Encoding identity card…');
    await Utils.waitFor(80);

    // 4. README.txt
    const readmeTxt = _buildReadme(personaJson);
    setProgress(75, 'Writing manifest…');
    await Utils.waitFor(60);

    // 5. Assemble ZIP if JSZip available, otherwise multi-download fallback
    setProgress(85, 'Packaging files…');
    await Utils.waitFor(80);

    if (typeof JSZip !== 'undefined') {
      await _downloadZip(personaJson, portraitDataUrl, idCardDataUrl, readmeTxt, setProgress);
    } else {
      _downloadFallback(personaJson, portraitDataUrl, idCardDataUrl, readmeTxt);
    }

    setProgress(100, 'Complete.');
    await Utils.waitFor(400);

    // Show completion
    if (progressEl) progressEl.classList.remove('visible');
    if (completeMsg) completeMsg.style.display = 'block';
    if (matchgridCta) matchgridCta.style.display = 'block';
    if (btnWrapper) btnWrapper.style.display = 'none';

    PersonaState.set('download_complete', true);
    // completeStep(8) intentionally NOT called here.
    // It fires only when the user clicks ENTER THE MATCH GRID below.
  }

  /* ── ZIP BUILDER ─────────────────────────────────────────────── */

  async function _downloadZip(personaJson, portraitDataUrl, idCardDataUrl, readmeTxt, setProgress) {
    const zip = new JSZip();
    const tag = (PersonaState.get('tag') || 'citizen').toLowerCase();
    const folder = zip.folder(`thegame_${tag}`);

    // persona.json
    folder.file('persona.json', JSON.stringify(personaJson, null, 2));

    // portrait.png
    if (portraitDataUrl && portraitDataUrl.startsWith('data:')) {
      const portraitBlob = Utils.dataUrlToBlob(portraitDataUrl);
      folder.file('portrait.png', portraitBlob);
    }

    // id-card.png
    if (idCardDataUrl && idCardDataUrl.startsWith('data:')) {
      const cardBlob = Utils.dataUrlToBlob(idCardDataUrl);
      folder.file('id-card.png', cardBlob);
    }

    // README.txt
    folder.file('README.txt', readmeTxt);

    setProgress(92, 'Generating archive…');

    const blob = await zip.generateAsync({
      type:               'blob',
      compression:        'DEFLATE',
      compressionOptions: { level: 6 },
    }, metadata => {
      setProgress(92 + Math.round(metadata.percent * 0.08), 'Compressing…');
    });

    _triggerDownload(blob, `thegame_${tag}_identity.zip`);
  }

  /* ── FALLBACK: INDIVIDUAL DOWNLOADS ─────────────────────────── */

  function _downloadFallback(personaJson, portraitDataUrl, idCardDataUrl, readmeTxt) {
    const tag = (PersonaState.get('tag') || 'citizen').toLowerCase();

    // persona.json
    _triggerDownload(
      new Blob([JSON.stringify(personaJson, null, 2)], { type: 'application/json' }),
      `thegame_${tag}_persona.json`
    );

    // portrait.png
    if (portraitDataUrl && portraitDataUrl.startsWith('data:')) {
      setTimeout(() => {
        const link = document.createElement('a');
        link.href     = portraitDataUrl;
        link.download = `thegame_${tag}_portrait.png`;
        link.click();
      }, 300);
    }

    // README.txt
    setTimeout(() => {
      _triggerDownload(
        new Blob([readmeTxt], { type: 'text/plain' }),
        `thegame_${tag}_README.txt`
      );
    }, 600);
  }

  function _triggerDownload(blob, filename) {
    const url  = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href     = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  /* ── PERSONA JSON BUILD ──────────────────────────────────────── */

  function _buildPersonaJSON() {
    const state = PersonaState.toJSON();
    const s     = PersonaState.getAll();

    return {
      schema_version:   '1.0',
      generated_at:     new Date().toISOString(),
      session_id:       state.session_id,
      serial:           state.serial,
      founding_member:  true,

      identity: {
        tag:         state.tag,
        rank_intent: state.rank_intent,
        play_style:  state.play_style,
        motto:       state.motto,
        origin:      state.origin,
        origin_world:state.origin_world,
      },

      attributes: { ...state.attributes },

      avatar: {
        source:        state.avatar_config?.source,
        base_model:    state.avatar_config?.base_model,
        skin_tone:     state.avatar_config?.skin_tone,
        hair_color:    state.avatar_config?.hair_color,
        eye_color:     state.avatar_config?.eye_color,
        outfit_primary:state.avatar_config?.outfit_primary,
        outfit_accent: state.avatar_config?.outfit_accent,
        outfit_style:  state.avatar_config?.outfit_style,
        rpm_url:       state.avatar_config?.rpm_url || null,
      },

      contact: {
        email:          state.email || null,
        email_captured: state.email_captured || false,
      },

      demo_match: state.demo_match || null,

      meta: {
        created_at:   state.created_at,
        venue:        'thegame — Clarksville, TN',
        operator:     'Cesapheus Corporation LLC',
        build:        'PersonaSite v1.0 / MatchGrid v1.0',
        founding_note:'This identity was created during the pre-launch demo period. ' +
                      'Founding member status is embedded and will be recognized at launch.',
      },
    };
  }

  /* ── README.TXT ──────────────────────────────────────────────── */

  function _buildReadme(personaJson) {
    const id = personaJson.identity;
    const m  = personaJson.demo_match;
    const lines = [
      '═══════════════════════════════════════════════',
      'thegame — IDENTITY PACKAGE',
      'Cesapheus Corporation LLC | Clarksville, TN',
      '═══════════════════════════════════════════════',
      '',
      `Tag:           ${id.tag}`,
      `Rank Intent:   ${id.rank_intent}`,
      `Play Style:    ${id.play_style}`,
      `Motto:         ${id.motto ? '"' + id.motto + '"' : '(none)'}`,
      `Serial:        ${personaJson.serial}`,
      `Status:        Founding Member — Pre-Launch`,
      '',
      '───────────────────────────────────────────────',
      'PACKAGE CONTENTS',
      '───────────────────────────────────────────────',
      '',
      '  persona.json   —  Full identity record',
      '  portrait.png   —  Avatar portrait image',
      '  id-card.png    —  Identity card render',
      '  README.txt     —  This file',
      '',
    ];

    if (m) {
      lines.push('───────────────────────────────────────────────');
      lines.push('DEMO MATCH RECORD');
      lines.push('───────────────────────────────────────────────');
      lines.push('');
      lines.push(`  Game:      ${m.game}`);
      lines.push(`  Category:  ${m.category} × ${m.mode}`);
      lines.push(`  Opponent:  ${m.opponent_name} (${m.opponent_rank})`);
      lines.push(`  Result:    ${m.result}`);
      lines.push(`  Played:    ${m.played_at || '—'}`);
      lines.push('');
    }

    lines.push('───────────────────────────────────────────────');
    lines.push('NOTE');
    lines.push('───────────────────────────────────────────────');
    lines.push('');
    lines.push('This identity was created during the pre-launch');
    lines.push('demo period. Founding member status will be');
    lines.push('recognized when thegame opens.');
    lines.push('');
    lines.push('Earned, not purchased.');
    lines.push('');
    lines.push('═══════════════════════════════════════════════');
    lines.push(`Generated: ${new Date().toISOString()}`);

    return lines.join('\n');
  }

  /* ── PUBLIC API FOR PITCH.JS ─────────────────────────────────── */
  // pitch.js calls this after match to trigger re-download with demo_match included

  function downloadWithMatchData() {
    return buildAndDownload();
  }

  /* ── PUBLIC API ──────────────────────────────────────────────── */
  return {
    renderStep8,
    buildAndDownload,
    downloadWithMatchData,
  };

})();

window.PersonaDownload = PersonaDownload;
