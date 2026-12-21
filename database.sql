CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS notices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('tender', 'notice', 'award', 'advert')),
  summary TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  ref_no TEXT,
  deadline TIMESTAMPTZ,
  published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notices_published_created
  ON notices (published, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notices_type_created
  ON notices (type, created_at DESC);

CREATE OR REPLACE FUNCTION set_notices_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS notices_set_updated_at ON notices;

CREATE TRIGGER notices_set_updated_at
BEFORE UPDATE ON notices
FOR EACH ROW
EXECUTE FUNCTION set_notices_updated_at();

CREATE TABLE IF NOT EXISTS contractor_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS contractor_accounts_email_unique
  ON contractor_accounts (lower(email));

ALTER TABLE contractor_accounts
  ADD COLUMN IF NOT EXISTS session_version INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS auth_rate_limits (
  action TEXT NOT NULL,
  key_hash TEXT NOT NULL,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  blocked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (action, key_hash)
);

CREATE INDEX IF NOT EXISTS auth_rate_limits_cleanup
  ON auth_rate_limits (updated_at);

CREATE TABLE IF NOT EXISTS contractor_password_resets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES contractor_accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contractor_password_resets_user
  ON contractor_password_resets (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS contractor_profiles (
  user_id UUID PRIMARY KEY REFERENCES contractor_accounts(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  cac_number TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  registered_address TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'pending_review', 'approved', 'correction_required', 'declined')),
  review_reason TEXT,
  submitted_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP INDEX IF EXISTS contractor_profiles_cac_unique;
CREATE UNIQUE INDEX contractor_profiles_cac_unique
  ON contractor_profiles ((regexp_replace(upper(cac_number), '[^A-Z0-9]', '', 'g')));

CREATE INDEX IF NOT EXISTS contractor_profiles_status_updated
  ON contractor_profiles (status, updated_at DESC);

CREATE TABLE IF NOT EXISTS contractor_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES contractor_accounts(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL CHECK (document_type = 'cac_certificate'),
  storage_path TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  sha256 TEXT NOT NULL,
  content BYTEA NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, document_type)
);

CREATE TABLE IF NOT EXISTS contractor_audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES contractor_accounts(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('contractor', 'administrator')),
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS contractor_audit_events_user_created
  ON contractor_audit_events (user_id, created_at DESC);

DROP TRIGGER IF EXISTS contractor_profiles_set_updated_at ON contractor_profiles;

CREATE TRIGGER contractor_profiles_set_updated_at
BEFORE UPDATE ON contractor_profiles
FOR EACH ROW
EXECUTE FUNCTION set_notices_updated_at();

CREATE TABLE IF NOT EXISTS tenders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_no TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT 'Procurement Department',
  summary TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'open', 'closed', 'awarded', 'cancelled')),
  opens_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deadline TIMESTAMPTZ NOT NULL,
  contact_email TEXT,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_tenders_public
  ON tenders (status, deadline, opens_at);

CREATE TABLE IF NOT EXISTS tender_requirements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tender_id UUID NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  required BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tender_requirements_order
  ON tender_requirements (tender_id, sort_order, created_at);

