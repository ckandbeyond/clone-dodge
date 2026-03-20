# Clone Dodge — Reddit Devvit Integration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wrap the existing Clone Dodge canvas game as a Reddit Devvit app with a global leaderboard, so it can be played inside Reddit posts.

**Architecture:** The existing bundled game (HTML + JS + font assets) becomes the webview client, served from `public/`. A Hono-based Devvit server handles post creation, leaderboard storage (Redis sorted sets), and score submission via `/api/` routes. The game bundle gets a one-line patch to dispatch a `CustomEvent` on death with the survival time. Two entrypoints: a splash screen shown inline in the Reddit feed, and the full game launched via `requestExpandedMode()`.

**Tech Stack:** Devvit v0.12 (`@devvit/web`, `@devvit/start`), Hono (server routing), Redis sorted sets (global leaderboard), Vite (build), TypeScript (server + shared types), vanilla JS (existing game client).

---

## File Structure

```
clone-dodge/
├── devvit.json                    # Devvit app config (entrypoints, server, menu)
├── package.json                   # Dependencies: devvit, @devvit/web, @devvit/start, hono, vite
├── tsconfig.json                  # Root TS config
├── vite.config.ts                 # Vite build config with @devvit/start plugin
├── .gitignore
├── public/                        # Client files (served as webview)
│   ├── game.html                  # Adapted from original index.html (game entrypoint)
│   ├── game.js                    # Devvit bridge: score submission, MakerMint session shim
│   ├── game.css                   # Extracted styles from original index.html
│   ├── splash.html                # Inline splash: game title + "Play" + top scores
│   ├── splash.js                  # Splash logic: fetch leaderboard, requestExpandedMode
│   ├── splash.css                 # Splash styles
│   ├── assets/
│   │   └── index-0VBZMQeT.js     # Patched game bundle (one-line addition for score hook)
│   └── fonts/                     # Original font assets (unchanged)
│       ├── font.fnt
│       ├── font.json
│       ├── font_sheet_1.png
│       └── report.json
├── src/
│   ├── server/
│   │   └── index.ts               # Hono server: /api/leaderboard, /api/score, menu + triggers
│   └── shared/
│       └── api.ts                  # Shared types: ScoreEntry, LeaderboardResponse, etc.
└── tools/
    ├── tsconfig.server.json        # TS config for server
    └── tsconfig.shared.json        # TS config for shared
```

**Key decisions:**
- The original `index-0VBZMQeT.js` gets **one patch**: after the death handler, dispatch `window.dispatchEvent(new CustomEvent('game:over', {detail:{score:n.survivalTime}}))`. This is the only reliable way to capture the survival time from the minified bundle.
- `public/` is served directly (no Vite client build needed). Vite only builds the server code.
- Global leaderboard uses a single Redis sorted set key `leaderboard:global`.
- Splash→game navigation uses `requestExpandedMode(event, 'game')` from `@devvit/web/client` (NOT `window.location.href`).
- User identity comes from `context.username` / `context.userId` via `@devvit/web/server` (NOT raw headers).
- Post creation uses `reddit.submitCustomPost()` (NOT `reddit.submitPost()`).
- A MakerMint session shim in `game.js` immediately responds to `MAKERMINT_REQUEST_SESSION` to avoid a 5-second init delay.

---

### Task 1: Scaffold Devvit Project Config + Git Init

**Files:**
- Create: `.gitignore`
- Create: `devvit.json`
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `tools/tsconfig.server.json`
- Create: `tools/tsconfig.shared.json`

- [ ] **Step 1: Create `.gitignore`**

```
node_modules/
dist/
.devvit/
*.log
```

- [ ] **Step 2: Create `devvit.json`**

```json
{
  "$schema": "https://developers.reddit.com/schema/config-file.v1.json",
  "name": "clone-dodge",
  "post": {
    "dir": "public",
    "entrypoints": {
      "default": { "inline": true, "entry": "splash.html" },
      "game": { "entry": "game.html" }
    }
  },
  "server": {
    "dir": "dist/server",
    "entry": "index.cjs"
  },
  "menu": {
    "items": [
      {
        "label": "Create Clone Dodge Post",
        "description": "Clone Dodge",
        "location": "subreddit",
        "forUserType": "moderator",
        "endpoint": "/internal/menu/create-post"
      }
    ]
  },
  "scripts": {
    "dev": "vite build --watch",
    "build": "vite build"
  }
}
```

