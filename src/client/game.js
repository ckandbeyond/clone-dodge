// Devvit bridge for Clone Dodge
// Loaded BEFORE the game bundle (index-0VBZMQeT.js)

(function () {
  'use strict';

  // === MakerMint Session Shim ===
  // The game bundle's Wd() posts MAKERMINT_REQUEST_SESSION to window.parent
  // and waits up to 5s for a MAKERMINT_SESSION response on window.
  // In Devvit there is no MakerMint parent to respond.
  // We proactively send a null session on the next event-loop tick.
  // This works because: game.js loads first (sync), then the bundle loads
  // (module), Wd() runs and adds its message listener synchronously,
  // then our setTimeout(0) fires and the bundle sees the response instantly.
  setTimeout(function () {
    window.postMessage({ type: 'MAKERMINT_SESSION', session: null }, '*');
  }, 0);

  // === Score Submission ===
  async function submitScore(score) {
    try {
      var res = await fetch('/api/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ score: score }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (err) {
      console.warn('[clone-dodge] Score submission failed:', err);
      return null;
    }
  }

  // Listen for game:over CustomEvent from our patched bundle
  window.addEventListener('game:over', function (e) {
    var score = e.detail && e.detail.score;
    if (typeof score === 'number' && score >= 0) {
      submitScore(score);
    }
  });
})();
