/* ═══════════════════════════════════════════════════════════════
   thegame — AVATAR.JS
   Three.js avatar builder for Step 3.
   Handles: fallback procedural avatar, cosmetic material overrides
            (skin/hair/eye/outfit), RPM iframe, portrait capture.
   ═══════════════════════════════════════════════════════════════ */

'use strict';

const PersonaAvatar = (() => {

  /* ── CONSTANTS ───────────────────────────────────────────────── */

  const SKIN_TONES = [
    { hex: '#FDDBB4', label: 'Light I'   },
    { hex: '#EDB98A', label: 'Light II'  },
    { hex: '#C68642', label: 'Medium'    },
    { hex: '#8D5524', label: 'Tan'       },
    { hex: '#4A2912', label: 'Deep I'    },
    { hex: '#2C1505', label: 'Deep II'   },
  ];

  const EYE_COLORS = [
    { hex: '#5B3A1E', label: 'Brown'  },
    { hex: '#7B6A42', label: 'Hazel'  },
    { hex: '#3A6B3A', label: 'Green'  },
    { hex: '#3A6B8A', label: 'Blue'   },
    { hex: '#7A8A8A', label: 'Grey'   },
    { hex: '#C48A2A', label: 'Amber'  },
    { hex: '#6A3A8A', label: 'Violet' },
    { hex: '#C8C8C8', label: 'White'  },
  ];

  const BASE_MODELS = [
    { key: 'warrior_m',  label: 'Warrior (M)' },
    { key: 'warrior_f',  label: 'Warrior (F)' },
    { key: 'warrior_nb', label: 'Warrior (NB)' },
  ];

  const OUTFIT_STYLES = ['Standard', 'Combat', 'Dress'];

  /* ── STATE ───────────────────────────────────────────────────── */

  let _scene    = null;
  let _camera   = null;
  let _renderer = null;
  let _avatar   = null;   // THREE.Group — the loaded/built avatar
  let _animId   = null;   // requestAnimationFrame id
  let _canvas   = null;
  let _clock    = null;
  let _mode     = 'fallback'; // 'fallback' | 'rpm'
  let _portraitDebounce = null;

  /* ── STEP 3 RENDER ───────────────────────────────────────────── */

  function renderStep3() {
    const section = Utils.el('step-3');
    if (!section) return;

    const cfg = PersonaState.get('avatar_config');

    section.innerHTML = `
      <div class="step-header">
        <div class="step-number">Step 03</div>
        <h2>Build Your Form</h2>
        <p>
          This is how you appear on the floor.
          Customize your avatar — or import one from Ready Player Me.
          Your portrait is captured from the viewport below.
        </p>
      </div>

      <div class="avatar-builder">

        <!-- 3D Viewport -->
        <div>
          <div class="avatar-3d-viewport" id="avatar-3d-viewport">
            <!-- Loading state -->
            <div class="avatar-3d-loading" id="avatar-3d-loading">
              <div class="avatar-loading-ring"></div>
              <div class="label text-muted">Building avatar…</div>
            </div>
            <!-- Canvas injected by Three.js init -->
          </div>

          <!-- RPM toggle -->
          <div class="flex-center gap-3" style="margin-top:var(--space-4);">
            <div class="label text-dim">Use Ready Player Me instead</div>
            <button class="btn btn-ghost btn-sm" id="btn-rpm-toggle" aria-label="Switch to Ready Player Me">
              IMPORT RPM AVATAR
            </button>
          </div>
        </div>

        <!-- Controls -->
        <div class="avatar-controls" id="avatar-controls">

          <!-- Base model -->
          <div class="avatar-control-group">
            <div class="avatar-control-label">Base Model</div>
            <div class="model-cards" id="model-cards">
              ${BASE_MODELS.map(m => `
                <div
                  class="model-card${cfg.base_model === m.key ? ' selected' : ''}"
                  data-model="${m.key}"
                  role="button"
                  tabindex="0"
                  aria-label="${m.label}"
                >
                  ${m.label}
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Skin tone -->
          <div class="avatar-control-group">
            <div class="avatar-control-label">Skin Tone</div>
            <div class="skin-swatches" id="skin-swatches">
              ${SKIN_TONES.map(s => `
                <div
                  class="skin-swatch${cfg.skin_tone === s.hex ? ' selected' : ''}"
                  data-color="${s.hex}"
                  style="background:${s.hex};"
                  title="${s.label}"
                  role="button"
                  tabindex="0"
                  aria-label="Skin tone: ${s.label}"
                ></div>
              `).join('')}
            </div>
          </div>

          <!-- Hair color -->
          <div class="avatar-control-group">
            <div class="avatar-control-label">Hair Color</div>
            <div class="color-picker-row">
              <input
                type="color"
                id="hair-color-picker"
                value="${cfg.hair_color}"
                aria-label="Hair color"
              />
              <div
                class="label text-muted"
                id="hair-color-preview"
                style="font-size:var(--text-xs);"
              >${cfg.hair_color}</div>
            </div>
          </div>

          <!-- Eye color -->
          <div class="avatar-control-group">
            <div class="avatar-control-label">Eye Color</div>
            <div class="color-swatches" id="eye-swatches">
              ${EYE_COLORS.map(e => `
                <div
                  class="color-swatch${cfg.eye_color === e.hex ? ' selected' : ''}"
                  data-color="${e.hex}"
                  style="background:${e.hex};"
                  title="${e.label}"
                  role="button"
                  tabindex="0"
                  aria-label="Eye color: ${e.label}"
                ></div>
              `).join('')}
            </div>
          </div>

          <!-- Outfit primary -->
          <div class="avatar-control-group">
            <div class="avatar-control-label">Outfit — Primary Color</div>
            <div class="color-picker-row">
              <input
                type="color"
                id="outfit-primary-picker"
                value="${cfg.outfit_primary}"
                aria-label="Outfit primary color"
              />
              <div class="label text-muted" id="outfit-primary-preview" style="font-size:var(--text-xs);">
                ${cfg.outfit_primary}
              </div>
            </div>
          </div>

          <!-- Outfit accent -->
          <div class="avatar-control-group">
            <div class="avatar-control-label">Outfit — Accent Color</div>
            <div class="color-picker-row">
              <input
                type="color"
                id="outfit-accent-picker"
                value="${cfg.outfit_accent}"
                aria-label="Outfit accent color"
              />
              <div class="label text-muted" id="outfit-accent-preview" style="font-size:var(--text-xs);">
                ${cfg.outfit_accent}
              </div>
            </div>
          </div>

          <!-- Outfit style -->
          <div class="avatar-control-group">
            <div class="avatar-control-label">Outfit Style</div>
            <div class="outfit-styles" id="outfit-styles">
              ${OUTFIT_STYLES.map(s => `
                <div
                  class="outfit-style-card${cfg.outfit_style === s.toLowerCase() ? ' selected' : ''}"
                  data-style="${s.toLowerCase()}"
                  role="button"
                  tabindex="0"
                  aria-label="Outfit style: ${s}"
                >
                  ${s}
                </div>
              `).join('')}
            </div>
          </div>

        </div><!-- /avatar-controls -->
      </div><!-- /avatar-builder -->

      <!-- RPM iframe (hidden until toggled) -->
      <div id="rpm-wrapper" class="section-hidden" style="width:100%; height:60vh; margin-top:var(--space-6); border:1px solid var(--color-border); border-radius:var(--border-radius-lg); overflow:hidden; position:relative;">
        <!-- iframe injected on toggle -->
      </div>

      <div class="step-actions" style="margin-top:var(--space-8);">
        <button class="btn btn-ghost" id="btn-avatar-back" aria-label="Back">← BACK</button>
        <button class="btn btn-primary btn-lg" id="btn-avatar-continue" aria-label="Continue to play style">
          LOCK THIS FORM
        </button>
      </div>
    `;

    _initThreeJS();
    _bindControls();
  }

  /* ── THREE.JS INIT ───────────────────────────────────────────── */

  function _initThreeJS() {
    if (typeof THREE === 'undefined') {
      console.warn('[Avatar] Three.js not loaded — showing portrait placeholder.');
      _showPortraitPlaceholder();
      return;
    }

    const container = Utils.el('avatar-3d-viewport');
    if (!container) return;

    const w = container.clientWidth  || 400;
    const h = container.clientHeight || 500;

    // Renderer
    _renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    _renderer.setSize(w, h);
    _renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    _renderer.outputEncoding = THREE.sRGBEncoding;
    _renderer.shadowMap.enabled = true;
    _renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    _canvas = _renderer.domElement;
    container.appendChild(_canvas);

    // Scene
    _scene = new THREE.Scene();
    _scene.background = new THREE.Color(0x0d1117);

    // Camera — slight low angle (heroic framing per spec)
    _camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
    _camera.position.set(0, 1.4, 3.2);
    _camera.lookAt(0, 1.0, 0);

    // Lighting — blue-teal rim from left, warm fill from right, ambient low
    const ambient = new THREE.AmbientLight(0xffffff, 0.3);
    _scene.add(ambient);

    const rimLeft = new THREE.DirectionalLight(0x2ad4c4, 1.2); // teal rim
    rimLeft.position.set(-3, 2, 1);
    _scene.add(rimLeft);

    const fillRight = new THREE.DirectionalLight(0xf0b429, 0.6); // warm fill
    fillRight.position.set(3, 1, 2);
    _scene.add(fillRight);

    const backLight = new THREE.DirectionalLight(0x1a2a3a, 0.8);
    backLight.position.set(0, 3, -3);
    _scene.add(backLight);

    // Clock for idle animation
    _clock = new THREE.Clock();

    // Build procedural avatar
    _buildProceduralAvatar();

    // Hide loading
    const loadingEl = Utils.el('avatar-3d-loading');
    if (loadingEl) Utils.hide(loadingEl);

    // Render loop
    _startRenderLoop();

    // Resize observer
    _watchResize(container);
  }

  /* ── PROCEDURAL AVATAR ───────────────────────────────────────── */
  // Builds a stylized humanoid from Three.js primitives.
  // Mesh groups named per spec conventions:
  //   "body" = skin, "hair" = hair, "eyes" = eyes,
  //   "outfit" = outfit primary, "trim" = outfit accent

  function _buildProceduralAvatar() {
    if (_avatar) {
      _scene.remove(_avatar);
      _disposeGroup(_avatar);
    }

    const cfg = PersonaState.get('avatar_config');
    _avatar = new THREE.Group();
    _avatar.name = 'avatar_root';

    const skinColor    = new THREE.Color(cfg.skin_tone);
    const hairColor    = new THREE.Color(cfg.hair_color);
    const eyeColor     = new THREE.Color(cfg.eye_color);
    const outfitColor  = new THREE.Color(cfg.outfit_primary);
    const accentColor  = new THREE.Color(cfg.outfit_accent);

    // Materials
    const matSkin    = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.8, metalness: 0.0 });
    const matHair    = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.6, metalness: 0.1 });
    const matEye     = new THREE.MeshStandardMaterial({ color: eyeColor,  roughness: 0.2, metalness: 0.1 });
    const matOutfit  = new THREE.MeshStandardMaterial({ color: outfitColor, roughness: 0.7, metalness: 0.2 });
    const matAccent  = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.4, metalness: 0.5 });
    const matDark    = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });

    // Geometry factory
    function box(w, h, d) { return new THREE.BoxGeometry(w, h, d, 1, 1, 1); }
    function sphere(r, w, h) { return new THREE.SphereGeometry(r, w || 16, h || 12); }
    function cylinder(rt, rb, h, segs) { return new THREE.CylinderGeometry(rt, rb, h, segs || 12); }

    function mesh(geo, mat, name, px, py, pz) {
      const m = new THREE.Mesh(geo, mat);
      if (name) m.name = name;
      m.position.set(px || 0, py || 0, pz || 0);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    }

    // ── HEAD ──
    const headGroup = new THREE.Group();
    headGroup.name = 'head_group';
    headGroup.position.set(0, 1.72, 0);

    const head = mesh(sphere(0.18), matSkin, 'body', 0, 0, 0);
    headGroup.add(head);

    // Eyes
    const eyeGeo = sphere(0.028);
    const eyeL = mesh(eyeGeo, matEye, 'eyes', -0.065, 0.02, 0.155);
    const eyeR = mesh(eyeGeo, matEye, 'eyes',  0.065, 0.02, 0.155);
    headGroup.add(eyeL, eyeR);

    // Eye whites
    const eyeWhiteGeo = sphere(0.038);
    const matWhite = new THREE.MeshStandardMaterial({ color: 0xeeeeee });
    const ewL = mesh(eyeWhiteGeo, matWhite, 'body', -0.065, 0.02, 0.148);
    const ewR = mesh(eyeWhiteGeo, matWhite, 'body',  0.065, 0.02, 0.148);
    headGroup.add(ewL, ewR);

    // Brow ridge (subtle)
    const browGeo = box(0.08, 0.018, 0.03);
    const browL = mesh(browGeo, matSkin, 'body', -0.065, 0.058, 0.155);
    const browR = mesh(browGeo, matSkin, 'body',  0.065, 0.058, 0.155);
    browL.rotation.z =  0.15;
    browR.rotation.z = -0.15;
    headGroup.add(browL, browR);

    // Mouth line
    const mouthGeo = box(0.07, 0.010, 0.020);
    const mouth = mesh(mouthGeo, matDark, null, 0, -0.055, 0.158);
    headGroup.add(mouth);

    // Nose
    const noseGeo = box(0.025, 0.03, 0.028);
    const nose = mesh(noseGeo, matSkin, 'body', 0, -0.01, 0.172);
    headGroup.add(nose);

    // Ears
    const earGeo = sphere(0.035, 8, 6);
    const earL = mesh(earGeo, matSkin, 'body', -0.185, 0.005, 0.005);
    const earR = mesh(earGeo, matSkin, 'body',  0.185, 0.005, 0.005);
    headGroup.add(earL, earR);

    // Hair — varies slightly by base model
    const isFemale = cfg.base_model === 'warrior_f';
    const isNB     = cfg.base_model === 'warrior_nb';

    if (isFemale) {
      // Longer hair cap
      const hairCap = mesh(sphere(0.195, 16, 12), matHair, 'hair', 0, 0.04, -0.01);
      const hairBack = mesh(box(0.30, 0.45, 0.08), matHair, 'hair', 0, -0.18, -0.13);
      headGroup.add(hairCap, hairBack);
    } else if (isNB) {
      // Undercut + top
      const hairTop = mesh(box(0.28, 0.07, 0.26), matHair, 'hair', 0, 0.18, -0.02);
      hairTop.rotation.z = 0.05;
      headGroup.add(hairTop);
    } else {
      // Short cap
      const hairCap = mesh(sphere(0.195, 16, 12), matHair, 'hair', 0, 0.05, -0.02);
      // Clip lower half via scale
      hairCap.scale.set(1, 0.55, 1);
      hairCap.position.y = 0.09;
      headGroup.add(hairCap);
    }

    _avatar.add(headGroup);

    // ── NECK ──
    const neck = mesh(cylinder(0.065, 0.07, 0.14), matSkin, 'body', 0, 1.58, 0);
    _avatar.add(neck);

    // ── TORSO ──
    const torso = mesh(box(0.42, 0.52, 0.22), matOutfit, 'outfit', 0, 1.22, 0);
    _avatar.add(torso);

    // Chest accent stripe
    const chestStripe = mesh(box(0.38, 0.04, 0.24), matAccent, 'trim', 0, 1.35, 0.01);
    _avatar.add(chestStripe);

    // Collar
    const collar = mesh(cylinder(0.09, 0.10, 0.06), matAccent, 'trim', 0, 1.47, 0);
    _avatar.add(collar);

    // ── ARMS ──
    function buildArm(side) {
      const x = side * 0.30;
      const armGroup = new THREE.Group();

      const upper = mesh(cylinder(0.065, 0.07, 0.32), matOutfit, 'outfit', 0, -0.16, 0);
      const lower = mesh(cylinder(0.055, 0.065, 0.28), matSkin, 'body', 0, -0.44, 0);
      const hand  = mesh(sphere(0.065, 8, 6), matSkin, 'body', 0, -0.60, 0);

      // Accent cuff
      const cuff = mesh(cylinder(0.058, 0.065, 0.04), matAccent, 'trim', 0, -0.32, 0);

      armGroup.add(upper, lower, hand, cuff);
      armGroup.position.set(x, 1.30, 0);
      armGroup.rotation.z = side * -0.12; // slight outward lean

      return armGroup;
    }

    _avatar.add(buildArm(-1)); // left
    _avatar.add(buildArm( 1)); // right

    // ── WAIST / BELT ──
    const waist = mesh(box(0.40, 0.10, 0.21), matAccent, 'trim', 0, 0.92, 0);
    _avatar.add(waist);

    // ── LEGS ──
    function buildLeg(side) {
      const x = side * 0.12;
      const legGroup = new THREE.Group();

      const upper = mesh(cylinder(0.085, 0.09, 0.42), matOutfit, 'outfit', 0, -0.21, 0);
      const lower = mesh(cylinder(0.07, 0.085, 0.38), matOutfit, 'outfit', 0, -0.60, 0);
      const boot  = mesh(box(0.14, 0.10, 0.22), matDark, 'outfit', 0, -0.82, 0.03);
      const bootTop = mesh(cylinder(0.075, 0.08, 0.05), matAccent, 'trim', 0, -0.77, 0);

      legGroup.add(upper, lower, boot, bootTop);
      legGroup.position.set(x, 0.90, 0);

      return legGroup;
    }

    _avatar.add(buildLeg(-1));
    _avatar.add(buildLeg( 1));

    // ── GROUND SHADOW ──
    const shadowGeo  = new THREE.CircleGeometry(0.22, 24);
    const shadowMat  = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.18,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.002;
    _avatar.add(shadow);

    _scene.add(_avatar);
  }

  /* ── RENDER LOOP ─────────────────────────────────────────────── */

  function _startRenderLoop() {
    if (_animId) cancelAnimationFrame(_animId);

    function loop() {
      _animId = requestAnimationFrame(loop);
      if (!_renderer || !_scene || !_camera) return;

      // Idle rotation: ±5° on Y axis, 4s ease-in-out loop per spec
      if (_avatar && _clock) {
        const t = _clock.getElapsedTime();
        const angle = Math.sin(t * (Math.PI / 2)) * (5 * Math.PI / 180);
        _avatar.rotation.y = angle;
      }

      _renderer.render(_scene, _camera);
    }

    loop();
  }

  function stopRenderLoop() {
    if (_animId) {
      cancelAnimationFrame(_animId);
      _animId = null;
    }
  }

  /* ── MATERIAL OVERRIDES ──────────────────────────────────────── */
  // These apply live to the avatar's meshes by name convention.
  // Groups: skin/body, hair, eyes, outfit, trim/accent

  function _applyMaterialOverride(groupName, colorHex) {
    if (!_avatar) return;
    const color = new THREE.Color(colorHex);

    _avatar.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return;
      const name = (child.name || '').toLowerCase();

      let match = false;
      if (groupName === 'skin')   match = name.includes('skin') || name.includes('body');
      if (groupName === 'hair')   match = name.includes('hair');
      if (groupName === 'eyes')   match = name.includes('eye') && !name.includes('white');
      if (groupName === 'outfit') match = name.includes('outfit');
      if (groupName === 'trim')   match = name.includes('trim') || name.includes('accent');

      if (match) {
        if (child.material) {
          child.material = child.material.clone();
          child.material.color.set(color);
          child.material.needsUpdate = true;
        }
      }
    });

    _schedulePortraitCapture();
  }

  /* ── PORTRAIT CAPTURE ────────────────────────────────────────── */

  function _schedulePortraitCapture() {
    clearTimeout(_portraitDebounce);
    _portraitDebounce = setTimeout(_capturePortrait, 800);
  }

  function _capturePortrait() {
    if (!_renderer || !_scene || !_camera) return;
    // Render one frame, then grab the canvas data URL
    _renderer.render(_scene, _camera);
    const dataUrl = _renderer.domElement.toDataURL('image/png');
    PersonaState.setPortrait(dataUrl);
  }

  /* ── RPM IFRAME ──────────────────────────────────────────────── */

  function _initRPM() {
    const wrapper = Utils.el('rpm-wrapper');
    if (!wrapper || wrapper.querySelector('iframe')) return; // already injected

    const iframe = document.createElement('iframe');
    iframe.src = 'https://cesapheus.readyplayer.me/avatar?frameApi';
    iframe.style.cssText = 'width:100%;height:100%;border:none;';
    iframe.allow = 'camera *; microphone *';
    iframe.title = 'Ready Player Me avatar builder';
    wrapper.appendChild(iframe);

    // Listen for RPM postMessage
    window.addEventListener('message', _onRPMMessage);
  }

  function _onRPMMessage(event) {
    if (!event.data) return;
    let data;
    try {
      data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
    } catch { return; }

    if (data.eventName === 'v1.avatar.exported') {
      const url = data.data?.url;
      if (!url) return;
      PersonaState.patchAvatar({ source: 'rpm', rpm_url: url });
      // Switch back to showing 3D viewport with the RPM URL
      _mode = 'rpm';
      Utils.el('rpm-wrapper') && Utils.hide(Utils.el('rpm-wrapper'));
      Utils.el('avatar-3d-viewport') && Utils.show(Utils.el('avatar-3d-viewport'));
      // Show confirmation
      const rpmBtn = Utils.el('btn-rpm-toggle');
      if (rpmBtn) {
        rpmBtn.textContent = '✓ RPM AVATAR IMPORTED';
        rpmBtn.classList.add('btn-teal');
        rpmBtn.classList.remove('btn-ghost');
      }
      _schedulePortraitCapture();
    }
  }

  /* ── RESIZE ──────────────────────────────────────────────────── */

  function _watchResize(container) {
    if (!window.ResizeObserver) return;
    const ro = new ResizeObserver(entries => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (!_renderer || !_camera || width === 0 || height === 0) continue;
        _renderer.setSize(width, height);
        _camera.aspect = width / height;
        _camera.updateProjectionMatrix();
      }
    });
    ro.observe(container);
  }

  /* ── PORTRAIT PLACEHOLDER (no Three.js) ─────────────────────── */

  function _showPortraitPlaceholder() {
    const container = Utils.el('avatar-3d-viewport');
    if (!container) return;
    const loadingEl = Utils.el('avatar-3d-loading');
    if (loadingEl) Utils.hide(loadingEl);

    container.innerHTML = `
      <div class="flex-col flex-center h-full gap-4" style="padding:var(--space-8);">
        <svg width="80" height="100" viewBox="0 0 80 100" fill="none">
          <circle cx="40" cy="28" r="18" stroke="var(--color-gold-dim)" stroke-width="1.5"/>
          <path d="M10 95 Q10 60 40 60 Q70 60 70 95" stroke="var(--color-gold-dim)" stroke-width="1.5" fill="none"/>
        </svg>
        <div class="label text-muted">3D preview not available</div>
        <div class="t-body text-muted" style="font-size:var(--text-sm); text-align:center;">
          Your avatar settings are saved. Portrait will use default art.
        </div>
      </div>
    `;
  }

  /* ── BIND CONTROLS ───────────────────────────────────────────── */

  function _bindControls() {
    const section = Utils.el('step-3');
    if (!section) return;

    // Base model cards
    Utils.onDelegate(section, 'click', '.model-card', (e, card) => {
      Utils.qsa('.model-card', section).forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      PersonaState.patchAvatar({ base_model: card.dataset.model });
      _buildProceduralAvatar();
      _schedulePortraitCapture();
    });

    Utils.onDelegate(section, 'keydown', '.model-card', (e, card) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); }
    });

    // Skin swatches
    Utils.onDelegate(section, 'click', '.skin-swatch', (e, swatch) => {
      Utils.qsa('.skin-swatch', section).forEach(s => s.classList.remove('selected'));
      swatch.classList.add('selected');
      PersonaState.patchAvatar({ skin_tone: swatch.dataset.color });
      _applyMaterialOverride('skin', swatch.dataset.color);
    });

    Utils.onDelegate(section, 'keydown', '.skin-swatch', (e, s) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); s.click(); }
    });

    // Hair color picker
    const hairPicker = Utils.el('hair-color-picker');
    const hairPreview = Utils.el('hair-color-preview');
    if (hairPicker) {
      hairPicker.addEventListener('input', () => {
        const hex = hairPicker.value;
        if (hairPreview) hairPreview.textContent = hex;
        PersonaState.patchAvatar({ hair_color: hex });
        _applyMaterialOverride('hair', hex);
      });
    }

    // Eye swatches
    Utils.onDelegate(section, 'click', '.color-swatch', (e, swatch) => {
      Utils.qsa('.color-swatch', section).forEach(s => s.classList.remove('selected'));
      swatch.classList.add('selected');
      PersonaState.patchAvatar({ eye_color: swatch.dataset.color });
      _applyMaterialOverride('eyes', swatch.dataset.color);
    });

    Utils.onDelegate(section, 'keydown', '.color-swatch', (e, s) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); s.click(); }
    });

    // Outfit primary
    const outfitPrimaryPicker  = Utils.el('outfit-primary-picker');
    const outfitPrimaryPreview = Utils.el('outfit-primary-preview');
    if (outfitPrimaryPicker) {
      outfitPrimaryPicker.addEventListener('input', () => {
        const hex = outfitPrimaryPicker.value;
        if (outfitPrimaryPreview) outfitPrimaryPreview.textContent = hex;
        PersonaState.patchAvatar({ outfit_primary: hex });
        _applyMaterialOverride('outfit', hex);
      });
    }

    // Outfit accent
    const outfitAccentPicker  = Utils.el('outfit-accent-picker');
    const outfitAccentPreview = Utils.el('outfit-accent-preview');
    if (outfitAccentPicker) {
      outfitAccentPicker.addEventListener('input', () => {
        const hex = outfitAccentPicker.value;
        if (outfitAccentPreview) outfitAccentPreview.textContent = hex;
        PersonaState.patchAvatar({ outfit_accent: hex });
        _applyMaterialOverride('trim', hex);
      });
    }

    // Outfit style cards
    Utils.onDelegate(section, 'click', '.outfit-style-card', (e, card) => {
      Utils.qsa('.outfit-style-card', section).forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      PersonaState.patchAvatar({ outfit_style: card.dataset.style });
      // Outfit style affects mesh visibility — rebuild avatar
      _buildProceduralAvatar();
      _schedulePortraitCapture();
    });

    Utils.onDelegate(section, 'keydown', '.outfit-style-card', (e, c) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.click(); }
    });

    // RPM toggle
    const rpmToggle = Utils.el('btn-rpm-toggle');
    if (rpmToggle) {
      rpmToggle.addEventListener('click', () => {
        const wrapper  = Utils.el('rpm-wrapper');
        const viewport = Utils.el('avatar-3d-viewport');
        const controls = Utils.el('avatar-controls');
        if (!wrapper) return;

        const showing = !Utils.hasClass(wrapper, 'section-hidden');
        if (showing) {
          Utils.hide(wrapper);
          if (viewport) Utils.show(viewport);
          if (controls) Utils.show(controls);
          rpmToggle.textContent = 'IMPORT RPM AVATAR';
        } else {
          _initRPM();
          Utils.show(wrapper);
          if (viewport) Utils.hide(viewport);
          if (controls) Utils.hide(controls);
          rpmToggle.textContent = 'USE FALLBACK AVATAR';
        }
      });
    }

    // Back / Continue
    const btnBack     = Utils.el('btn-avatar-back');
    const btnContinue = Utils.el('btn-avatar-continue');

    if (btnBack) {
      btnBack.addEventListener('click', () => {
        stopRenderLoop();
        PersonaSteps.goToStep(2);
      });
    }

    if (btnContinue) {
      btnContinue.addEventListener('click', () => {
        // Capture portrait before advancing
        _capturePortrait();
        PersonaState.patchAvatar({ source: _mode });
        PersonaState.completeStep(3);
        stopRenderLoop();
        PersonaSteps.goToStep(4);
      });
    }
  }

  /* ── DISPOSE ─────────────────────────────────────────────────── */

  function _disposeGroup(group) {
    if (!group) return;
    group.traverse(child => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach(m => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    });
  }

  function dispose() {
    stopRenderLoop();
    if (_avatar) { _scene.remove(_avatar); _disposeGroup(_avatar); _avatar = null; }
    if (_renderer) { _renderer.dispose(); _renderer = null; }
    window.removeEventListener('message', _onRPMMessage);
  }

  /* ── MATCHGRID AVATAR LOAD ───────────────────────────────────── */
  // Called by matchgrid.js to spin up a guest avatar in a given container.
  // Returns the renderer so matchgrid can manage it independently.

  function createMatchAvatar(container, isGuest = true) {
    if (typeof THREE === 'undefined') return null;

    const w = container.clientWidth  || 300;
    const h = container.clientHeight || 500;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    container.appendChild(renderer.domElement);

    const scene  = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
    camera.position.set(0, 1.4, 3.2);
    camera.lookAt(0, 1.0, 0);

    // Lighting per spec
    scene.add(new THREE.AmbientLight(0xffffff, 0.25));

    if (isGuest) {
      const rimTeal = new THREE.DirectionalLight(0x2ad4c4, 1.2);
      rimTeal.position.set(-3, 2, 1);
      scene.add(rimTeal);
      const warmFill = new THREE.DirectionalLight(0xf0b429, 0.5);
      warmFill.position.set(3, 1, 2);
      scene.add(warmFill);
    } else {
      // Opponent: warm gold rim from right, cooler fill from left
      const rimGold = new THREE.DirectionalLight(0xf0b429, 1.2);
      rimGold.position.set(3, 2, 1);
      scene.add(rimGold);
      const coolFill = new THREE.DirectionalLight(0x3a6b8a, 0.5);
      coolFill.position.set(-3, 1, 2);
      scene.add(coolFill);
    }

    // Build avatar using current state (guest) or supplied config (opponent)
    const cfg = isGuest
      ? PersonaState.get('avatar_config')
      : { base_model: 'warrior_m', skin_tone: '#8D5524',
          hair_color: '#1a0a00', eye_color: '#5B3A1E',
          outfit_primary: '#1a1a0a', outfit_accent: '#C48A2A',
          outfit_style: 'combat' };

    const avatar = _buildAvatarFromConfig(cfg, scene);

    const clock = new THREE.Clock();
    const direction = isGuest ? 1 : -1; // idle rotation direction

    let animId;
    function loop() {
      animId = requestAnimationFrame(loop);
      const t = clock.getElapsedTime();
      // Idle: slow rotation ±5° opposite directions per spec
      avatar.rotation.y = direction * Math.sin(t * (Math.PI / 2)) * (5 * Math.PI / 180);
      renderer.render(scene, camera);
    }
    loop();

    // Resize
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(entries => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect;
          if (width === 0 || height === 0) continue;
          renderer.setSize(width, height);
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
        }
      });
      ro.observe(container);
    }

    return {
      renderer, scene, camera, avatar, clock,
      stopLoop: () => cancelAnimationFrame(animId),
      faceOpponent: () => { avatar.rotation.y = isGuest ? 0.3 : -0.3; },
      dispose: () => {
        cancelAnimationFrame(animId);
        _disposeGroup(avatar);
        renderer.dispose();
      },
    };
  }

  function _buildAvatarFromConfig(cfg, scene) {
    // Reuse the same procedural build but injected into an external scene
    const savedAvatar = _avatar;
    const savedScene  = _scene;
    _scene  = scene;
    _avatar = null;

    // Temporarily swap state for avatar_config if needed
    const origConfig = PersonaState.get('avatar_config');
    if (cfg !== origConfig) PersonaState.set('avatar_config', cfg);

    _buildProceduralAvatar();
    const built = _avatar;

    // Restore
    _avatar = savedAvatar;
    _scene  = savedScene;
    if (cfg !== origConfig) PersonaState.set('avatar_config', origConfig);

    return built;
  }

  /* ── PUBLIC API ──────────────────────────────────────────────── */
  return {
    renderStep3,
    stopRenderLoop,
    dispose,
    createMatchAvatar,
    capturePortrait: _capturePortrait,
  };

})();

window.PersonaAvatar = PersonaAvatar;