- [ ] **Step 3: Create `package.json`**

```json
{
  "name": "clone-dodge-devvit",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite build --watch",
    "build": "vite build"
  },
  "dependencies": {
    "devvit": "0.12.15",
    "@devvit/web": "0.12.15",
    "@devvit/start": "0.12.15",
    "hono": "^4.0.0"
  },
  "devDependencies": {
    "typescript": "^5.5.0",
    "vite": "^6.0.0"
  }
}
```

- [ ] **Step 4: Create `tsconfig.json`**

```json
{
  "files": [],
  "references": [
    { "path": "./tools/tsconfig.server.json" },
    { "path": "./tools/tsconfig.shared.json" }
  ]
}
```

- [ ] **Step 5: Create `tools/tsconfig.server.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "../dist/server",
    "rootDir": "../src/server",
    "paths": {
      "@shared/*": ["../src/shared/*"]
    }
  },
  "include": ["../src/server/**/*.ts"],
  "references": [{ "path": "./tsconfig.shared.json" }]
}
```

- [ ] **Step 6: Create `tools/tsconfig.shared.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "composite": true,
    "outDir": "../dist/shared",
    "rootDir": "../src/shared"
  },
  "include": ["../src/shared/**/*.ts"]
}
```

- [ ] **Step 7: Create `vite.config.ts`**

```typescript
import { devvit } from '@devvit/start/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [devvit()],
});
```

- [ ] **Step 8: Install dependencies**

Run: `npm install`
Expected: Clean install, `node_modules/` created, no errors.

- [ ] **Step 9: Init git and commit**

```bash
git init
git add .gitignore devvit.json package.json package-lock.json tsconfig.json vite.config.ts tools/
git commit -m "chore: scaffold Devvit v0.12 project config"
```

---

### Task 2: Shared Types

**Files:**
- Create: `src/shared/api.ts`

- [ ] **Step 1: Create shared types**

```typescript
// src/shared/api.ts

/** A single leaderboard entry */
export type ScoreEntry = {
  username: string;
  score: number;
  rank: number;
};

/** GET /api/leaderboard response */
export type LeaderboardResponse = {
  entries: ScoreEntry[];
  playerEntry: ScoreEntry | null;
};

/** POST /api/score request body */
export type ScoreSubmission = {
  score: number;
};

/** POST /api/score response */
export type ScoreResponse = {
  success: boolean;
  isHighScore: boolean;
  entry: ScoreEntry;
};
```

- [ ] **Step 2: Commit**

```bash
git add src/shared/api.ts
git commit -m "feat: add shared API types for leaderboard"
```

---

### Task 3: Server — Leaderboard API + Post Creation

**Files:**
- Create: `src/server/index.ts`

- [ ] **Step 1: Create the Hono server with leaderboard routes**

Uses `context` from `@devvit/web/server` for user identity (NOT raw headers). Uses `reddit.submitCustomPost()` for post creation.

