/* ═══════════════════════════════════════════════════════════════
   thegame — STATE.JS
   Single source of truth for PersonaState + MatchGridState
   All UI is driven from state. No DOM state.
   ═══════════════════════════════════════════════════════════════ */

'use strict';

/* ─── PERSONA STATE ──────────────────────────────────────────────── */

const PersonaState = (() => {

  const _defaultState = () => ({
    // Meta
    session_id:       null,     // generated on init
    serial:           null,     // identity serial number
    created_at:       null,     // ISO timestamp
    founding_member:  true,     // silently embedded on all demo personas

    // Step completion flags
    steps_complete: {
      1: false,  // tag + password
      2: false,  // rank
      3: false,  // avatar
      4: false,  // origin (city/state + motto)
      5: false,  // id card
      6: false,  // email
      7: false,  // subscribe
    },
    current_step: 1,

    // Step 1 — Gamer Tag
    tag: '',                    // validated gamer tag

    // Step 2 — Rank Intent
    rank_intent: null,          // 'SERF' | 'CITIZEN' | 'ADEPT'

    // Step 3 — Avatar
    avatar_config: {
      source:           'fallback',  // 'fallback' | 'rpm'
      base_model:       'warrior_m', // 'warrior_m' | 'warrior_f' | 'warrior_nb'
      skin_tone:        '#c68642',   // hex — medium default
      hair_color:       '#1a0a00',   // hex — near black
      eye_color:        '#5b3a1e',   // hex — brown
      outfit_primary:   '#1a2a3a',   // hex
      outfit_accent:    '#f0b429',   // hex
      outfit_style:     'standard',  // 'standard' | 'combat' | 'dress'
      rpm_url:          null,        // RPM avatar URL if used
      glb_blob:         null,        // ArrayBuffer — loaded GLB
      portrait_blob:    null,        // DataURL — captured PNG portrait
    },

    // Step 4 — Play Style + Attributes
    play_style:   null,         // 'AGGRESSOR' | 'STRATEGIST' | 'WILDCARD' | 'PHANTOM'
    attributes: {
      COMBAT:    50,
      INTELLECT: 50,
      REFLEX:    50,
      ENDURANCE: 50,
      FORTUNE:   50,
      PRESENCE:  50,
    },
    // Points budget: 300 total. Default spread is 6×50=300. Exactly balanced.
    attributes_total: 300,
    attributes_budget: 300,

    // Step 5 — Origin + Motto
    origin:       '',           // max 280 chars
    motto:        '',           // max 60 chars
    origin_world: null,         // 'PROTON' | 'PHAZE' | null (optional lore pick)

    // Step 6 — ID Card
    id_card_png:  null,         // DataURL — html2canvas output

    // Step 7 — Email
    email:        '',
    email_captured: false,

    // Step 7 — Subscribe
    subscription_complete: false,
    subscription_tier:     null,   // 'serf' | 'citizen' | 'adept' | 'founding'
    founding_deal:         false,
    password_hash:         null,   // base64 placeholder (backend should hash properly)

    // Origin location
    origin_city:           '',
    origin_state:          '',

    // Match data (written by matchgrid/result)
    demo_match: null,           // { game, category, mode, opponent_name, opponent_rank, result }
  });

  let _state = _defaultState();
  const _listeners = new Map();

  /* ── INIT ────────────────────────────────────────────────────── */

  function init() {
    _state = _defaultState();
    _state.session_id = _generateSessionId();
    _state.serial = Utils.generateSerial();
    _state.created_at = new Date().toISOString();
    _persist();
    _notify('init', _state);
  }

  /* ── READ ────────────────────────────────────────────────────── */

  function get(path) {
    if (!path) return _clone(_state);
    const keys = path.split('.');
    let val = _state;
    for (const k of keys) {
      if (val == null) return undefined;
      val = val[k];
    }
    return _clone(val);
  }

  function getAll() {
    return _clone(_state);
  }

  /* ── WRITE ───────────────────────────────────────────────────── */

  function set(path, value) {
    const keys = path.split('.');
    let obj = _state;
    for (let i = 0; i < keys.length - 1; i++) {
      if (obj[keys[i]] == null || typeof obj[keys[i]] !== 'object') {
        obj[keys[i]] = {};
      }
      obj = obj[keys[i]];
    }
    obj[keys[keys.length - 1]] = value;
    _persist();
    _notify(path, value);
  }

  function patch(path, updates) {
    // Shallow-merge updates into an object at path
    const existing = get(path) || {};
    const merged = Object.assign({}, existing, updates);
    set(path, merged);
  }

  /* ── STEP MANAGEMENT ─────────────────────────────────────────── */

  function completeStep(n) {
    set(`steps_complete.${n}`, true);
    _notify('step_complete', n);
  }

  function setStep(n) {
    set('current_step', n);
    _notify('step_change', n);
  }

  function isStepComplete(n) {
    return _state.steps_complete[n] === true;
  }

  function isStepAccessible(n) {
    if (n === 1) return true;
    return isStepComplete(n - 1);
  }

  function allPersonaStepsComplete() {
    for (let i = 1; i <= 7; i++) {
      if (!_state.steps_complete[i]) return false;
    }
    return true;
  }

  /* ── AVATAR ──────────────────────────────────────────────────── */

  function patchAvatar(updates) {
    patch('avatar_config', updates);
  }

  function setPortrait(dataUrl) {
    set('avatar_config.portrait_blob', dataUrl);
  }

  /* ── ATTRIBUTES ──────────────────────────────────────────────── */

  function setAttribute(name, value) {
    const clamped = Utils.clamp(Math.round(value), 0, 100);
    set(`attributes.${name}`, clamped);
    // Recalculate total
    const total = Object.values(_state.attributes).reduce((a, b) => a + b, 0);
    set('attributes_total', total);
  }

  function getAttributesTotal() {
    return Object.values(_state.attributes).reduce((a, b) => a + b, 0);
  }

  function isOverBudget() {
    return getAttributesTotal() > _state.attributes_budget;
  }

  /* ── MATCH DATA ──────────────────────────────────────────────── */

  function setDemoMatch(matchData) {
    set('demo_match', {
      game:           matchData.game,
      category:       matchData.category,
      mode:           matchData.mode,
      opponent_name:  matchData.opponent_name,
      opponent_rank:  matchData.opponent_rank,
      result:         matchData.result,         // 'WIN' | 'LOSS'
      played_at:      new Date().toISOString(),
    });
  }

  /* ── EXPORT ──────────────────────────────────────────────────── */

  function toJSON() {
    const s = _clone(_state);
    // Strip binary blobs from the JSON export (they go as separate files)
    if (s.avatar_config) {
      delete s.avatar_config.glb_blob;
      delete s.avatar_config.portrait_blob;
    }
    delete s.id_card_png;
    return s;
  }

  /* ── OBSERVE ─────────────────────────────────────────────────── */

  function on(event, handler) {
    if (!_listeners.has(event)) _listeners.set(event, []);
    _listeners.get(event).push(handler);
  }

  function off(event, handler) {
    if (!_listeners.has(event)) return;
    const filtered = _listeners.get(event).filter(h => h !== handler);
    _listeners.set(event, filtered);
  }

  /* ── PRIVATE ─────────────────────────────────────────────────── */

  function _notify(event, data) {
    // Notify exact listeners
    if (_listeners.has(event)) {
      _listeners.get(event).forEach(h => h(data, _state));
    }
    // Notify wildcard listeners
    if (_listeners.has('*')) {
      _listeners.get('*').forEach(h => h(event, data, _state));
    }
  }

  function _persist() {
    // Persist lightweight version (no blobs) to sessionStorage
    const lightweight = toJSON();
    Utils.storageSet('persona', lightweight);
  }

  function _restore() {
    const saved = Utils.storageGet('persona');
    if (saved && saved.session_id) {
      // Restore scalar fields only — blobs cannot survive serialization
      Object.assign(_state, saved);
      _state.avatar_config.glb_blob = null;
      _state.avatar_config.portrait_blob = null;
      _state.id_card_png = null;
      return true;
    }
    return false;
  }

  function _generateSessionId() {
    return 'SID-' + Date.now().toString(36).toUpperCase() + '-' +
           Math.random().toString(36).slice(2, 6).toUpperCase();
  }

  function _clone(val) {
    if (val === null || val === undefined) return val;
    if (typeof val !== 'object') return val;
    // ArrayBuffer passes through by reference (intentional — blobs are large)
    if (val instanceof ArrayBuffer) return val;
    return JSON.parse(JSON.stringify(val, (k, v) => {
      if (v instanceof ArrayBuffer) return undefined;
      return v;
    }));
  }

  /* ── PUBLIC API ──────────────────────────────────────────────── */
  return {
    init, get, getAll, set, patch,
    completeStep, setStep, isStepComplete, isStepAccessible, allPersonaStepsComplete,
    patchAvatar, setPortrait,
    setAttribute, getAttributesTotal, isOverBudget,
    setDemoMatch,
    toJSON,
    on, off,
    _restore, // exposed for app.js startup
  };

})();


