CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY, version INTEGER NOT NULL, started_at INTEGER NOT NULL,
  last_received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  draw TEXT NOT NULL, winners TEXT NOT NULL, matches TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('playing','completed','reset')), champion TEXT
);
CREATE VIEW IF NOT EXISTS match_history AS
SELECT g.id AS game_id, g.version, CAST(j.key AS INTEGER)+1 AS match_no,
  j.value->>'$.stage' AS stage, j.value->>'$.left' AS left_id, j.value->>'$.right' AS right_id,
  j.value->>'$.winner' AS winner, j.value->>'$.loser' AS loser
FROM games g, json_each(g.matches) j;

CREATE VIEW IF NOT EXISTS game_summary AS
SELECT version, COUNT(*) AS starts, SUM(status='completed') AS completions,
  SUM(status='reset') AS resets, SUM(status='playing') AS unfinished,
  ROUND(100.0*SUM(status='completed')/COUNT(*),2) AS completion_pct
FROM games GROUP BY version;

CREATE VIEW IF NOT EXISTS clip_stats AS
WITH appearances AS (
  SELECT version, winner AS clip_id, 1 AS won FROM match_history
  UNION ALL SELECT version, loser, 0 FROM match_history
), champions AS (
  SELECT version, champion, COUNT(*) AS titles FROM games WHERE status='completed' GROUP BY version, champion
)
SELECT a.version, a.clip_id, COUNT(*) AS appearances, SUM(a.won) AS wins,
  ROUND(100.0*AVG(a.won),2) AS win_pct, COALESCE(c.titles,0) AS titles
FROM appearances a LEFT JOIN champions c ON c.champion=a.clip_id AND c.version=a.version
GROUP BY a.version,a.clip_id;
