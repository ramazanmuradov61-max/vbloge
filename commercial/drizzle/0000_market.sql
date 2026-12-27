CREATE TABLE members(id TEXT PRIMARY KEY, subject TEXT NOT NULL UNIQUE, name TEXT NOT NULL, buyer INTEGER NOT NULL DEFAULT 0, blogger INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE portraits(id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES members, object_key TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE profiles(id TEXT PRIMARY KEY, curator_id TEXT NOT NULL REFERENCES members, user_id TEXT UNIQUE REFERENCES members, email_hash TEXT UNIQUE NOT NULL, handle TEXT NOT NULL COLLATE NOCASE UNIQUE, name TEXT NOT NULL, city TEXT NOT NULL, region TEXT NOT NULL, category TEXT NOT NULL, photo_id TEXT REFERENCES portraits, data TEXT NOT NULL, prices TEXT NOT NULL, dates TEXT NOT NULL, contacts TEXT, notes TEXT, state TEXT NOT NULL CHECK(state IN ('draft','pending','confirmed','published','paused','archived')), version INTEGER DEFAULT 1 NOT NULL, claimed_at TEXT, publication_at TEXT, CHECK(state<>'published' OR (user_id IS NOT NULL AND publication_at IS NOT NULL)));
--> statement-breakpoint
CREATE INDEX by_visibility ON profiles(state,category,region);
--> statement-breakpoint
CREATE TABLE accounts(platform TEXT,handle TEXT COLLATE NOCASE,profile_id TEXT NOT NULL REFERENCES profiles,PRIMARY KEY(platform,handle));
--> statement-breakpoint
CREATE TABLE invites(token TEXT PRIMARY KEY,profile_id TEXT NOT NULL UNIQUE REFERENCES profiles,expires INTEGER NOT NULL,used_at TEXT);
--> statement-breakpoint
CREATE TABLE leads(id TEXT PRIMARY KEY, name TEXT, contact TEXT, company TEXT, product TEXT, city TEXT, budget INTEGER NOT NULL CHECK(budget>=0), desired_date TEXT, wishes TEXT, kind TEXT, handled_at TEXT, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE clients(id TEXT PRIMARY KEY,lead_id TEXT UNIQUE REFERENCES leads,name TEXT,company TEXT,city TEXT,contact TEXT,industry TEXT,source TEXT,categories TEXT,budget INTEGER NOT NULL CHECK(budget>=0),stage TEXT NOT NULL,task TEXT,next_contact TEXT,version INTEGER NOT NULL DEFAULT 1);
--> statement-breakpoint
CREATE TABLE client_notes(id INTEGER PRIMARY KEY,client_id TEXT NOT NULL REFERENCES clients,author TEXT NOT NULL REFERENCES members,body TEXT NOT NULL,created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE baskets(user_id TEXT REFERENCES members,profile_id TEXT REFERENCES profiles,price INTEGER NOT NULL CHECK(price>0),format TEXT NOT NULL,platform TEXT NOT NULL,version INTEGER NOT NULL,PRIMARY KEY(user_id,profile_id));
--> statement-breakpoint
CREATE TABLE campaigns(id TEXT PRIMARY KEY,buyer_id TEXT NOT NULL REFERENCES members,title TEXT NOT NULL,kind TEXT CHECK(kind IN ('open','direct')),state TEXT NOT NULL DEFAULT 'open' CHECK(state IN ('open','paused','closed')),budget INTEGER NOT NULL CHECK(budget>0),cap INTEGER NOT NULL CHECK(cap>0 AND cap<=budget),slots INTEGER NOT NULL CHECK(slots BETWEEN 1 AND 1000),deadline TEXT NOT NULL,terms TEXT NOT NULL,platform TEXT NOT NULL,format TEXT NOT NULL,category TEXT NOT NULL,region TEXT NOT NULL,min_followers INTEGER NOT NULL,max_followers INTEGER NOT NULL CHECK(max_followers>=min_followers),created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX buyer_campaigns ON campaigns(buyer_id,created_at);
--> statement-breakpoint
CREATE TABLE offers(id TEXT PRIMARY KEY,campaign_id TEXT NOT NULL REFERENCES campaigns,profile_id TEXT NOT NULL REFERENCES profiles,buyer_id TEXT NOT NULL REFERENCES members,author_id TEXT NOT NULL REFERENCES members,kind TEXT NOT NULL CHECK(kind IN ('invite','application')), state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','rejected','withdrawn')), platform TEXT NOT NULL, format TEXT NOT NULL,price INTEGER NOT NULL CHECK(price>0),proposer TEXT NOT NULL REFERENCES members,version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL, CHECK(author_id<>buyer_id),CHECK(proposer IN (buyer_id,author_id)),UNIQUE(id,campaign_id,profile_id));
--> statement-breakpoint
CREATE UNIQUE INDEX one_active ON offers(campaign_id,profile_id) WHERE state IN ('pending','accepted');
--> statement-breakpoint
CREATE INDEX buyer_inbox ON offers(buyer_id,created_at);
--> statement-breakpoint
CREATE INDEX creator_inbox ON offers(author_id,created_at);
--> statement-breakpoint
CREATE TABLE messages(id INTEGER PRIMARY KEY AUTOINCREMENT,offer_id TEXT NOT NULL REFERENCES offers,sender TEXT NOT NULL REFERENCES members,body TEXT NOT NULL,photo_id TEXT REFERENCES portraits,created_at TEXT NOT NULL,edited_at TEXT,reply_to INTEGER,UNIQUE(offer_id,id),FOREIGN KEY(offer_id,reply_to) REFERENCES messages(offer_id,id));
--> statement-breakpoint
CREATE TABLE chat_state(offer_id TEXT REFERENCES offers,user_id TEXT REFERENCES members,seen INTEGER DEFAULT 0,draft TEXT DEFAULT '',PRIMARY KEY(offer_id,user_id));
--> statement-breakpoint
CREATE TABLE deals(id TEXT PRIMARY KEY,campaign_id TEXT NOT NULL,profile_id TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>0),state TEXT NOT NULL,terms TEXT NOT NULL,due TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,UNIQUE(campaign_id,profile_id),FOREIGN KEY(id,campaign_id,profile_id) REFERENCES offers(id,campaign_id,profile_id));
--> statement-breakpoint
CREATE TABLE deal_history(id INTEGER PRIMARY KEY,deal_id TEXT NOT NULL REFERENCES deals,actor TEXT NOT NULL REFERENCES members,state TEXT NOT NULL,body TEXT NOT NULL,at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE reviews(deal_id TEXT REFERENCES deals,actor TEXT REFERENCES members,rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),body TEXT,PRIMARY KEY(deal_id,actor));
--> statement-breakpoint
CREATE TABLE alerts(id INTEGER PRIMARY KEY,user_id TEXT NOT NULL REFERENCES members,event TEXT NOT NULL,subject TEXT NOT NULL,read_at TEXT,created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX inbox ON alerts(user_id,id DESC);
--> statement-breakpoint
CREATE TABLE journal(id INTEGER PRIMARY KEY,actor TEXT REFERENCES members,action TEXT NOT NULL,subject TEXT NOT NULL,at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE receipts(scope TEXT NOT NULL,nonce TEXT NOT NULL,fingerprint TEXT NOT NULL,result TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(scope,nonce));
--> statement-breakpoint
CREATE TABLE quotas(key TEXT PRIMARY KEY,count INTEGER NOT NULL,expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE guards(id TEXT PRIMARY KEY,ok INTEGER NOT NULL CONSTRAINT mutation_guard CHECK(ok=1));