/* ─── MATCH GRID STATE ───────────────────────────────────────────── */

const MatchGridState = (() => {

  const _default = () => ({
    // Ritual progress
    step: 0,                      // 0 = not started, 1–7 = ritual steps

    // Step 2–3 — Primary assignment (CATEGORY vs MODE)
    guestAssignment:        null, // 'CATEGORY' | 'MODE'
    opponentAssignment:     null, // the other
    guestCategoryChoice:    null, // 'PHYSICAL'|'MENTAL'|'CHANCE'|'ARTS'
    guestModeChoice:        null, // 'NAKED'|'TOOL'|'MACHINE'|'ANIMAL'
    opponentCategoryChoice: null,
    opponentModeChoice:     null,

    // Step 5–6 — Secondary assignment (ROW vs COLUMN)
    guestDimension:         null, // 'ROW' | 'COLUMN'
    opponentDimension:      null,
    guestRowChoice:         null, // 1–5
    guestColumnChoice:      null, // 'A'–'E'
    opponentRowChoice:      null,
    opponentColumnChoice:   null,

    // Resolved game
    resolvedGame:           null, // game title string
    resolvedCategory:       null,
    resolvedMode:           null,

    // Match
    matchResult:            null, // 'WIN' | 'LOSS'

    // Opponent profile (set by opponent.js)
    opponent:               null, // OpponentProfile object

    // Flags
    warningDismissed:       false,
    audioUnlocked:          false,
  });

  let _state = _default();
  const _listeners = new Map();

  /* ── INIT ────────────────────────────────────────────────────── */

  function init() {
    _state = _default();
    _notify('init', _state);
  }

  /* ── READ / WRITE ────────────────────────────────────────────── */

  function get(key) {
    if (!key) return Object.assign({}, _state);
    return _state[key];
  }

  function set(key, value) {
    _state[key] = value;
    _notify(key, value);
  }

  /* ── STEP CONTROL ────────────────────────────────────────────── */

  function advanceStep(targetStep) {
    if (!_canAdvanceTo(targetStep)) {
      console.warn(`[MatchGridState] Cannot advance to step ${targetStep} — prerequisites not met.`);
      _notify('step_error', { from: _state.step, to: targetStep });
      return false;
    }
    _state.step = targetStep;
    _notify('step_change', targetStep);
    return true;
  }

  function getStep() {
    return _state.step;
  }

  function _canAdvanceTo(n) {
    // Step 1: always allowed from 0
    if (n === 1) return _state.step === 0;
    // Step 2: after opponent revealed and acknowledged
    if (n === 2) return _state.step === 1 && _state.opponent !== null;
    // Step 3: after both primary choices made
    if (n === 3) return _state.step === 2 &&
                        _state.guestCategoryChoice !== null &&
                        _state.guestModeChoice !== null;
    // Step 4: after step 3 display pause
    if (n === 4) return _state.step === 3;
    // Step 5: after grid shown (step 4 auto-advances)
    if (n === 5) return _state.step === 4;
    // Step 6: after row/col assignment shown
    if (n === 6) return _state.step === 5 &&
                        _state.guestRowChoice !== null &&
                        _state.guestColumnChoice !== null;
    // Step 7: game lock — after both row+col selected
    if (n === 7) return _state.step === 6 && _state.resolvedGame !== null;
    return false;
  }

  /* ── ASSIGNMENT LOGIC ────────────────────────────────────────── */

  function assignPrimary() {
    // 50/50 seeded on session timestamp
    const rand = Utils.seededRand(Utils.sessionSeed());
    const guestGetsCategory = rand() > 0.5;
    _state.guestAssignment    = guestGetsCategory ? 'CATEGORY' : 'MODE';
    _state.opponentAssignment = guestGetsCategory ? 'MODE' : 'CATEGORY';
    _notify('primary_assigned', {
      guest: _state.guestAssignment,
      opponent: _state.opponentAssignment,
    });
  }

  function assignSecondary() {
    const rand = Utils.seededRand(Utils.sessionSeed() + 1);
    const guestGetsRow = rand() > 0.5;
    _state.guestDimension    = guestGetsRow ? 'ROW' : 'COLUMN';
    _state.opponentDimension = guestGetsRow ? 'COLUMN' : 'ROW';
    _notify('secondary_assigned', {
      guest: _state.guestDimension,
      opponent: _state.opponentDimension,
    });
  }

  /* ── CHOICE SETTERS ──────────────────────────────────────────── */

  function setGuestCategory(cat) {
    _state.guestCategoryChoice = cat;
    // If guest holds MODE, they're setting mode here
    if (_state.guestAssignment === 'MODE') {
      _state.guestModeChoice = cat;
      _state.guestCategoryChoice = null;
    }
    _notify('guest_primary_choice', cat);
  }

  function setGuestMode(mode) {
    _state.guestModeChoice = mode;
    if (_state.guestAssignment === 'CATEGORY') {
      _state.guestCategoryChoice = mode;
      _state.guestModeChoice = null;
    }
    _notify('guest_primary_choice', mode);
  }

  function setGuestPrimaryChoice(choice) {
    // Universal setter — sets whichever dimension the guest holds
    if (_state.guestAssignment === 'CATEGORY') {
      _state.guestCategoryChoice = choice;
    } else {
      _state.guestModeChoice = choice;
    }
    _notify('guest_primary_choice', choice);
  }

  function setOpponentPrimaryChoice(choice) {
    if (_state.opponentAssignment === 'CATEGORY') {
      _state.opponentCategoryChoice = choice;
    } else {
      _state.opponentModeChoice = choice;
    }
    _notify('opponent_primary_choice', choice);
  }

  function setGuestSecondaryChoice(choice) {
    if (_state.guestDimension === 'ROW') {
      _state.guestRowChoice = parseInt(choice, 10);
    } else {
      _state.guestColumnChoice = choice;
    }
    _notify('guest_secondary_choice', choice);
    _tryResolveGame();
  }

  function setOpponentSecondaryChoice(choice) {
    if (_state.opponentDimension === 'ROW') {
      _state.opponentRowChoice = parseInt(choice, 10);
    } else {
      _state.opponentColumnChoice = choice;
    }
    _notify('opponent_secondary_choice', choice);
    _tryResolveGame();
  }

  /* ── GAME RESOLUTION ─────────────────────────────────────────── */

  function _tryResolveGame() {
    const row = _state.guestRowChoice || _state.opponentRowChoice;
    const col = _state.guestColumnChoice || _state.opponentColumnChoice;
    if (!row || !col) return; // not both set yet

    const cat  = _state.guestCategoryChoice || _state.opponentCategoryChoice;
    const mode = _state.guestModeChoice     || _state.opponentModeChoice;
    if (!cat || !mode) return;

    const game = GAME_GRID_TABLES[cat][mode]?.[row - 1]?.[_colIndex(col)];
    if (!game) return;

    _state.resolvedGame    = game;
    _state.resolvedCategory = cat;
    _state.resolvedMode     = mode;
    _notify('game_resolved', { game, category: cat, mode, row, col });
  }

  function _colIndex(col) {
    return { A: 0, B: 1, C: 2, D: 3, E: 4 }[col] ?? 0;
  }

  /* ── MATCH RESULT ────────────────────────────────────────────── */

  function resolveMatchResult() {
    const guestRankIntent = PersonaState.get('rank_intent') || 'SERF';
    const oppRank = _state.opponent?.rank?.toUpperCase() || 'SERF';

    const guestIdx = Utils.rankIndex(guestRankIntent);
    const oppIdx   = Utils.rankIndex(oppRank);

    let winProbability;
    if (oppIdx > guestIdx)      winProbability = 0.40;
    else if (oppIdx === guestIdx) winProbability = 0.50;
    else                          winProbability = 0.65;

    const result = Math.random() < winProbability ? 'WIN' : 'LOSS';
    _state.matchResult = result;
    _notify('match_result', result);
    return result;
  }

  /* ── OBSERVE ─────────────────────────────────────────────────── */

  function on(event, handler) {
    if (!_listeners.has(event)) _listeners.set(event, []);
    _listeners.get(event).push(handler);
  }

  function off(event, handler) {
    if (!_listeners.has(event)) return;
    _listeners.set(event, _listeners.get(event).filter(h => h !== handler));
  }

  function _notify(event, data) {
    if (_listeners.has(event)) {
      _listeners.get(event).forEach(h => h(data));
    }
    if (_listeners.has('*')) {
      _listeners.get('*').forEach(h => h(event, data));
    }
  }

  /* ── PUBLIC API ──────────────────────────────────────────────── */
  return {
    init,
    get, set,
    advanceStep, getStep,
    assignPrimary, assignSecondary,
    setGuestPrimaryChoice, setOpponentPrimaryChoice,
    setGuestSecondaryChoice, setOpponentSecondaryChoice,
    resolveMatchResult,
    on, off,
  };

})();


