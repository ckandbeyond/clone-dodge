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