CREATE TABLE IF NOT EXISTS tender_addenda (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tender_id UUID NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  published_by TEXT NOT NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tender_addenda_published
  ON tender_addenda (tender_id, published_at DESC);

CREATE TABLE IF NOT EXISTS bids (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tender_id UUID NOT NULL REFERENCES tenders(id) ON DELETE RESTRICT,
  contractor_id UUID NOT NULL REFERENCES contractor_accounts(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'document_draft'
    CHECK (status IN ('document_draft', 'documents_submitted', 'documents_approved', 'documents_declined', 'documents_barred', 'bid_draft', 'bid_submitted', 'bid_accepted', 'bid_declined')),
  receipt_no TEXT UNIQUE,
  submitted_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  decision_reason TEXT,
  document_receipt_no TEXT,
  documents_submitted_at TIMESTAMPTZ,
  documents_reviewed_at TIMESTAMPTZ,
  documents_decision_reason TEXT,
  document_decline_count INTEGER NOT NULL DEFAULT 0 CHECK (document_decline_count BETWEEN 0 AND 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tender_id, contractor_id)
);

CREATE INDEX IF NOT EXISTS idx_bids_queue
  ON bids (status, submitted_at DESC);

ALTER TABLE bids
  ADD COLUMN IF NOT EXISTS decision_reason TEXT,
  ADD COLUMN IF NOT EXISTS document_receipt_no TEXT,
  ADD COLUMN IF NOT EXISTS documents_submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS documents_reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS documents_decision_reason TEXT,
  ADD COLUMN IF NOT EXISTS document_decline_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE bids DROP CONSTRAINT IF EXISTS bids_status_check;

UPDATE bids SET
  document_receipt_no = COALESCE(document_receipt_no, receipt_no),
  documents_submitted_at = COALESCE(documents_submitted_at, submitted_at),
  documents_reviewed_at = COALESCE(documents_reviewed_at, reviewed_at),
  documents_decision_reason = COALESCE(documents_decision_reason, decision_reason),
  status = CASE status
    WHEN 'draft' THEN 'document_draft'
    WHEN 'submitted' THEN 'documents_submitted'
    WHEN 'under_review' THEN 'documents_submitted'
    WHEN 'clarification_required' THEN 'documents_declined'
    WHEN 'accepted' THEN 'documents_approved'
    WHEN 'declined' THEN 'documents_declined'
    ELSE status
  END
WHERE status IN ('draft', 'submitted', 'under_review', 'clarification_required', 'accepted', 'declined');

ALTER TABLE bids ALTER COLUMN status SET DEFAULT 'document_draft';
ALTER TABLE bids ADD CONSTRAINT bids_status_check CHECK (status IN ('document_draft', 'documents_submitted', 'documents_approved', 'documents_declined', 'documents_barred', 'bid_draft', 'bid_submitted', 'bid_accepted', 'bid_declined'));

ALTER TABLE bids DROP CONSTRAINT IF EXISTS bids_document_decline_count_check;
ALTER TABLE bids ADD CONSTRAINT bids_document_decline_count_check CHECK (document_decline_count BETWEEN 0 AND 2);

CREATE UNIQUE INDEX IF NOT EXISTS bids_document_receipt_unique
  ON bids (document_receipt_no) WHERE document_receipt_no IS NOT NULL;

CREATE TABLE IF NOT EXISTS bid_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bid_id UUID NOT NULL REFERENCES bids(id) ON DELETE CASCADE,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('contractor', 'administrator')),
  sender_id TEXT NOT NULL,
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  read_by_contractor_at TIMESTAMPTZ,
  read_by_admin_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bid_messages_thread
  ON bid_messages (bid_id, created_at, id);

CREATE INDEX IF NOT EXISTS idx_bid_messages_admin_unread
  ON bid_messages (created_at DESC)
  WHERE sender_type = 'contractor' AND read_by_admin_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_bid_messages_contractor_unread
  ON bid_messages (bid_id, created_at DESC)
  WHERE sender_type = 'administrator' AND read_by_contractor_at IS NULL;

CREATE TABLE IF NOT EXISTS bid_proposal_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bid_id UUID NOT NULL REFERENCES bids(id) ON DELETE CASCADE,
  proposal_type TEXT NOT NULL CHECK (proposal_type IN ('technical', 'financial')),
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type = 'application/pdf'),
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  sha256 TEXT NOT NULL,
  content BYTEA NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (bid_id, proposal_type)
);

CREATE INDEX IF NOT EXISTS idx_bid_proposal_documents_bid
  ON bid_proposal_documents (bid_id, proposal_type);

CREATE TABLE IF NOT EXISTS bid_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bid_id UUID NOT NULL REFERENCES bids(id) ON DELETE CASCADE,
  requirement_id UUID NOT NULL REFERENCES tender_requirements(id) ON DELETE RESTRICT,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  sha256 TEXT NOT NULL,
  content BYTEA NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending', 'approved', 'declined', 'clarification_required')),
  review_reason TEXT,
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (bid_id, requirement_id)
);

CREATE TABLE IF NOT EXISTS procurement_audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('contractor', 'administrator', 'system')),
  actor_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_procurement_audit_entity
  ON procurement_audit_events (entity_type, entity_id, created_at DESC);

-- Preserve the number of document-review declines when upgrading an existing
-- deployment. A first decline permits one final resubmission; a second is final.
UPDATE bids b
SET document_decline_count = LEAST(2, history.decline_count)
FROM (
  SELECT entity_id, count(*)::int AS decline_count
  FROM procurement_audit_events
  WHERE entity_type = 'bid' AND event_type = 'supporting_documents_declined'
  GROUP BY entity_id
) history
WHERE b.id = history.entity_id
  AND b.document_decline_count < LEAST(2, history.decline_count);

UPDATE bids
SET document_decline_count = 1
WHERE status = 'documents_declined' AND document_decline_count = 0;

DROP TRIGGER IF EXISTS tenders_set_updated_at ON tenders;
CREATE TRIGGER tenders_set_updated_at BEFORE UPDATE ON tenders
FOR EACH ROW EXECUTE FUNCTION set_notices_updated_at();

DROP TRIGGER IF EXISTS bids_set_updated_at ON bids;
CREATE TRIGGER bids_set_updated_at BEFORE UPDATE ON bids
FOR EACH ROW EXECUTE FUNCTION set_notices_updated_at();