/* ═══════════════════════════════════════════════════════════════════
   GAME GRID TABLES
   All 16 category×mode combinations, 5×5 each.
   Indexed: GAME_GRID_TABLES[CATEGORY][MODE][row 0–4][col 0–4]
   ═══════════════════════════════════════════════════════════════════ */

const GAME_GRID_TABLES = {

  PHYSICAL: {
    NAKED: [
      ['Blind Sprint',   'Iron Hold',      'Shadow Match',  'Bare Vault',    'Stone Circuit'],
      ['Slab Carry',     'Pressure Lock',  'The Long March','Raw Climb',     'Echo Run'],
      ['Pulse Duel',     'Grip War',       'Skin Race',     'Floor Control', 'Body Block'],
      ['The Sprawl',     'Free Grapple',   'Hard Stop',     'Weight Read',   'Speed Wall'],
      ['Void Sprint',    'Last Stand',     'Open Field',    'Breath Race',   'Core Break'],
    ],
    TOOL: [
      ['Staff Ring',     'Weighted Gate',  'Beam Walk',     'Chain Vault',   'Lever Race'],
      ['Blade Course',   'Rope Ascent',    'Bar Carry',     'Disc Throw',    'Pole Sprint'],
      ['Frame Climb',    'Catch Circuit',  'Launch Track',  'Hook Traverse', 'Grip Rail'],
      ['Arm Extension',  'Sling Match',    'The Crane Walk','Hammer Run',    'Balance Bar'],
      ['Spar Board',     'Catch-and-Go',   'Swing Circuit', 'Tool Sprint',   'Heavy Gate'],
    ],
    MACHINE: [
      ['VR Sprint',      'Exo Climb',      'Pulse Racer',   'Drone Chase',   'Servo Vault'],
      ['Mag Rail Run',   'Core Scan',      'Force Field',   'Bot Carry',     'Speed Array'],
      ['Grid Dash',      'Pressure Pod',   'Cycle Sprint',  'Sync Vault',    'Machine March'],
      ['Powered Ring',   'Jet Traverse',   'Turret Dodge',  'Array Climb',   'Drive Circuit'],
      ['Mech Match',     'Gravity Walk',   'Rail Sprint',   'Force Course',  'Servo Duel'],
    ],
    ANIMAL: [
      ['Mounted Sprint', 'Falconry Run',   'Hound Relay',   'Pack Traverse', 'Bear Hold'],
      ['Hawk Circle',    'Draft Pull',     'Swim Pair',     'Lizard Vault',  'Wolf Chase'],
      ['Horse Gate',     'Rider Circuit',  'Fish Sprint',   'Flock Herd',    'Leash Race'],
      ['Ram Carry',      'Crane Walk',     'Otter Dive',    'Beast Control', 'Bison Push'],
      ['Bond Sprint',    'Wild Relay',     'Feather Drop',  'Shell Haul',    'Swarm Block'],
    ],
  },

  MENTAL: {
    NAKED: [
      ['Grid Memory',    'Pattern Lock',   'Sequence Read', 'Blind Map',     'Number Maze'],
      ['Mirror Logic',   'The Long Think', 'Word Spiral',   'Chain Recall',  'Mind Map'],
      ['Face Read',      'Void Cipher',    'Echo Logic',    'Pair Match',    'Deep Stack'],
      ['The Spiral',     'Symbol Burn',    'Letter Press',  'Frame Lock',    'Path Scan'],
      ['Cold Read',      'Signal Chain',   'Memory Sprint', 'Tile Logic',    'Anchor Code'],
    ],
    TOOL: [
      ['Abacus Race',    'Cipher Slate',   'Code Rune',     'Stone Map',     'Stylus Path'],
      ['Token Logic',    'Tile Burn',      'Signal Board',  'Frame Cipher',  'Key Chain'],
      ['Board Circuit',  'Marker Maze',    'The Long Tile', 'Rune Press',    'Lock Grid'],
      ['Trace Match',    'Glyph Recall',   'Stack Token',   'Wire Path',     'Number Board'],
      ['Pen Logic',      'Card Cipher',    'The Chart Room','Index Sprint',  'Signal Tile'],
    ],
    MACHINE: [
      ['Data Maze',      'AI Mirror',      'Logic Engine',  'Signal Race',   'Code Sprint'],
      ['Pattern Core',   'Neural Match',   'The Grid Feed', 'System Trace',  'Deep Scan'],
      ['Compile Race',   'Wire Logic',     'Sync Map',      'Frame Process', 'Code Recall'],
      ['Algorithm Run',  'Buffer Match',   'Stack Read',    'Terminal Race', 'Logic Loop'],
      ['Machine Mind',   'Process Burn',   'Query Sprint',  'Node Match',    'Signal Lock'],
    ],
    ANIMAL: [
      ['Dog Read',       'Hive Logic',     'Crow Pattern',  'Bond Cipher',   'Flock Map'],
      ['Dolphin Code',   'Octopus Maze',   'Parrot Chain',  'Pack Signal',   'Ant Logic'],
      ['Elephant Path',  'Raven Match',    'Bee Circuit',   'Wolf Read',     'Whale Track'],
      ['Mirror Primate', 'Cat Stalk',      'The Long Sniff','Horse Bond',    'Rat Maze'],
      ['Cortex Link',    'Signal Flock',   'Echo Bond',     'Mind Herd',     'Pack Signal'],
    ],
  },

  CHANCE: {
    NAKED: [
      ['Blind Toss',     'Pure Draw',      'Fortune Stand', 'The Open Hand', 'Risk Bare'],
      ['Cold Luck',      'Fate Fold',      'Blind Bet',     'The Wild Pull', 'Void Draw'],
      ['Naked Risk',     'Fortune Walk',   'The Long Odds', 'Open Circuit',  'Bare Chance'],
      ['The Pure Roll',  'Lucky Stand',    'Void Bet',      'Risk Field',    'Open Fate'],
      ['Bare Odds',      'Fortune Bare',   'Luck Sprint',   'The Wild Stand','Cold Circuit'],
    ],
    TOOL: [
      ['Dice Circuit',   'Card Engine',    'Token Draw',    'Wheel Fate',    'Shard Pull'],
      ['Stick Cast',     'Tile Fortune',   'Coin Sprint',   'Peg Draw',      'Chip Bet'],
      ['The Long Roll',  'Marker Fate',    'Rune Chance',   'Stack Draw',    'Dice Gate'],
      ['Fortune Board',  'Peg Circuit',    'Card Sprint',   'Wheel Board',   'Shard Race'],
      ['Chip Circuit',   'Token Fate',     'The Long Tile', 'Coin Gate',     'Stick Draw'],
    ],
    MACHINE: [
      ['Random Engine',  'Data Luck',      'Fortune Array', 'Seed Race',     'Chaos Core'],
      ['Probability',    'Signal Fate',    'The Long Roll', 'Code Chance',   'Node Draw'],
      ['RNG Sprint',     'Entropy Match',  'System Luck',   'Grid Fortune',  'Void Array'],
      ['Chaos Gate',     'Random Board',   'Fate Engine',   'Seed Circuit',  'Data Draw'],
      ['Signal Luck',    'Entropy Race',   'Random Match',  'Fortune Node',  'Code Gate'],
    ],
    ANIMAL: [
      ['Wild Toss',      'Flock Fortune',  'Pack Draw',     'Hive Luck',     'Storm Bond'],
      ['Crow Draw',      'Swarm Bet',      'The Wild Pack', 'Fortune Hound', 'Chaos Flock'],
      ['Animal Odds',    'Storm Chase',    'Luck Bond',     'Wild Circuit',  'Pack Fortune'],
      ['Herd Draw',      'Chaos Relay',    'Fortune Pack',  'Wild Stand',    'Swarm Luck'],
      ['Flock Bet',      'Bond Fortune',   'Animal Chance', 'Wild Toss',     'Storm Draw'],
    ],
  },

  ARTS: {
    NAKED: [
      ['Voice Circuit',  'Body Rhythm',    'The Long Form', 'Expression Run','Bare Stage'],
      ['Silence Match',  'Gesture Read',   'Form Burn',     'Style Field',   'Raw Art'],
      ['The Pose',       'Naked Voice',    'Body Art',      'Rhythm Stand',  'Open Form'],
      ['Expression',     'The Long Hum',   'Body Signal',   'Style Match',   'Form Race'],
      ['Bare Rhythm',    'Voice Burn',     'The Gesture',   'Open Art',      'Body Read'],
    ],
    TOOL: [
      ['Instrument',     'Brush Circuit',  'The Long Beat', 'Tool Stage',    'Rhythm Board'],
      ['Paint Sprint',   'String Burn',    'Percussion Run','Craft Circuit', 'Needle Form'],
      ['Clay Sprint',    'Chalk Race',     'The Long Score','Tool Rhythm',   'Wax Sculpt'],
      ['Loom Sprint',    'Beat Board',     'String Circuit','Craft Match',   'Chisel Race'],
      ['Brush Sprint',   'Form Board',     'Tool Art',      'Beat Field',    'Ink Circuit'],
    ],
    MACHINE: [
      ['Synth Duel',     'AI Compose',     'Light Circuit', 'Sound Engine',  'The Long Mix'],
      ['Digital Form',   'Render Race',    'Code Art',      'Beat Machine',  'Pixel Sprint'],
      ['Projection',     'Sample Circuit', 'Signal Art',    'Mix Board',     'VR Stage'],
      ['Machine Verse',  'Synth Circuit',  'The Long Beat', 'Code Rhythm',   'Digital Art'],
      ['Sound Array',    'Light Sprint',   'Beat Core',     'Render Match',  'Signal Stage'],
    ],
    ANIMAL: [
      ['Bird Song',      'Hive Rhythm',    'The Long Dance','Wolf Chorus',   'Swarm Form'],
      ['Dolphin Duet',   'Crane Dance',    'Parrot Echo',   'Pack Stage',    'Whale Song'],
      ['Horse Grace',    'Flock Art',      'The Long Call', 'Bee Rhythm',    'Cat Circuit'],
      ['Bond Dance',     'Animal Verse',   'Crow Art',      'Herd Form',     'Wild Stage'],
      ['Feather Form',   'Pack Rhythm',    'Bird Circuit',  'Bond Song',     'Swarm Dance'],
    ],
  },

};

/* Convenience lookup */
function getGameFromGrid(category, mode, row, col) {
  // row: 1–5, col: 'A'–'E'
  const colMap = { A: 0, B: 1, C: 2, D: 3, E: 4 };
  return GAME_GRID_TABLES?.[category]?.[mode]?.[row - 1]?.[colMap[col]] ?? null;
}

/* ── EXPORT ──────────────────────────────────────────────────────── */
window.PersonaState    = PersonaState;
window.MatchGridState  = MatchGridState;
window.GAME_GRID_TABLES = GAME_GRID_TABLES;
window.getGameFromGrid = getGameFromGrid;
