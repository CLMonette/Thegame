/* ═══════════════════════════════════════════════════════════════
   thegame — MATCHRESULT.JS
   Match result screen: WIN / LOSS states, flash, avatar scale,
   sound, Maestro narration, 2.5s auto-advance to pitch.
   NOTE: Core result logic lives in matchgrid.js _showMatchResult().
         This module provides the standalone screen renderer and
         any supplemental helpers matchgrid needs.
   ═══════════════════════════════════════════════════════════════ */

'use strict';

const MatchResult = (() => {

  /* ── RENDER ──────────────────────────────────────────────────── */
  // Called directly if result needs to be re-rendered independently
  // (e.g. navigating back to result view). matchgrid.js drives
  // the primary flow; this mirrors its logic for standalone use.

  function render(result, game, tag, opponentName) {
    const resultEl   = Utils.el('matchresult');
    const flashEl    = Utils.el('result-flash');
    const titleEl    = Utils.el('result-title');
    const subtitleEl = Utils.el('result-subtitle');

    if (!resultEl) return;

    // Reset
    if (flashEl) {
      flashEl.className = 'result-flash';
      void flashEl.offsetWidth; // reflow to restart animation
    }

    // Apply result state
    const isWin = result === 'WIN';

    if (flashEl) {
      flashEl.classList.add(isWin ? 'gold' : 'white');
    }

    if (titleEl) {
      titleEl.textContent = isWin ? 'VICTORY' : 'DEFEATED';
      titleEl.className   = `result-title ${isWin ? 'win' : 'loss'}`;
    }

    if (subtitleEl) {
      subtitleEl.textContent = isWin
        ? `${game} — ${tag} takes the floor.`
        : `${game} — ${opponentName} holds this ground.`;
    }

    Utils.show(resultEl);
  }

  /* ── HIDE ────────────────────────────────────────────────────── */

  function hide() {
    const resultEl = Utils.el('matchresult');
    if (resultEl) Utils.hide(resultEl);
  }

  /* ── PUBLIC API ──────────────────────────────────────────────── */
  return { render, hide };

})();

window.MatchResult = MatchResult;
