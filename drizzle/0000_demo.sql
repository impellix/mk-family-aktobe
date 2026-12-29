CREATE TABLE demo_sessions (id TEXT PRIMARY KEY, revision TEXT NOT NULL, body TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX demo_session_expiry ON demo_sessions(expires);
--> statement-breakpoint
CREATE TABLE demo_orders (id INTEGER PRIMARY KEY AUTOINCREMENT, body TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE demo_metrics (label TEXT PRIMARY KEY, hits INTEGER NOT NULL DEFAULT 0);
