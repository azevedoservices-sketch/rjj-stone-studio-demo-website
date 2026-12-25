CREATE TABLE rjj_requests (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'New', name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', details TEXT NOT NULL, created TEXT NOT NULL, updated TEXT NOT NULL, next_action TEXT NOT NULL DEFAULT '', tracking TEXT UNIQUE NOT NULL, public_update TEXT NOT NULL DEFAULT ''
);
CREATE INDEX rjj_request_idx ON rjj_requests(kind,status,created);
CREATE TABLE rjj_slabs (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, material TEXT NOT NULL, dimensions TEXT NOT NULL, finish TEXT NOT NULL, availability TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', photo TEXT NOT NULL DEFAULT '', updated TEXT NOT NULL
);
