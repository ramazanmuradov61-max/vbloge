CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE NOT NULL CHECK(email=lower(email)),
 name text NOT NULL, password_hash text, verified_at timestamptz, disabled_at timestamptz,
 otp_cipher text, otp_step bigint NOT NULL DEFAULT -1, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE roles (code text PRIMARY KEY);
INSERT INTO roles VALUES ('owner'),('admin'),('manager'),('buyer'),('blogger');
CREATE TABLE permissions (code text PRIMARY KEY);
INSERT INTO permissions VALUES ('crm'),('roster'),('approve'),('finance'),('staff'),('advertise'),('respond');
CREATE TABLE role_permissions (role text REFERENCES roles, permission text REFERENCES permissions, PRIMARY KEY(role,permission));
INSERT INTO role_permissions SELECT r.code,p.code FROM roles r CROSS JOIN permissions p
 WHERE (r.code='owner' AND p.code IN ('crm','roster','approve','finance','staff'))
 OR (r.code='admin' AND p.code IN ('crm','roster','approve','finance'))
 OR (r.code='manager' AND p.code IN ('crm','roster'))
 OR (r.code='buyer' AND p.code='advertise') OR (r.code='blogger' AND p.code='respond');
CREATE TABLE user_roles (user_id uuid REFERENCES users, role text REFERENCES roles, PRIMARY KEY(user_id,role));
CREATE UNIQUE INDEX one_owner ON user_roles(role) WHERE role='owner';
CREATE TABLE sessions (hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users, mfa boolean NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL, revoked_at timestamptz);
CREATE INDEX session_owner ON sessions(user_id) WHERE revoked_at IS NULL;
CREATE TABLE challenges (hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users, purpose text NOT NULL
 CHECK(purpose IN ('verify','reset')), role text REFERENCES roles, expires_at timestamptz NOT NULL, used_at timestamptz);
CREATE INDEX live_challenges ON challenges(user_id,purpose) WHERE used_at IS NULL;
CREATE TABLE rate_limits (key text PRIMARY KEY, hits integer NOT NULL, expires_at timestamptz NOT NULL);
CREATE TABLE organizations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL,
 legal_type text CHECK (legal_type IN ('ip','ooo','npd','person')), created_at timestamptz DEFAULT now());
CREATE TABLE organization_members (organization_id uuid REFERENCES organizations, user_id uuid REFERENCES users,
 member_role text NOT NULL, PRIMARY KEY(organization_id,user_id));
CREATE TABLE attachments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES users,
 media_type text NOT NULL, size integer NOT NULL CHECK(size BETWEEN 1 AND 8388608),
 object_key uuid NOT NULL UNIQUE, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE blogger_profiles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid UNIQUE REFERENCES users,
 curator_id uuid NOT NULL REFERENCES users, name text NOT NULL, handle text NOT NULL, email text UNIQUE NOT NULL,
 city text NOT NULL, region text NOT NULL, category text NOT NULL, description text NOT NULL DEFAULT '',
 photo_id uuid REFERENCES attachments, contacts text NOT NULL DEFAULT '', notes text NOT NULL DEFAULT '',
 legal_type text CHECK(legal_type IN ('ip','ooo','npd','person')), barter boolean DEFAULT false, ugc boolean DEFAULT false,
 state text NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','pending','confirmed','published','paused','archived')),
 claimed_at timestamptz, publication_at timestamptz, verified_by uuid REFERENCES users,
 version integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(state<>'published' OR (publication_at IS NOT NULL AND verified_by IS NOT NULL AND user_id IS NOT NULL))
);
CREATE UNIQUE INDEX profile_handle ON blogger_profiles(lower(handle));
CREATE INDEX profile_search ON blogger_profiles(state,region,category);
CREATE TABLE blogger_accounts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),profile_id uuid NOT NULL REFERENCES blogger_profiles,
 platform text NOT NULL, handle text NOT NULL, verified_at timestamptz, UNIQUE(platform,handle));
CREATE TABLE blogger_statistics (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account_id uuid NOT NULL REFERENCES blogger_accounts ON DELETE CASCADE,
 followers integer NOT NULL CHECK(followers>=0), reach integer NOT NULL CHECK(reach>=0), views integer NOT NULL CHECK(views>=0),
 likes integer NOT NULL CHECK(likes>=0), comments integer NOT NULL CHECK(comments>=0), er numeric(7,3) NOT NULL CHECK(er>=0),
 gender text NOT NULL, geography text NOT NULL, age text NOT NULL, source text NOT NULL, measured_on date NOT NULL,
 UNIQUE(account_id,measured_on));
