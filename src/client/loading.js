(function () {
  var loading = document.getElementById("loading");
  var title = loading && loading.querySelector(".title");
  if (!loading || !title) return;
  loading.dataset.readyToHide = "false";
  loading.dataset.hideRequested = "false";

  var prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var initialText = "Made with Makermint";
  var phrases = [
    "Loading world\u2026", "Waking pixels\u2026", "Spinning vibes\u2026",
    "Summoning scene\u2026", "Unpacking fun\u2026", "Rolling dice\u2026",
    "Connecting\u2026", "Charging glow\u2026", "Calibrating\u2026",
    "Shuffling\u2026", "Cueing music\u2026", "Rendering\u2026",
    "Syncing magic\u2026", "Buffering\u2026", "Tightening\u2026",
  ];

  function shuffleInPlace(arr) {
    for (var i = arr.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  function computeTitleFontSize(strings, maxWidthPx, minPx, maxPx) {
    var probe = document.createElement("span");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:absolute;left:-99999px;top:-99999px;visibility:hidden;white-space:nowrap;width:auto;max-width:none;display:inline-block";
    probe.className = "title";
    document.body.appendChild(probe);
    var lo = minPx, hi = maxPx;
    var fits = function (sizePx) {
      probe.style.fontSize = sizePx + "px";
      for (var k = 0; k < strings.length; k++) {
        probe.textContent = strings[k];
        if (probe.getBoundingClientRect().width > maxWidthPx) return false;
      }
      return true;
    };
    while (lo < hi) {
      var mid = Math.ceil((lo + hi) / 2);
      if (fits(mid)) lo = mid; else hi = mid - 1;
    }
    probe.remove();
    return lo;
  }

  function applyTitleSize() {
    var maxWidth = Math.min(Math.floor(window.innerWidth * 0.66), 240);
    var size = computeTitleFontSize([initialText].concat(phrases), maxWidth, 18, 34);
    document.documentElement.style.setProperty("--title-size", size + "px");
  }

  function applyStageScale() {
    var scale = Math.min(window.innerWidth / 360, window.innerHeight / 640);
    var clamped = Math.max(0.75, Math.min(1.6, scale));
    document.documentElement.style.setProperty("--stage-scale", String(clamped));
  }

  function swapText(text) {
    title.classList.remove("swap");
    title.classList.remove("intro");
    void title.offsetWidth;
    title.textContent = text;
    title.classList.add("swap");
  }

  function hideLoadingNow() {
    if (loading) {
      loading.classList.add("hidden");
      window.setTimeout(function () {
        if (loading.parentNode) loading.remove();
      }, 500);
    }
  }

  // Expose hide function globally so bridge/game can call it
  window.__hideLoading = function () {
    if (loading.dataset.readyToHide === "true") {
      hideLoadingNow();
    } else {
      loading.dataset.hideRequested = "true";
    }
  };

  title.textContent = initialText;
  title.classList.remove("swap", "intro");
  void title.offsetWidth;
  title.classList.add("intro");

  applyTitleSize();
  applyStageScale();
  var onResize = function () {
    if (!document.getElementById("loading")) {
      window.removeEventListener("resize", onResize);
      return;
    }
    applyTitleSize();
    applyStageScale();
  };
  window.addEventListener("resize", onResize, { passive: true });

  var bag = [];
  var last = "";
  var interval = 0;

  var rotate = function () {
    if (!document.getElementById("loading")) {
      window.clearInterval(interval);
      return;
    }
    if (!bag.length) bag = shuffleInPlace(phrases.slice());
    var next = bag.pop();
    if (next === last && phrases.length > 1) {
      bag = shuffleInPlace([next].concat(bag));
      next = bag.pop();
    }
    swapText(next);
    last = next;
  };

  function beginLoadingPhase() {
    if (!document.getElementById("loading")) return;
    if (prefersReducedMotion) {
      title.classList.remove("swap", "intro");
      title.textContent = phrases[0];
    } else {
      rotate();
      interval = window.setInterval(rotate, 2400);
    }
    loading.dataset.readyToHide = "true";
    if (loading.dataset.hideRequested === "true") {
      hideLoadingNow();
    }
  }

  var SPLASH_DURATION_MS = 3000;
  window.setTimeout(function () {
    beginLoadingPhase();
  }, SPLASH_DURATION_MS);
})();
