import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { createServer, context } from '@devvit/server';
import { redis, reddit } from '@devvit/web/server';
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
  try {
    const post = await reddit.submitCustomPost({
      title: 'Clone Dodge — Dodge the Clones!',
      subredditName: context.subredditName,
      textFallback: {
        text: 'Clone Dodge — Dodge the Clones! Play at reddit.com.',
      },
    });

    return c.json<UiResponse>({
      navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
    }, 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return c.json<UiResponse>({
      showToast: { text: `Error: ${message}`, appearance: 'neutral' },
    }, 200);
  }
});

// Start the server using Devvit's createServer
serve({
  fetch: app.fetch,
  createServer,
  port: 3000,
});
