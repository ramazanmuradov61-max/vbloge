ALTER TABLE profiles ADD COLUMN shared INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN starred INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN team TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE claim_requests(profile_id TEXT PRIMARY KEY REFERENCES profiles(id), applicant TEXT UNIQUE NOT NULL REFERENCES members(id), email TEXT NOT NULL, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE placements(id TEXT PRIMARY KEY,profile_id TEXT NOT NULL REFERENCES profiles(id),client_id TEXT REFERENCES clients(id),day TEXT NOT NULL,clock TEXT NOT NULL,minutes INTEGER NOT NULL,start INTEGER NOT NULL,finish INTEGER NOT NULL CHECK(finish>start),campaign TEXT NOT NULL,format TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>=0),paid INTEGER NOT NULL CHECK(paid>=0 AND paid<=amount),state TEXT NOT NULL,brief TEXT NOT NULL,note TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX placements_range ON placements(profile_id,start,finish);
--> statement-breakpoint
CREATE TABLE booking_history(id INTEGER PRIMARY KEY,booking TEXT NOT NULL REFERENCES placements(id),actor TEXT NOT NULL REFERENCES members(id),at TEXT NOT NULL,amount INTEGER NOT NULL,paid INTEGER NOT NULL,state TEXT NOT NULL,start INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE reminder_settings(user_id TEXT PRIMARY KEY REFERENCES members(id),hours TEXT NOT NULL,morning INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE reminder_log(key TEXT PRIMARY KEY,created_at TEXT NOT NULL);
