// Devvit bridge for Clone Dodge
// Sets up score submission and MakerMint session shim

// === MakerMint Session Shim ===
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