```typescript
// src/server/index.ts
import { Hono } from 'hono';
import { redis, reddit, context } from '@devvit/web/server';
import type { UiResponse } from '@devvit/web/shared';
import type {
  LeaderboardResponse,
  ScoreEntry,
  ScoreResponse,
  ScoreSubmission,
} from '../shared/api.js';

const app = new Hono();

const LEADERBOARD_KEY = 'leaderboard:global';
const TOP_N = 10;

// GET /api/leaderboard — top 10 + current player's rank
app.get('/api/leaderboard', async (c) => {
  const topRaw = await redis.zRange(LEADERBOARD_KEY, 0, TOP_N - 1, {
    by: 'rank',
    reverse: true,
  });

  const entries: ScoreEntry[] = topRaw.map((item, i) => ({
    username: item.member,
    score: item.score,
    rank: i + 1,
  }));

  // Get current user's entry if they have one
  let playerEntry: ScoreEntry | null = null;
  const username = context.username;
  if (username) {
    try {
      const score = await redis.zScore(LEADERBOARD_KEY, username);
      if (score !== undefined && score !== null) {
        const rank = await redis.zRank(LEADERBOARD_KEY, username);
        const total = await redis.zCard(LEADERBOARD_KEY);
        playerEntry = {
          username,
          score,
          rank: total - (rank ?? 0),
        };
      }
    } catch {
      // No score yet
    }
  }

  return c.json({ entries, playerEntry } satisfies LeaderboardResponse);
});

// POST /api/score — submit a score (only updates if higher)
app.post('/api/score', async (c) => {
  const username = context.username;
  if (!username) {
    return c.json({ error: 'Not authenticated' }, 401);
  }

  const body = (await c.req.json()) as ScoreSubmission;
  const newScore = body.score;

  if (typeof newScore !== 'number' || newScore < 0 || !Number.isFinite(newScore)) {
    return c.json({ error: 'Invalid score' }, 400);
  }

  // Round to 2 decimal places (survival time in seconds)
  const roundedScore = Math.round(newScore * 100) / 100;

  // Only keep the highest score per user
  const existing = await redis.zScore(LEADERBOARD_KEY, username);
  const isHighScore = existing === undefined || existing === null || roundedScore > existing;

  if (isHighScore) {
    await redis.zAdd(LEADERBOARD_KEY, { member: username, score: roundedScore });
  }

  const total = await redis.zCard(LEADERBOARD_KEY);
  const rank = await redis.zRank(LEADERBOARD_KEY, username);

  const entry: ScoreEntry = {
    username,
    score: isHighScore ? roundedScore : (existing ?? 0),
    rank: total - (rank ?? 0),
  };

  return c.json({ success: true, isHighScore, entry } satisfies ScoreResponse);
});

// POST /internal/menu/create-post — moderator action to create a game post
app.post('/internal/menu/create-post', async (c) => {
  const post = await reddit.submitCustomPost({
    title: 'Clone Dodge — Dodge the Clones!',
  });

  return c.json<UiResponse>({
    navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
  }, 200);
});

export default app;
```

- [ ] **Step 2: Verify build**

Run: `npm run build`
Expected: `dist/server/index.cjs` is generated without errors.

- [ ] **Step 3: Commit**

```bash
git add src/server/index.ts
git commit -m "feat: add Hono server with leaderboard API and post creation"
```

---

### Task 4: Move + Patch Game Assets

**Files:**
- Copy: `assets/index-0VBZMQeT.js` → `public/assets/index-0VBZMQeT.js` (with one-line patch)
- Copy: `fonts/*` → `public/fonts/*`
- Remove: `ADS.json`, `sprites.manifest.json`, original `assets/`, `fonts/`, `index.html`

- [ ] **Step 1: Create directories and copy assets**

```bash
mkdir -p public/assets public/fonts
cp assets/index-0VBZMQeT.js public/assets/
cp fonts/* public/fonts/
```

- [ ] **Step 2: Patch the game bundle for score interception**

In `public/assets/index-0VBZMQeT.js`, find the unique string:

```
n.musicStarted=!1}const np
```

Replace with:

```
n.musicStarted=!1,window.dispatchEvent(new CustomEvent("game:over",{detail:{score:n.survivalTime}}))}const np
```

This inserts a single `CustomEvent` dispatch right after the death handler completes (after `nt.stopMusic()` and `n.musicStarted=!1`). The event carries `n.survivalTime` as the score. The `game.js` bridge listens for this event.

**Verify** the patch is correct: search the patched file for `game:over` — should appear exactly once.

- [ ] **Step 3: Remove original files no longer needed**

```bash
rm -r assets/ fonts/ ADS.json sprites.manifest.json index.html
```

- [ ] **Step 4: Commit**

```bash
git add public/assets/ public/fonts/
git commit -m "feat: move game assets to public/, patch bundle for score events"
```

---

### Task 5: Create Game HTML + Bridge Script

**Files:**
- Create: `public/game.html`
- Create: `public/game.css`
- Create: `public/game.js`

The original `index.html` is adapted:
1. Remove MakerMint branding/loading screen (Reddit has its own loading)
2. Remove Google Fonts external link (not needed in Devvit webview)
3. Extract CSS to `game.css` and JS to `game.js` (Devvit requirement: no inline CSS/JS)
4. Fix script src path (was `/apps/clone-dogdge/assets/...`, now relative `assets/...`)
5. Add MakerMint session shim to avoid 5-second init delay
6. Add score submission bridge

- [ ] **Step 1: Create `public/game.css`**

