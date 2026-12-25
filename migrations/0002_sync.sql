-- People whose first reply to a player was already looked up. Remembering them
-- saves paying for the same search every night.
CREATE TABLE people (
  player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  who TEXT NOT NULL,
  PRIMARY KEY (player_id, who)
) WITHOUT ROWID;

-- What each sync did for each player.
CREATE TABLE syncs (
  id INTEGER PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  -- When it finished, in seconds since 1970.
  finished_at INTEGER NOT NULL,
  added INTEGER NOT NULL,
  -- What a limit left out, or what went wrong. NULL when all is well.
  problem TEXT
);
CREATE INDEX syncs_by_player ON syncs (player_id, id);
