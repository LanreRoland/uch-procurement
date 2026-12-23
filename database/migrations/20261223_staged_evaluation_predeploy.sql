BEGIN;

ALTER TABLE bids
  ADD COLUMN IF NOT EXISTS technical_receipt_no text,
  ADD COLUMN IF NOT EXISTS technical_submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS technical_reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS technical_decision_reason text,
  ADD COLUMN IF NOT EXISTS financial_submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS financial_reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS financial_decision_reason text,
  ADD COLUMN IF NOT EXISTS awarded_at timestamptz;

ALTER TABLE bids DROP CONSTRAINT IF EXISTS bids_status_check;
ALTER TABLE bids ADD CONSTRAINT bids_status_check CHECK (status IN (
  'document_draft', 'documents_submitted', 'documents_approved', 'documents_declined', 'documents_barred',
  'technical_draft', 'technical_submitted', 'technical_approved', 'technical_declined',
  'financial_draft', 'financial_submitted', 'financial_declined', 'awarded',
  'bid_draft', 'bid_submitted', 'bid_accepted', 'bid_declined'
));

UPDATE bids
SET technical_submitted_at = CASE
      WHEN status IN ('bid_submitted', 'bid_accepted', 'bid_declined') THEN COALESCE(technical_submitted_at, submitted_at, updated_at)
      ELSE technical_submitted_at
    END,
    technical_reviewed_at = CASE
      WHEN status IN ('bid_submitted', 'bid_accepted', 'bid_declined') THEN COALESCE(technical_reviewed_at, submitted_at, updated_at)
      ELSE technical_reviewed_at
    END,
    financial_submitted_at = CASE
      WHEN status IN ('bid_submitted', 'bid_accepted', 'bid_declined') THEN COALESCE(financial_submitted_at, submitted_at, updated_at)
      ELSE financial_submitted_at
    END,
    financial_reviewed_at = CASE
      WHEN status IN ('bid_accepted', 'bid_declined') THEN COALESCE(financial_reviewed_at, reviewed_at, updated_at)
      ELSE financial_reviewed_at
    END,
    financial_decision_reason = CASE
      WHEN status = 'bid_declined' THEN COALESCE(financial_decision_reason, decision_reason)
      ELSE financial_decision_reason
    END,
    awarded_at = CASE
      WHEN status = 'bid_accepted' THEN COALESCE(awarded_at, reviewed_at, updated_at)
      ELSE awarded_at
    END,
    status = CASE
      WHEN status = 'bid_accepted' THEN 'awarded'
      WHEN status = 'bid_declined' THEN 'financial_declined'
      WHEN status = 'bid_submitted' THEN 'financial_submitted'
      WHEN status = 'bid_draft' AND EXISTS (
        SELECT 1 FROM bid_proposal_documents p WHERE p.bid_id = bids.id AND p.proposal_type = 'financial'
      ) THEN 'financial_draft'
      WHEN status = 'bid_draft' AND EXISTS (
        SELECT 1 FROM bid_proposal_documents p WHERE p.bid_id = bids.id AND p.proposal_type = 'technical'
      ) THEN 'technical_draft'
      WHEN status = 'bid_draft' THEN 'documents_approved'
      ELSE status
    END;

CREATE UNIQUE INDEX IF NOT EXISTS bids_technical_receipt_no_key
  ON bids (technical_receipt_no) WHERE technical_receipt_no IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS one_awarded_bid_per_tender
  ON bids (tender_id) WHERE status = 'awarded';

COMMIT;