```css
html, body {
  margin: 0;
  height: 100%;
  background: #0b0b0b;
  overflow: hidden;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}
body {
  display: flex;
  align-items: center;
  justify-content: center;
}
#game {
  display: block;
  image-rendering: pixelated;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
```

- [ ] **Step 2: Create `public/game.js`**

This script MUST be loaded BEFORE the game bundle. It:
1. Shims the MakerMint session handshake to prevent a 5-second delay
2. Listens for the `game:over` CustomEvent (dispatched by our bundle patch)
3. Submits the score to the Devvit server

```javascript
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
      const res = await fetch('/api/score', {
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
```

- [ ] **Step 3: Create `public/game.html`**

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <title>Clone Dodge</title>
  <link rel="stylesheet" href="game.css" />
</head>
<body>
  <canvas id="game"></canvas>
  <!-- Bridge MUST load before game bundle -->
  <script src="game.js"></script>
  <script type="module" crossorigin src="assets/index-0VBZMQeT.js"></script>
</body>
</html>
```

- [ ] **Step 4: Commit**

```bash
git add public/game.html public/game.css public/game.js
git commit -m "feat: create Devvit-adapted game HTML with score bridge and session shim"
```

---

### Task 6: Create Splash Screen (Inline Post Preview)

**Files:**
- Create: `public/splash.html`
- Create: `public/splash.css`
- Create: `public/splash.js`

The splash screen is what users see inline in their Reddit feed. It shows the game title, a Play button, and the top 10 scores. Tapping Play uses `requestExpandedMode(event, 'game')` to launch the game in expanded view.

- [ ] **Step 1: Create `public/splash.css`**

```css
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: #0b0b0b;
  color: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 24px;
}

.splash {
  text-align: center;
  max-width: 360px;
  width: 100%;
}

.splash h1 {
  font-size: 32px;
  font-weight: 700;
  margin-bottom: 8px;
  letter-spacing: -0.5px;
}

.splash .subtitle {
  font-size: 14px;
  color: #888;
  margin-bottom: 24px;
}

.play-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: #25c2a0;
  color: #fff;
  border: none;
  border-radius: 12px;
  padding: 14px 40px;
  font-size: 18px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s;
  margin-bottom: 28px;
}

.play-btn:hover {
  background: #1fa88a;
}

.play-btn:active {
  transform: scale(0.97);
}

.leaderboard {
  text-align: left;
  width: 100%;
}

.leaderboard h2 {
  font-size: 14px;
  font-weight: 600;
  color: #888;
  text-transform: uppercase;
  letter-spacing: 1px;
  margin-bottom: 12px;
}

.leaderboard ol {
  list-style: none;
  padding: 0;
}

.leaderboard li {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid #1a1a1a;
  font-size: 15px;
}

.leaderboard li .rank {
  color: #555;
  width: 28px;
  flex-shrink: 0;
}

.leaderboard li .name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.leaderboard li .score-val {
  color: #25c2a0;
  font-weight: 600;
  margin-left: 12px;
}

.leaderboard .empty {
  color: #555;
  font-size: 14px;
  padding: 12px 0;
}
```

- [ ] **Step 2: Create `public/splash.js`**

Uses `requestExpandedMode` from `@devvit/web/client` to navigate to the game entrypoint. This requires a trusted click event.

```javascript
import { requestExpandedMode } from '@devvit/web/client';

var list = document.getElementById('leaderboard-list');
var playBtn = document.getElementById('play-btn');

// Fetch and render leaderboard
async function loadLeaderboard() {
  try {
    var res = await fetch('/api/leaderboard');
    if (!res.ok) return;
    var data = await res.json();

    if (!data.entries || data.entries.length === 0) {
      list.innerHTML = '<li class="empty">No scores yet. Be the first!</li>';
      return;
    }

    list.innerHTML = data.entries
      .map(function (e, i) {
        return '<li>' +
          '<span class="rank">' + (i + 1) + '.</span>' +
          '<span class="name">' + escapeHtml(e.username) + '</span>' +
          '<span class="score-val">' + formatScore(e.score) + 's</span>' +
          '</li>';
      })
      .join('');
  } catch (err) {
    list.innerHTML = '<li class="empty">Could not load leaderboard</li>';
  }
}

