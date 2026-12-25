-- One database holds one game.

CREATE TABLE game (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  -- Decides when a day starts and ends, for every player.
  time_zone TEXT NOT NULL
);
INSERT INTO game VALUES (1, 'Outpost', 'UTC');

-- What earns points. Changing one changes past scores too.
CREATE TABLE actions (
  name TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  points INTEGER NOT NULL CHECK (points BETWEEN 0 AND 1000),
  -- At most this many a day count. NULL means no limit.
  daily_cap INTEGER CHECK (daily_cap > 0),
  -- 1 when it is read from X, so nobody can add it by hand.
  automatic INTEGER NOT NULL,
  position INTEGER NOT NULL
);
INSERT INTO actions VALUES
  ('reply', 'Reply to somebody', 1, NULL, 1, 1),
  ('post', 'Original post', 2, NULL, 1, 2),
  ('new-person', 'Somebody new replies to you', 3, NULL, 1, 3),
  ('conversation', 'Back-and-forth conversation', 5, NULL, 1, 4),
  ('tried', 'Somebody tries what you make', 25, NULL, 0, 5),
  ('feedback', 'Somebody gives you feedback', 40, NULL, 0, 6);

CREATE TABLE players (
  id INTEGER PRIMARY KEY,
  -- The address they sign in with. Never shown to other players.
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  -- Their X handle, without the @. NULL until they add it.
  x TEXT UNIQUE COLLATE NOCASE,
  daily_goal INTEGER NOT NULL DEFAULT 10 CHECK (daily_goal > 0)
);

CREATE TABLE entries (
  id INTEGER PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  action TEXT NOT NULL REFERENCES actions (name),
  count INTEGER NOT NULL DEFAULT 1 CHECK (count > 0),
  -- The player's post on X that it is about.
  post_id TEXT,
  -- Tells the other person apart without naming them.
  who TEXT,
  note TEXT
);
CREATE INDEX entries_by_player ON entries (player_id, date);
-- Two syncs that overlap can't score the same thing twice.
CREATE UNIQUE INDEX one_entry_per_post ON entries (player_id, post_id)
  WHERE who IS NULL;
CREATE UNIQUE INDEX new_only_once ON entries (player_id, who)
  WHERE action = 'new-person';
CREATE UNIQUE INDEX one_conversation_a_day ON entries (player_id, who, date)
  WHERE action = 'conversation';
