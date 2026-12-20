CREATE TABLE IF NOT EXISTS quick_runs (
  player TEXT PRIMARY KEY NOT NULL,
  seed TEXT NOT NULL,
  solved INTEGER NOT NULL,
  guesses INTEGER NOT NULL,
  splits TEXT NOT NULL,
  posted INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS quick_posted ON quick_runs(posted);
CREATE TABLE IF NOT EXISTS daily_runs (
  day INTEGER NOT NULL,
  player TEXT NOT NULL,
  solved INTEGER NOT NULL,
  guesses INTEGER NOT NULL,
  splits TEXT NOT NULL,
  posted INTEGER NOT NULL,
  PRIMARY KEY (day, player)
);
CREATE INDEX IF NOT EXISTS daily_posted ON daily_runs(posted);
CREATE INDEX IF NOT EXISTS daily_scores ON daily_runs(day, solved DESC, guesses ASC, posted);
