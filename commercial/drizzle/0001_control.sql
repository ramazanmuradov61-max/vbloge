CREATE TABLE platform_owner(slot INTEGER PRIMARY KEY CHECK(slot=1), member_id TEXT NOT NULL UNIQUE REFERENCES members(id));
--> statement-breakpoint
CREATE TABLE suspensions(member_id TEXT PRIMARY KEY REFERENCES members(id), actor TEXT NOT NULL REFERENCES members(id), reason TEXT NOT NULL, created_at TEXT NOT NULL, CHECK(member_id<>actor));
