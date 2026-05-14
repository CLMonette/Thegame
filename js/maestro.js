/* ═══════════════════════════════════════════════════════════════
   thegame — MAESTRO.JS
   Maestro narration layer:
     - Typewriter text output to Maestro bar
     - AudioEngine: 4 synthesized sounds via Web Audio API
     - Claude API narration with hardcoded fallback script
     - Volume control binding
   ═══════════════════════════════════════════════════════════════ */

'use strict';

const Maestro = (() => {

  /* ── STATE ───────────────────────────────────────────────────── */
  let _audioCtx     = null;
  let _masterGain   = null;
  let _audioUnlocked = false;
  let _volume        = 0.5;
  let _speaking      = false;

  /* ── INIT ────────────────────────────────────────────────────── */

  function init() {
    _bindVolumeControl();
    _unlockAudioOnInteraction();
  }

  /* ── AUDIO ENGINE ────────────────────────────────────────────── */

  function _getAudioCtx() {
    if (_audioCtx) return _audioCtx;
    try {
      _audioCtx   = new (window.AudioContext || window.webkitAudioContext)();
      _masterGain = _audioCtx.createGain();
      _masterGain.gain.value = _volume;
      _masterGain.connect(_audioCtx.destination);
    } catch { _audioCtx = null; }
    return _audioCtx;
  }

  function _unlockAudioOnInteraction() {
    const unlock = () => {
      const ctx = _getAudioCtx();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => {
          _audioUnlocked = true;
          MatchGridState.set('audioUnlocked', true);
        });
      } else {
        _audioUnlocked = true;
        MatchGridState.set('audioUnlocked', true);
      }
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
    document.addEventListener('pointerdown', unlock, { once: true });
    document.addEventListener('keydown',     unlock, { once: true });
  }

  function _canPlay() {
    return _audioUnlocked && _audioCtx && _audioCtx.state === 'running';
  }

  /* ── SOUNDS (all spec-exact) ─────────────────────────────────── */

  // playGridCell — sine 880Hz, 80ms, fade last 20ms, gain 0.08
  function playGridCell() {
    if (!_canPlay()) return;
    const ctx  = _audioCtx;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08 * _volume, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.08);
    gain.connect(_masterGain);

    const osc = ctx.createOscillator();
    osc.type      = 'sine';
    osc.frequency.value = 880;
    osc.connect(gain);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.08);
  }

  // playGameLock — 440Hz + 660Hz perfect fifth, 600ms exp decay, gain 0.15, slight reverb
  function playGameLock() {
    if (!_canPlay()) return;
    const ctx = _audioCtx;
    const now = ctx.currentTime;

    [440, 660].forEach(freq => {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.15 * _volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

      const reverb = _makeSimpleReverb(ctx);
      gain.connect(reverb);
      reverb.connect(_masterGain);
      gain.connect(_masterGain); // dry path

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.65);
    });
  }

  // playVictory — major triad 440+550+660Hz, 1200ms, slow attack 100ms, gain 0.2
  function playVictory() {
    if (!_canPlay()) return;
    const ctx = _audioCtx;
    const now = ctx.currentTime;

    [440, 550, 660].forEach((freq, i) => {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.2 * _volume, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
      gain.connect(_masterGain);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      osc.start(now + i * 0.04); // slight stagger for richness
      osc.stop(now + 1.25);
    });
  }

  // playDefeat — 330Hz + 415Hz minor third, 1000ms medium decay, gain 0.15
  function playDefeat() {
    if (!_canPlay()) return;
    const ctx = _audioCtx;
    const now = ctx.currentTime;

    [330, 415].forEach(freq => {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.15 * _volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
      gain.connect(_masterGain);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 1.05);
    });
  }

  // Simple reverb via ConvolverNode (2048-sample impulse response per spec)
  function _makeSimpleReverb(ctx) {
    const convolver  = ctx.createConvolver();
    const sampleRate = ctx.sampleRate;
    const length     = 2048;
    const buffer     = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2);
      }
    }
    convolver.buffer = buffer;
    return convolver;
  }

  /* ── VOLUME CONTROL ──────────────────────────────────────────── */

  function _bindVolumeControl() {
    const slider = Utils.el('volume-control');
    if (!slider) return;

    slider.addEventListener('input', () => {
      _volume = parseFloat(slider.value);
      if (_masterGain) {
        _masterGain.gain.setValueAtTime(_volume, _audioCtx?.currentTime || 0);
      }
    });
  }

  /* ── TYPEWRITER OUTPUT ───────────────────────────────────────── */

  async function speak(text, options = {}) {
    const el = Utils.el('maestro-text');
    if (!el) return;

    const msPerChar = options.msPerChar || 28;

    // Fade out existing text
    if (_speaking) {
      el.style.transition = 'opacity 400ms ease-out';
      el.style.opacity    = '0';
      await Utils.waitFor(400);
    }

    el.style.opacity = '1';
    el.style.transition = '';
    _speaking = true;

    await Utils.typewriter(el, text, msPerChar);

    _speaking = false;
  }

  /* ── HARDCODED FALLBACK SCRIPT ───────────────────────────────── */

  function _buildFallbackLine(event, context) {
    const tag  = context.tag     || 'Citizen';
    const opp  = context.opp     || 'your opponent';
    const rank = context.oppRank || 'Citizen';
    const game = context.game    || 'the game';
    const dim  = context.dim     || 'the grid';

    const scripts = {
      entry:          'The floor has been watching. Your record begins now.',
      avatar_lock:    'What you bring to this floor is what you have. No adjustments. No second chances. Only play.',
      opponent_reveal:`You have been matched. ${opp} awaits. ${rank}. Study them. You will meet on the grid.`,
      primary_assign: `${tag}, you hold ${context.assignment || 'your choice'}. Choose without hesitation. Hesitation is also a choice.`,
      grid_reveal:    `The grid is drawn. ${opp} holds the ${dim}. Where your choices meet — that is where you play.`,
      game_lock:      `${game}. That is the game. May the better Citizen win.`,
      result_win:     `Well played. ${tag} takes the floor. The rank remembers. So does Maestro.`,
      result_loss:    `The floor has spoken. ${opp} holds this ground. Return when you are ready. The grid will be waiting.`,
      transition:     'You have walked the floor before it opened. That is not nothing. The Citizen Council is watching.',
    };

    return scripts[event] || scripts.entry;
  }

  /* ── CLAUDE API NARRATION ────────────────────────────────────── */

  const MAESTRO_SYSTEM = `You are Maestro, the floor AI of thegame — a competitive gaming venue built on the mythology of Piers Anthony's Proton/Phaze world. You speak in ceremony. You do not explain. You preside. You address players by their gamer tags. You reference rank. You are not friendly. You are fair. You are ancient. Keep all responses to 1–2 sentences maximum. Sentence rhythm: declarative, weighted, no questions. Never use: 'great', 'amazing', 'awesome', 'exciting', 'fantastic'.`;

  async function _callAPI(userContent) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model:      'claude-sonnet-4-6',
        max_tokens: 80,
        system:     MAESTRO_SYSTEM,
        messages:   [{ role: 'user', content: userContent }],
      }),
    });
    if (!res.ok) throw new Error(`API ${res.status}`);
    const data = await res.json();
    return data.content?.[0]?.text?.trim() || '';
  }

  async function _apiOrFallback(event, context, apiPrompt) {
    try {
      const text = await Promise.race([
        _callAPI(apiPrompt),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3000)),
      ]);
      if (text) return text;
    } catch { /* silent */ }
    return _buildFallbackLine(event, context);
  }

  /* ── NARRATION ENTRY POINTS ──────────────────────────────────── */
  // Called at key ritual moments (Steps 1, 3, 7, match result per spec).
  // All other steps use hardcoded fallback only (fast path).

  async function narrateEntry() {
    const line = _buildFallbackLine('entry', {});
    await speak(line);
  }

  async function narrateAvatarLock() {
    const line = _buildFallbackLine('avatar_lock', {});
    await speak(line);
  }

  async function narrateOpponentReveal(opp) {
    const context = { opp: opp.name, oppRank: opp.rankLabel() };
    const prompt  = `The guest's opponent has been revealed: ${opp.name} (rank: ${opp.rankLabel()}, origin: ${opp.origin_world}). Generate Maestro's opponent reveal narration.`;
    const line    = await _apiOrFallback('opponent_reveal', context, prompt);
    await speak(line);
  }

  async function narratePrimaryAssign(guestAssignment, tag) {
    const context = { tag, assignment: guestAssignment };
    const line    = _buildFallbackLine('primary_assign', context);
    await speak(line);
  }

  async function narrateGridReveal(opp, guestDimension) {
    const oppDim  = guestDimension === 'ROW' ? 'COLUMN' : 'ROW';
    const context = { opp: opp.name, dim: oppDim };
    const line    = _buildFallbackLine('grid_reveal', context);
    await speak(line);
  }

  async function narrateGameLock(game, tag, rank, opp) {
    const context = { game, tag, opp: opp.name, oppRank: opp.rankLabel() };
    const prompt  =
      `The game ${game} has been selected. ` +
      `The guest tag is ${tag} (rank intent: ${rank}). ` +
      `The opponent is ${opp.name} (rank: ${opp.rankLabel()}). ` +
      `Generate Maestro's game lock narration.`;
    const line = await _apiOrFallback('game_lock', context, prompt);
    await speak(line);
    playGameLock();
  }

  async function narrateResult(result, tag, opp, game) {
    const event   = result === 'WIN' ? 'result_win' : 'result_loss';
    const context = { tag, opp: opp.name, game };
    const prompt  =
      `The match result: ${result}. ` +
      `Guest tag: ${tag}. Opponent: ${opp.name}. Game: ${game}. ` +
      `Generate Maestro's post-match narration.`;
    const line = await _apiOrFallback(event, context, prompt);
    await speak(line);
    if (result === 'WIN') playVictory(); else playDefeat();
  }

  async function narrateTransition() {
    const line = _buildFallbackLine('transition', {});
    await speak(line);
  }

  /* ── PUBLIC API ──────────────────────────────────────────────── */
  return {
    init,
    speak,
    playGridCell,
    playGameLock,
    playVictory,
    playDefeat,
    narrateEntry,
    narrateAvatarLock,
    narrateOpponentReveal,
    narratePrimaryAssign,
    narrateGridReveal,
    narrateGameLock,
    narrateResult,
    narrateTransition,
  };

})();

window.Maestro = Maestro;
