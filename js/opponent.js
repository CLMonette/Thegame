/* ═══════════════════════════════════════════════════════════════
   thegame — OPPONENT.JS
   OpponentPersona: selection, name generation, attribute gen,
   reactive taunt pool, GLB loading with fallback.
   ═══════════════════════════════════════════════════════════════ */

'use strict';

/* ─── OPPONENT PROFILE CLASS ─────────────────────────────────────── */

class OpponentPersona {

  constructor(profile) {
    this.name         = profile.name;
    this.rank         = profile.rank;           // 'serf' | 'citizen' | 'adept'
    this.gender       = profile.gender;         // 'm' | 'f'
    this.glb_path     = profile.glb_path;
    this.attributes   = profile.attributes;
    this.origin_world = profile.origin_world;   // 'PROTON' | 'PHAZE'
    this.flavor       = profile.flavor;         // one-line lore text
    this.accent_color = profile.accent_color;   // CSS color string
  }

  rankLabel() {
    return this.rank.charAt(0).toUpperCase() + this.rank.slice(1);
  }

  rankBadgeClass() {
    return `rank-badge-${this.rank}`;
  }

  /* Taunt: select from pool by category × mode */
  getTaunt(category, mode) {
    const key = `${category}/${mode}`;
    const pool = TAUNT_POOL[key];
    if (!pool || pool.length === 0) return TAUNT_POOL['DEFAULT'][0];
    return pool[Math.floor(Math.random() * pool.length)];
  }
}


/* ─── OPPONENT MODULE ────────────────────────────────────────────── */

