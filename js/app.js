/* ═══════════════════════════════════════════════════════════════
   thegame — APP.JS
   Bootstrap: init order, global wiring, site transitions
   ═══════════════════════════════════════════════════════════════ */

'use strict';

const App = (() => {

  function init() {
    // 1. Init state first — everything reads from it
    PersonaState.init();

    // 2. Attempt session restore
    const restored = PersonaState._restore();

    // 3. Boot steps UI
    PersonaSteps.init();

    // 4. If restored to a later step, navigate there
    if (restored) {
      const step = PersonaState.get('current_step') || 1;
      if (step > 1 && step <= 7) {
        PersonaSteps.goToStep(step);
      }
    }

    // 5. Wire persona → matchgrid transition
    PersonaState.on('step_complete', n => {
      if (n === 7) {
        // Step 7 complete = subscription done, but wait for subscribed event
        // to allow success message to display first
      }
    });

    // Subscribe event fires after success message shown
    document.addEventListener('thegame:subscribed', () => {
      _transitionToMatchGrid();
    });

    // 6. Show persona site
    Utils.show(Utils.el('persona-site'));

    console.log('[thegame] App initialized. Session:', PersonaState.get('session_id'));
  }

  function _transitionToMatchGrid() {
    const personaSite   = Utils.el('persona-site');
    const matchgridSite = Utils.el('matchgrid-site');
    if (!personaSite || !matchgridSite) return;

    Utils.fadeOut(personaSite, 400).then(() => {
      Utils.hide(personaSite);
      Utils.show(matchgridSite);
      Utils.fadeIn(matchgridSite, 400);

      // Init match grid systems
      MatchGridState.init();
      Maestro.init();
      MatchGrid.init();
    });
  }

  return { init };

})();

// Boot on DOMContentLoaded
document.addEventListener('DOMContentLoaded', () => App.init());

window.App = App;