CREATE TABLE blogger_pricing (profile_id uuid REFERENCES blogger_profiles, platform text NOT NULL, format text NOT NULL,
 price bigint NOT NULL CHECK(price>=0),package boolean NOT NULL,PRIMARY KEY(profile_id,platform,format));
CREATE TABLE blogger_availability (profile_id uuid REFERENCES blogger_profiles, day date NOT NULL, PRIMARY KEY(profile_id,day));
CREATE TABLE blogger_portfolio (profile_id uuid REFERENCES blogger_profiles,attachment_id uuid REFERENCES attachments,
 title text NOT NULL,PRIMARY KEY(profile_id,attachment_id));
CREATE TABLE manager_assignments (profile_id uuid REFERENCES blogger_profiles,manager_id uuid REFERENCES users,
 edit boolean NOT NULL DEFAULT false,pricing boolean NOT NULL DEFAULT false,calendar boolean NOT NULL DEFAULT false,
 receive boolean NOT NULL DEFAULT false,negotiate boolean NOT NULL DEFAULT false,agree boolean NOT NULL DEFAULT false,
 revoked_at timestamptz,PRIMARY KEY(profile_id,manager_id));
CREATE TABLE invitations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),profile_id uuid NOT NULL REFERENCES blogger_profiles,
 email text NOT NULL,token_hash text NOT NULL UNIQUE,created_by uuid NOT NULL REFERENCES users,expires_at timestamptz NOT NULL,
 revoked_at timestamptz, consumed_at timestamptz);
CREATE UNIQUE INDEX one_live_claim ON invitations(profile_id) WHERE revoked_at IS NULL AND consumed_at IS NULL;
CREATE TABLE clients (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), manager_id uuid NOT NULL REFERENCES users,
 buyer_id uuid REFERENCES users,organization_id uuid REFERENCES organizations, name text NOT NULL,company text NOT NULL,
 industry text,contact text NOT NULL,city text NOT NULL,source text,categories text,budget bigint CHECK(budget>=0),
 stage text NOT NULL CHECK(stage IN ('new','contact','discussion','selection','sent','agreement','payment','active','done','repeat','lost')),
 task text, next_contact timestamptz,version int DEFAULT 1 NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX crm_inbox ON clients(manager_id,stage,next_contact);
CREATE TABLE client_notes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),client_id uuid NOT NULL REFERENCES clients,
 author_id uuid NOT NULL REFERENCES users, body text NOT NULL, created_at timestamptz DEFAULT now());
CREATE INDEX note_history ON client_notes(client_id,created_at);
CREATE TABLE leads (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),client_id uuid REFERENCES clients,
 name text NOT NULL, contact text NOT NULL, company text NOT NULL, product text NOT NULL,city text NOT NULL,
 budget bigint CHECK(budget>=0),desired_date date, wishes text,kind text NOT NULL CHECK(kind IN ('self','managed','open','blogger')),
 assignee uuid REFERENCES users,handled_at timestamptz,created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE leads ADD COLUMN profile_id uuid REFERENCES blogger_profiles;
CREATE INDEX incoming ON leads(assignee,created_at DESC) WHERE handled_at IS NULL;
CREATE TABLE consents (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid REFERENCES users, lead_id uuid REFERENCES leads,
 profile_id uuid REFERENCES blogger_profiles, kind text NOT NULL, revision text NOT NULL, given boolean NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),CHECK (user_id IS NOT NULL OR lead_id IS NOT NULL));
CREATE TABLE audit_logs (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,actor uuid REFERENCES users,
 action text NOT NULL,subject uuid, at timestamptz NOT NULL DEFAULT now());
CREATE INDEX audit_target ON audit_logs(subject,at);
CREATE TABLE notifications (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id uuid NOT NULL REFERENCES users,
 event text NOT NULL,subject uuid NOT NULL,dedupe text, created_at timestamptz NOT NULL DEFAULT now(),read_at timestamptz,UNIQUE(user_id,dedupe));
CREATE INDEX unread_notifications ON notifications(user_id,id DESC) WHERE read_at IS NULL;
CREATE TABLE outbox (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),purpose text NOT NULL, payload_cipher text NOT NULL,
 created_at timestamptz DEFAULT now(), expires_at timestamptz NOT NULL, delivered_at timestamptz);
CREATE TABLE requests (actor text, key uuid, fingerprint text NOT NULL, resource jsonb, expires_at timestamptz NOT NULL,
 PRIMARY KEY(actor,key));
CREATE FUNCTION reject_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'immutable event'; END; $$;
CREATE TRIGGER immutable_audit BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_mutation();
CREATE TRIGGER immutable_consents BEFORE UPDATE OR DELETE ON consents FOR EACH ROW EXECUTE FUNCTION reject_mutation();