const Opponent = (() => {

  let _namesData = null;   // loaded from names.json
  let _current   = null;   // current OpponentPersona

  /* ── LOAD NAMES ──────────────────────────────────────────────── */

  async function loadNames() {
    if (_namesData) return _namesData;
    try {
      const res = await fetch('assets/opponents/names.json');
      if (!res.ok) throw new Error('names.json not found');
      _namesData = await res.json();
    } catch {
      // Inline fallback — same word lists baked in
      _namesData = {
        titles:   ['Vance','Mira','Pell','Sera','Dax','Lyra','Cael','Nyx',
                   'Rhen','Zora','Thane','Kira','Aldric','Vesper','Tarn','Isolde',
                   'Crix','Nara','Bram','Sorel','Oryn','Faye','Dusk','Vael'],
        surnames: ['Ironshard','Coldveil','Duskward','Grimtide','Ashborne','Steelmark',
                   'Voidcrest','Darkholm','Ironwall','Stormgate','Blackfen','Greymantle',
                   'Nightfall','Stonecleft','Frostline','Embervane','Coldforge','Dunmere',
                   'Ravenlock','Silverthorn','Cinderveil','Dreadmore','Halloway','Ironfen'],
      };
    }
    return _namesData;
  }

  /* ── SELECTION LOGIC ─────────────────────────────────────────── */
  // Spec: slight upward rank bias for drama.
  // SERF   → serf(35%) | citizen(65%)
  // CITIZEN → citizen(35%) | adept(65%)
  // ADEPT  → adept(100%)

  function selectRank(guestRankIntent) {
    const intent = (guestRankIntent || 'SERF').toUpperCase();
    const roll = Math.random();
    const rankMap = {
      SERF:    roll > 0.35 ? 'citizen' : 'serf',
      CITIZEN: roll > 0.35 ? 'adept'   : 'citizen',
      ADEPT:   'adept',
    };
    return rankMap[intent] || 'serf';
  }

  function selectGender() {
    return Math.random() > 0.5 ? 'm' : 'f';
  }

  function glbPath(rank, gender) {
    return `assets/opponents/opponent_${rank}_${gender}.glb`;
  }

  /* ── NAME GENERATION ─────────────────────────────────────────── */

  function generateName(names) {
    const titles   = names.titles   || ['Vance'];
    const surnames = names.surnames || ['Ironshard'];
    const title   = titles[Math.floor(Math.random() * titles.length)];
    const surname = surnames[Math.floor(Math.random() * surnames.length)];
    return `${title} ${surname}`;
  }

  /* ── ATTRIBUTE GENERATION ────────────────────────────────────── */
  // Cosmetic only. Slightly higher total than guest if rank is higher.

  function generateAttributes(opponentRank, guestRankIntent) {
    const rankLevels = { serf: 0, citizen: 1, adept: 2 };
    const guestLevel = rankLevels[(guestRankIntent || 'SERF').toLowerCase()] ?? 0;
    const oppLevel   = rankLevels[opponentRank] ?? 0;

    // Base total: 280 (slightly under guest's 300 budget default)
    // If opponent outranks guest: boost by 15 per rank level
    const bonus = Math.max(0, oppLevel - guestLevel) * 15;
    const targetTotal = 280 + bonus + Utils.randInt(-10, 10);

    // Distribute across 6 attributes randomly, clamped 20–90
    const keys = ['COMBAT','INTELLECT','REFLEX','ENDURANCE','FORTUNE','PRESENCE'];
    const attrs = {};
    let remaining = targetTotal;

    for (let i = 0; i < keys.length; i++) {
      if (i === keys.length - 1) {
        attrs[keys[i]] = Utils.clamp(remaining, 20, 90);
      } else {
        const share = Math.round(remaining / (keys.length - i));
        const val   = Utils.clamp(share + Utils.randInt(-15, 15), 20, 90);
        attrs[keys[i]] = val;
        remaining -= val;
      }
    }

    return attrs;
  }

  /* ── FLAVOR TEXT ─────────────────────────────────────────────── */

  function generateFlavor(name, rank, world) {
    const rankPhrases = {
      serf:    ['A newcomer to the grid.', 'The record is short. The ambition is not.',
                'Unproven. Watching. Ready.'],
      citizen: ['A known name on the floor.', 'The grid remembers this one.',
                'Earned rank. Now defending it.'],
      adept:   ['Few reach this standing.', 'The floor does not forget Adepts.',
                'This match was not chosen lightly.'],
    };
    const worldSuffix = {
      PROTON: ' From the order side.',
      PHAZE:  ' From the instinct side.',
    };
    const phrases = rankPhrases[rank] || rankPhrases.serf;
    const phrase  = phrases[Math.floor(Math.random() * phrases.length)];
    const suffix  = worldSuffix[world] || '';
    return phrase + suffix;
  }

  /* ── ACCENT COLOR ────────────────────────────────────────────── */

  function accentColor(rank) {
    const map = {
      serf:    'rgba(107,114,128,0.9)',
      citizen: 'rgba(240,180,41,0.9)',
      adept:   'rgba(42,212,196,0.9)',
    };
    return map[rank] || map.serf;
  }

  /* ── ORIGIN WORLD ────────────────────────────────────────────── */

  function randomWorld() {
    return Math.random() > 0.5 ? 'PROTON' : 'PHAZE';
  }

  /* ── SELECT OPPONENT (main entry point) ──────────────────────── */

  async function select(guestRankIntent) {
    const names  = await loadNames();
    const rank   = selectRank(guestRankIntent);
    const gender = selectGender();
    const world  = randomWorld();
    const name   = generateName(names);
    const attrs  = generateAttributes(rank, guestRankIntent);
    const flavor = generateFlavor(name, rank, world);

    const profile = {
      name,
      rank,
      gender,
      glb_path:     glbPath(rank, gender),
      attributes:   attrs,
      origin_world: world,
      flavor,
      accent_color: accentColor(rank),
    };

    _current = new OpponentPersona(profile);
    MatchGridState.set('opponent', _current);
    return _current;
  }

  /* ── LOAD OPPONENT GLB ───────────────────────────────────────── */
  // Attempts to load the GLB from assets/opponents/.
  // Falls back to PersonaAvatar.createMatchAvatar procedural build if absent.

  async function loadAvatar(container) {
    const opp = _current;
    if (!opp || !container) return null;

    // Try GLB first
    if (typeof THREE !== 'undefined') {
      try {
        const exists = await _checkFileExists(opp.glb_path);
        if (exists) {
          return await _loadGLB(opp.glb_path, container, false);
        }
      } catch { /* fall through */ }
    }

    // Fallback: procedural avatar from PersonaAvatar
    if (typeof PersonaAvatar !== 'undefined') {
      return PersonaAvatar.createMatchAvatar(container, false);
    }

    return null;
  }

  async function _checkFileExists(path) {
    try {
      const res = await fetch(path, { method: 'HEAD' });
      return res.ok;
    } catch { return false; }
  }

  async function _loadGLB(path, container, isGuest) {
    // THREE.js GLTFLoader is not in r128 base bundle.
    // If available as window.THREE.GLTFLoader, use it.
    // Otherwise fall through to procedural.
    if (!window.THREE || !THREE.GLTFLoader) {
      throw new Error('GLTFLoader not available');
    }

    return new Promise((resolve, reject) => {
      const loader = new THREE.GLTFLoader();
      loader.load(path, gltf => {
        // Minimal scene setup around the loaded GLTF
        const avatarHandle = PersonaAvatar.createMatchAvatar(container, isGuest);
        // Replace the procedural avatar with the loaded GLB
        if (avatarHandle && avatarHandle.scene) {
          avatarHandle.scene.add(gltf.scene);
        }
        resolve(avatarHandle);
      }, undefined, reject);
    });
  }

  /* ── RENDER OPPONENT INFO ────────────────────────────────────── */

  function renderInfoBar(opp) {
    const tagEl   = Utils.el('opponent-tag-display');
    const rankEl  = Utils.el('opponent-rank-badge');
    const attrsEl = Utils.el('opponent-attrs-mini');

    if (tagEl) {
      tagEl.textContent = opp.name;
      tagEl.style.color = opp.accent_color;
    }

    if (rankEl) {
      rankEl.textContent  = opp.rankLabel();
      rankEl.className    = `rank-badge ${opp.rankBadgeClass()}`;
    }

    if (attrsEl) {
      attrsEl.innerHTML = _renderMiniAttrs(opp.attributes, opp.accent_color);
    }
  }

  function _renderMiniAttrs(attrs, color) {
    const keys = ['COMBAT','INTELLECT','REFLEX'];
    const labels = { COMBAT: 'COM', INTELLECT: 'INT', REFLEX: 'REF' };
    return keys.map(k => {
      const pct = Math.round((attrs[k] / 100) * 100);
      return `
        <div class="attr-bar-mini-row">
          <div class="attr-bar-mini-label">${labels[k]}</div>
          <div class="attr-bar-mini-track">
            <div class="attr-bar-mini-fill" style="width:${pct}%;background:${color};"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  /* ── SHOW TAUNT ──────────────────────────────────────────────── */
  // Displays a taunt in the opponent taunt bar.
  // Appears 800ms after guest selection, stays 3s, fades.

  function showTaunt(category, mode) {
    const opp = _current;
    if (!opp) return;

    const tauntEl = Utils.el('opponent-taunt-bar');
    if (!tauntEl) return;

    const text = opp.getTaunt(category, mode);

    setTimeout(() => {
      tauntEl.textContent = text;
      tauntEl.style.color = opp.accent_color;
      tauntEl.classList.add('visible');

      setTimeout(() => {
        tauntEl.classList.remove('visible');
      }, 3000);
    }, 800);
  }

  /* ── SHOW API TRASH TALK ─────────────────────────────────────── */
  // Layer 3: opponent trash talk via Claude API, ambient.
  // Triggered after game lock, during "ENTER THE FLOOR" wait state.

  async function showApiTrashTalk(game, category, mode) {
    const opp = _current;
    if (!opp) return;

    const tauntEl = Utils.el('opponent-taunt-bar');
    if (!tauntEl) return;

    // Show hardcoded taunt immediately while API call is in flight
    showTaunt(category, mode);

    try {
      const systemPrompt =
        `You are ${opp.name}, a ranked player in thegame. ` +
        `Your rank: ${opp.rankLabel()}. Your origin: ${opp.origin_world}. ` +
        `The game you are about to play: ${game}. ` +
        `Category: ${category}. Mode: ${mode}. ` +
        `Speak one line of pre-match trash talk — in character. ` +
        `Style: cold, confident, specific to the game chosen. ` +
        `Max 15 words. No hedging. No friendliness. ` +
        `You are not evil. You are just better. For now.`;

      const response = await Promise.race([
        _callClaudeAPI(systemPrompt, `Generate ${opp.name}'s pre-match trash talk for ${game}.`),
        _timeout(3000),
      ]);

      if (response && response.trim()) {
        // Replace hardcoded taunt with API line
        setTimeout(() => {
          tauntEl.textContent = response.trim().replace(/^["']|["']$/g, '');
          tauntEl.style.color = opp.accent_color;
          tauntEl.classList.add('visible');
        }, 1200);
      }
    } catch {
      // Fallback already shown — silent fail
    }
  }

  async function _callClaudeAPI(systemPrompt, userContent) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model:      'claude-sonnet-4-6',
        max_tokens: 80,
        system:     systemPrompt,
        messages:   [{ role: 'user', content: userContent }],
      }),
    });
    if (!res.ok) throw new Error('API error');
    const data = await res.json();
    return data.content?.[0]?.text || '';
  }

  function _timeout(ms) {
    return new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
  }

  /* ── GET CURRENT ─────────────────────────────────────────────── */

  function getCurrent() {
    return _current;
  }

  /* ── PUBLIC API ──────────────────────────────────────────────── */
  return {
    select,
    loadAvatar,
    renderInfoBar,
    showTaunt,
    showApiTrashTalk,
    getCurrent,
    generateName,    // exposed for testing
    generateAttributes,
  };

})();


