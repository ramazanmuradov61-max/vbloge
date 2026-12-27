CREATE TABLE commission_rules(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), mode text NOT NULL CHECK(mode IN ('self','managed')),
 bps int NOT NULL CHECK(bps BETWEEN 0 AND 10000), minimum bigint NOT NULL CHECK(minimum>=0), applied_at timestamptz NOT NULL DEFAULT now());
INSERT INTO commission_rules(mode,bps,minimum) VALUES ('self',700,0),('managed',1200,500000);
CREATE TABLE platforms (name text PRIMARY KEY, approved boolean NOT NULL DEFAULT false,reviewed_at timestamptz);
INSERT INTO platforms(name) VALUES ('vk'),('telegram'),('youtube');
CREATE TABLE campaigns(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),buyer_id uuid NOT NULL REFERENCES users,client_id uuid REFERENCES clients,
 title text NOT NULL,kind text NOT NULL CHECK(kind IN ('direct','open','managed')),state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','paused','closed')),
 budget bigint NOT NULL CHECK(budget>0),cap bigint NOT NULL CHECK(cap>0 AND cap<=budget),slots int NOT NULL CHECK(slots BETWEEN 1 AND 1000),
 deadline date NOT NULL,terms text NOT NULL,platform text NOT NULL REFERENCES platforms,format text NOT NULL,region text,category text,
 bps int NOT NULL CHECK(bps BETWEEN 0 AND 10000), minimum bigint NOT NULL CHECK(minimum>=0),created_at timestamptz DEFAULT now());
CREATE INDEX open_market ON campaigns(state,kind,deadline);
CREATE TABLE campaign_requirements(campaign_id uuid PRIMARY KEY REFERENCES campaigns,min_followers int NOT NULL CHECK(min_followers>=0),
 max_followers int NOT NULL CHECK(max_followers>=min_followers));
CREATE TABLE applications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),campaign_id uuid NOT NULL REFERENCES campaigns,
 profile_id uuid NOT NULL REFERENCES blogger_profiles,price bigint NOT NULL CHECK(price>0),message text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('invite','application')),state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','rejected','withdrawn')),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(id,campaign_id,profile_id));
CREATE UNIQUE INDEX one_offer ON applications(campaign_id,profile_id) WHERE state IN ('pending','accepted');
CREATE TABLE proposals(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),client_id uuid NOT NULL REFERENCES clients,created_by uuid NOT NULL REFERENCES users,
 title text NOT NULL,body jsonb NOT NULL,token_hash text UNIQUE,expires_at timestamptz,revoked_at timestamptz,approved_at timestamptz,campaign_id uuid UNIQUE REFERENCES campaigns);
CREATE TABLE proposal_items(proposal_id uuid REFERENCES proposals,profile_id uuid REFERENCES blogger_profiles,
 tier text CHECK(tier IN ('economy','optimal','extended')),price bigint NOT NULL CHECK(price>0),forecast_views int CHECK(forecast_views>=0),
 PRIMARY KEY(proposal_id,profile_id,tier));
CREATE TABLE deals(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),application_id uuid NOT NULL UNIQUE,
 campaign_id uuid NOT NULL REFERENCES campaigns,profile_id uuid NOT NULL REFERENCES blogger_profiles,amount bigint NOT NULL CHECK(amount>0),
 fee bigint NOT NULL CHECK(fee>=0),bps int NOT NULL CHECK(bps BETWEEN 0 AND 10000), state text NOT NULL DEFAULT 'payment',
 due date NOT NULL,version integer NOT NULL DEFAULT 1,created_at timestamptz NOT NULL DEFAULT now(),erid text,ord_state text DEFAULT 'unverified',marking_by text,
 FOREIGN KEY(application_id,campaign_id,profile_id) REFERENCES applications(id,campaign_id,profile_id),UNIQUE(campaign_id,profile_id));
CREATE TABLE campaign_participants (campaign_id uuid,profile_id uuid,PRIMARY KEY(campaign_id,profile_id),
 FOREIGN KEY(campaign_id,profile_id) REFERENCES deals(campaign_id,profile_id));
CREATE TABLE deal_status_history(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,deal_id uuid NOT NULL REFERENCES deals,
 actor uuid NOT NULL REFERENCES users,old_state text,new_state text NOT NULL,comment text,created_at timestamptz DEFAULT now());
CREATE TRIGGER immutable_history BEFORE UPDATE OR DELETE ON deal_status_history FOR EACH ROW EXECUTE FUNCTION reject_mutation();
CREATE TABLE chats(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),application_id uuid NOT NULL UNIQUE REFERENCES applications,deal_id uuid UNIQUE REFERENCES deals);
CREATE TABLE chat_members(chat_id uuid REFERENCES chats,user_id uuid REFERENCES users,last_read bigint DEFAULT 0,draft text DEFAULT '',PRIMARY KEY(chat_id,user_id));
CREATE TABLE messages(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,chat_id uuid NOT NULL REFERENCES chats,sender uuid NOT NULL REFERENCES users,
 body text NOT NULL,attachment_id uuid REFERENCES attachments,reply_to bigint,created_at timestamptz NOT NULL DEFAULT now(),edited_at timestamptz,
 UNIQUE(chat_id,id),FOREIGN KEY(chat_id,reply_to) REFERENCES messages(chat_id,id));
CREATE TABLE reports(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),deal_id uuid NOT NULL REFERENCES deals,author uuid NOT NULL REFERENCES users,
 publication text NOT NULL,reach int CHECK(reach>=0),views int CHECK(views>=0),body text,created_at timestamptz DEFAULT now());
CREATE TABLE reviews(deal_id uuid REFERENCES deals,user_id uuid REFERENCES users,rating int NOT NULL CHECK(rating BETWEEN 1 AND 5),
 body text NOT NULL,PRIMARY KEY(deal_id,user_id));
CREATE TABLE documents(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),deal_id uuid NOT NULL REFERENCES deals,
 attachment_id uuid NOT NULL REFERENCES attachments,kind text NOT NULL,created_by uuid NOT NULL REFERENCES users,created_at timestamptz DEFAULT now());
CREATE TABLE financial_operations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),deal_id uuid NOT NULL REFERENCES deals,
 actor uuid NOT NULL REFERENCES users,kind text NOT NULL CHECK(kind IN ('receipt','payout','refund','expense','payout_return')),
 amount bigint NOT NULL CHECK(amount>0),document_ref text NOT NULL,comment text NOT NULL,occurred_on date NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX ledger_deal ON financial_operations(deal_id,kind);
CREATE TRIGGER immutable_finance BEFORE UPDATE OR DELETE ON financial_operations FOR EACH ROW EXECUTE FUNCTION reject_mutation();
CREATE VIEW balances AS SELECT d.id,d.amount,d.fee,coalesce(sum(CASE f.kind WHEN 'receipt' THEN f.amount WHEN 'refund' THEN -f.amount ELSE 0 END),0) AS received,
 coalesce(sum(CASE f.kind WHEN 'payout' THEN f.amount WHEN 'payout_return' THEN -f.amount ELSE 0 END),0) AS paid,
 coalesce(sum(f.amount) FILTER(WHERE f.kind='expense'),0) AS expenses FROM deals d LEFT JOIN financial_operations f ON f.deal_id=d.id GROUP BY d.id;