function escapeHtml(str) {
  var div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatScore(seconds) {
  return seconds.toFixed(2);
}

// Navigate to game entrypoint using Devvit SDK (requires trusted click event)
playBtn.addEventListener('click', function (e) {
  requestExpandedMode(e, 'game');
});

loadLeaderboard();
```

- [ ] **Step 3: Create `public/splash.html`**

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <title>Clone Dodge</title>
  <link rel="stylesheet" href="splash.css" />
</head>
<body>
  <div class="splash">
    <h1>Clone Dodge</h1>
    <p class="subtitle">Dodge the clones. Survive as long as you can.</p>
    <button id="play-btn" class="play-btn">&#9654; Play</button>
    <div class="leaderboard">
      <h2>Top Scores</h2>
      <ol id="leaderboard-list">
        <li class="empty">Loading...</li>
      </ol>
    </div>
  </div>
  <script type="module" src="splash.js"></script>
</body>
</html>
```

- [ ] **Step 4: Commit**

```bash
git add public/splash.html public/splash.css public/splash.js
git commit -m "feat: add splash screen with leaderboard and Devvit navigation"
```

---

### Task 7: Build + Playtest Verification

- [ ] **Step 1: Run the full build**

Run: `npm run build`
Expected: `dist/server/index.cjs` is generated without errors. No TypeScript errors.

- [ ] **Step 2: Log into Devvit**

Run: `devvit login`
Expected: Browser opens, authenticate with Reddit account.

- [ ] **Step 3: Create a test subreddit**

Go to reddit.com and create a test subreddit (e.g., `r/CloneDodgeTest`) if you don't have one. You must be a moderator of this subreddit.

- [ ] **Step 4: Start playtest**

Run: `devvit playtest r/CloneDodgeTest`
Expected: App is uploaded and installed on the test subreddit. CLI shows playtest URL.

- [ ] **Step 5: Create a game post**

In the test subreddit, open the mod menu (three dots) → "Create Clone Dodge Post". A new post should appear with the splash screen showing the title, Play button, and empty leaderboard.

- [ ] **Step 6: Play the game**

Tap Play → game expands to full view → play until death → verify:
1. Game loads without a 5-second delay (MakerMint session shim works)
2. Canvas renders properly
3. After death, score is submitted (check browser dev tools Network tab for `POST /api/score`)
4. Go back to splash → leaderboard shows your score

- [ ] **Step 7: Final commit**

```bash
git add -A
git commit -m "feat: Clone Dodge Devvit app — ready for playtest"
```

---

## Notes

### Score Interception — Bundle Patch Details

The game bundle tracks `survivalTime` (float, seconds survived). On death, the bundle runs:

```javascript
// Minified death handler (reconstructed):
n.survivalTime > n.bestTime
  ? (n.bestTime = n.survivalTime, n.newHighScore = true, n.storage && n.storage.save("high_scores", {bestTime: n.bestTime}))
  : (n.newHighScore = false);
nt.play("explode", {volume: 0.8});
nt.play("gameOver", {volume: 0.6, delay: 0.5});
nt.stopMusic();
n.musicStarted = false;
// ^^^ OUR PATCH GOES HERE: dispatch CustomEvent with survivalTime
```

The unique patch target string is `n.musicStarted=!1}const np` (appears exactly once in the bundle). We insert the CustomEvent dispatch before the closing `}`.

### MakerMint Session Shim

The game's storage system (`Wd()`) sends `MAKERMINT_REQUEST_SESSION` via `postMessage` to `window.parent` and listens on `window` for up to 5 seconds. In Devvit, the parent frame ignores this message. Our `game.js` proactively sends `{type: 'MAKERMINT_SESSION', session: null}` via `setTimeout(fn, 0)`. Since game.js loads synchronously before the module bundle, the timeout fires right after the bundle's `Wd()` adds its listener, so the response arrives instantly. The game falls back to null storage (no local persistence), but we use the server leaderboard instead.

### Devvit v0.12 API Notes

- **Navigation**: `requestExpandedMode(clickEvent, 'game')` from `@devvit/web/client` — requires a trusted mouse event
- **User identity**: `context.username` from `@devvit/web/server` — automatically populated by Devvit platform
- **Post creation**: `reddit.submitCustomPost({title})` — automatically uses the `default` entrypoint
- **Redis**: Standard `redis.zAdd()`, `redis.zRange()`, etc. from `@devvit/web/server`
- **Menu response**: Return `{navigateTo: url}` as `UiResponse` to redirect after post creation