/* ─── TAUNT POOL ─────────────────────────────────────────────────── */
// All 16 category×mode combos, 2 taunts each. Spec verbatim.

const TAUNT_POOL = {
  'PHYSICAL/NAKED': [
    "The body doesn't lie. Neither does mine.",
    "Raw. I respect that. Not enough to lose, but I respect it.",
  ],
  'PHYSICAL/TOOL': [
    "Tools extend the self. Let's see how far yours reaches.",
    "Equipment is only as good as the hand holding it.",
  ],
  'PHYSICAL/MACHINE': [
    "VR. Smart. You're hiding your real reflexes.",
    "The machine doesn't get tired. I wonder if you do.",
  ],
  'PHYSICAL/ANIMAL': [
    "A living partner. Interesting choice. They can feel your fear.",
    "Respect the bond. Just don't expect me to.",
  ],
  'MENTAL/NAKED': [
    "The mind alone. This will be clean.",
    "No excuses in here. Just thought.",
  ],
  'MENTAL/TOOL': [
    "Old technology. Old strategy. Let's see if it's timeless.",
    "Tools for thinking. I prefer to think faster.",
  ],
  'MENTAL/MACHINE': [
    "Algorithm vs algorithm. One of us wrote ours. One didn't.",
    "Code doesn't have instinct. But you do. Use it.",
  ],
  'MENTAL/ANIMAL': [
    "Animal cognition. Deeper than most give credit for.",
    "Fascinating choice. Difficult to predict. Which is why you chose it.",
  ],
  'CHANCE/NAKED': [
    "Fortune decides. And fortune knows me well.",
    "Luck is just probability with a better publicist.",
  ],
  'CHANCE/TOOL': [
    "Old luck mechanics. I've studied the odds on all of them.",
    "The dice remember everyone who cursed them. Including me.",
  ],
  'CHANCE/MACHINE': [
    "Entropy as a weapon. I've worked with worse.",
    "Random seeds aren't random to someone who understands them.",
  ],
  'CHANCE/ANIMAL': [
    "Wild luck. My favorite kind.",
    "Animals know things about fortune that humans forgot.",
  ],
  'ARTS/NAKED': [
    "Expression without armor. I've been waiting for this.",
    "The stage is empty. Fill it. I'll be watching.",
  ],
  'ARTS/TOOL': [
    "Craft with tools. Let's see what you've made of yourself.",
    "Skill is the only currency that can't be borrowed.",
  ],
  'ARTS/MACHINE': [
    "Technology as art. You're speaking my language.",
    "The machine amplifies. What it amplifies is the question.",
  ],
  'ARTS/ANIMAL': [
    "Living art. The rarest kind. Don't waste it.",
    "Beauty through bond. This will be worth watching.",
  ],
  'DEFAULT': [
    "The grid knows what it's doing. Do you?",
    "Every match starts the same. Only the result differs.",
  ],
};

window.OpponentPersona = OpponentPersona;
window.Opponent        = Opponent;
window.TAUNT_POOL      = TAUNT_POOL;
