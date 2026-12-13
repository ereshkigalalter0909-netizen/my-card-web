CREATE TABLE IF NOT EXISTS books (
  version INTEGER PRIMARY KEY, revision TEXT UNIQUE NOT NULL, updated INTEGER NOT NULL,
  author TEXT NOT NULL, note TEXT NOT NULL, count INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS book_parts (
  revision TEXT NOT NULL REFERENCES books(revision) ON DELETE CASCADE,
  part INTEGER NOT NULL, content TEXT NOT NULL, PRIMARY KEY (revision,part)
);
CREATE TABLE IF NOT EXISTS portraits (
  hash TEXT PRIMARY KEY, mime TEXT NOT NULL, published INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS portrait_parts (
  hash TEXT NOT NULL REFERENCES portraits(hash) ON DELETE CASCADE,
  part INTEGER NOT NULL, content TEXT NOT NULL, PRIMARY KEY (hash,part)
);
-- A failed precondition rolls back the entire D1 batch before it removes any draft.
CREATE TABLE IF NOT EXISTS revision_guard (
  valid INTEGER NOT NULL CONSTRAINT stale_revision CHECK(valid = 1)
);
