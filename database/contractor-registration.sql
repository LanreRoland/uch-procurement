-- UCH contractor registration and verification module.
-- Run in the Supabase SQL editor after database.sql.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Contractors must never inherit procurement-officer access merely because
-- they are authenticated. Staff notice writes continue through the protected
-- server-side PostgreSQL connection.
DROP POLICY IF EXISTS "Authenticated can manage notices" ON public.notices;
DROP POLICY IF EXISTS "Public can read published notices" ON public.notices;

ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read published notices"
  ON public.notices
  FOR SELECT
  TO anon, authenticated
  USING (published = true);

CREATE TABLE IF NOT EXISTS public.contractor_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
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
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT contractor_company_name_length CHECK (char_length(company_name) BETWEEN 2 AND 200),
  CONSTRAINT contractor_cac_number_format CHECK (cac_number ~ '^[A-Za-z0-9/-]{3,50}$'),
  CONSTRAINT contractor_contact_name_length CHECK (char_length(contact_name) BETWEEN 2 AND 150),
  CONSTRAINT contractor_contact_email_length CHECK (char_length(contact_email) BETWEEN 5 AND 254),
  CONSTRAINT contractor_contact_phone_length CHECK (char_length(contact_phone) BETWEEN 7 AND 24),
  CONSTRAINT contractor_address_length CHECK (char_length(registered_address) BETWEEN 10 AND 500)
);

CREATE UNIQUE INDEX IF NOT EXISTS contractor_profiles_cac_number_unique
  ON public.contractor_profiles (lower(cac_number));

CREATE INDEX IF NOT EXISTS contractor_profiles_status_created_idx
  ON public.contractor_profiles (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.contractor_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.contractor_profiles(user_id) ON DELETE CASCADE,
  document_type TEXT NOT NULL CHECK (document_type IN ('cac_certificate')),
  storage_path TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png')),
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  sha256 TEXT NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, document_type)
);

CREATE TABLE IF NOT EXISTS public.contractor_audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.contractor_profiles(user_id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (
    event_type IN ('registration_submitted', 'registration_approved', 'correction_requested', 'registration_declined')
  ),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('contractor', 'administrator')),
  actor_identifier TEXT,
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS contractor_audit_user_created_idx
  ON public.contractor_audit_events (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.set_contractor_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contractor_profiles_set_updated_at ON public.contractor_profiles;
CREATE TRIGGER contractor_profiles_set_updated_at
BEFORE UPDATE ON public.contractor_profiles
FOR EACH ROW EXECUTE FUNCTION public.set_contractor_updated_at();

-- Even a caller using the REST API directly cannot rewrite review metadata or
-- move itself between workflow states. The SECURITY DEFINER submission
-- function and the server-side staff connection are the only trusted writers.
CREATE OR REPLACE FUNCTION public.protect_contractor_review_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.status := OLD.status;
    NEW.review_reason := OLD.review_reason;
    NEW.submitted_at := OLD.submitted_at;
    NEW.reviewed_at := OLD.reviewed_at;
    NEW.reviewed_by := OLD.reviewed_by;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contractor_profiles_protect_review_fields ON public.contractor_profiles;
CREATE TRIGGER contractor_profiles_protect_review_fields
BEFORE UPDATE ON public.contractor_profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_contractor_review_fields();

ALTER TABLE public.contractor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contractor_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contractor_audit_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Contractors can read own profile" ON public.contractor_profiles;
CREATE POLICY "Contractors can read own profile"
  ON public.contractor_profiles FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Contractors can create own draft profile" ON public.contractor_profiles;
CREATE POLICY "Contractors can create own draft profile"
  ON public.contractor_profiles FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'draft'
    AND review_reason IS NULL
    AND submitted_at IS NULL
    AND reviewed_at IS NULL
    AND reviewed_by IS NULL
  );

DROP POLICY IF EXISTS "Contractors can update own editable profile" ON public.contractor_profiles;
CREATE POLICY "Contractors can update own editable profile"
  ON public.contractor_profiles FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND status IN ('draft', 'correction_required'))
  WITH CHECK (user_id = auth.uid() AND status IN ('draft', 'correction_required'));

DROP POLICY IF EXISTS "Contractors can read own documents" ON public.contractor_documents;
CREATE POLICY "Contractors can read own documents"
  ON public.contractor_documents FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Contractors can add documents to editable profile" ON public.contractor_documents;
CREATE POLICY "Contractors can add documents to editable profile"
  ON public.contractor_documents FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.contractor_profiles p
      WHERE p.user_id = auth.uid() AND p.status IN ('draft', 'correction_required')
    )
  );

DROP POLICY IF EXISTS "Contractors can update documents on editable profile" ON public.contractor_documents;
CREATE POLICY "Contractors can update documents on editable profile"
  ON public.contractor_documents FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.contractor_profiles p
      WHERE p.user_id = auth.uid() AND p.status IN ('draft', 'correction_required')
    )
  )
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Contractors can delete documents from editable profile" ON public.contractor_documents;
CREATE POLICY "Contractors can delete documents from editable profile"
  ON public.contractor_documents FOR DELETE TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.contractor_profiles p
      WHERE p.user_id = auth.uid() AND p.status IN ('draft', 'correction_required')
    )
  );

DROP POLICY IF EXISTS "Contractors can read own audit history" ON public.contractor_audit_events;
CREATE POLICY "Contractors can read own audit history"
  ON public.contractor_audit_events FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- The only contractor-accessible transition into review. SECURITY DEFINER is
-- narrow, validates ownership and completeness, and exposes no review powers.
CREATE OR REPLACE FUNCTION public.submit_contractor_registration()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  current_user_id UUID := auth.uid();
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contractor_profiles p
    WHERE p.user_id = current_user_id
      AND p.status IN ('draft', 'correction_required')
      AND char_length(trim(p.company_name)) >= 2
      AND char_length(trim(p.registered_address)) >= 10
  ) THEN
    RAISE EXCEPTION 'Registration is not editable or is incomplete';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contractor_documents d
    WHERE d.user_id = current_user_id AND d.document_type = 'cac_certificate'
  ) THEN
    RAISE EXCEPTION 'CAC document is required';
  END IF;

  UPDATE public.contractor_profiles
  SET status = 'pending_review',
      submitted_at = now(),
      review_reason = NULL,
      reviewed_at = NULL,
      reviewed_by = NULL
  WHERE user_id = current_user_id;

  INSERT INTO public.contractor_audit_events (user_id, event_type, actor_type, actor_identifier)
  VALUES (current_user_id, 'registration_submitted', 'contractor', current_user_id::text);
END;
$$;

REVOKE ALL ON FUNCTION public.submit_contractor_registration() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_contractor_registration() TO authenticated;

-- Transactional staff-only decision transition. The service role is used only
-- in server code after the independent admin session has been validated.
CREATE OR REPLACE FUNCTION public.review_contractor_registration(
  target_user_id UUID,
  review_decision TEXT,
  review_reason_text TEXT,
  reviewer_identifier TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  event_name TEXT;
BEGIN
  IF review_decision NOT IN ('approved', 'correction_required', 'declined') THEN
    RAISE EXCEPTION 'Invalid review decision';
  END IF;
  IF reviewer_identifier IS NULL OR char_length(trim(reviewer_identifier)) < 1 THEN
    RAISE EXCEPTION 'Reviewer identity is required';
  END IF;
  IF review_decision <> 'approved' AND
     (review_reason_text IS NULL OR char_length(trim(review_reason_text)) NOT BETWEEN 10 AND 1000) THEN
    RAISE EXCEPTION 'A reason between 10 and 1000 characters is required';
  END IF;

  UPDATE public.contractor_profiles
  SET status = review_decision,
      review_reason = nullif(trim(review_reason_text), ''),
      reviewed_at = now(),
      reviewed_by = reviewer_identifier
  WHERE user_id = target_user_id AND status = 'pending_review';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Registration is no longer awaiting review';
  END IF;

  event_name := CASE review_decision
    WHEN 'approved' THEN 'registration_approved'
    WHEN 'declined' THEN 'registration_declined'
    ELSE 'correction_requested'
  END;

  INSERT INTO public.contractor_audit_events
    (user_id, event_type, actor_type, actor_identifier, detail)
  VALUES
    (target_user_id, event_name, 'administrator', reviewer_identifier, nullif(trim(review_reason_text), ''));
END;
$$;

REVOKE ALL ON FUNCTION public.review_contractor_registration(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_contractor_registration(UUID, TEXT, TEXT, TEXT) TO service_role;

-- Private document bucket. Objects are scoped to the authenticated user's
-- UUID folder and cannot be listed or read by the public.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'contractor-documents',
  'contractor-documents',
  false,
  5242880,
  ARRAY['application/pdf', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Contractors can upload own registration documents" ON storage.objects;
CREATE POLICY "Contractors can upload own registration documents"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'contractor-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM public.contractor_profiles p
      WHERE p.user_id = auth.uid() AND p.status IN ('draft', 'correction_required')
    )
  );

DROP POLICY IF EXISTS "Contractors can read own registration documents" ON storage.objects;
CREATE POLICY "Contractors can read own registration documents"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'contractor-documents' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Contractors can replace own registration documents" ON storage.objects;
CREATE POLICY "Contractors can replace own registration documents"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'contractor-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM public.contractor_profiles p
      WHERE p.user_id = auth.uid() AND p.status IN ('draft', 'correction_required')
    )
  )
  WITH CHECK (bucket_id = 'contractor-documents' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Contractors can delete own registration documents" ON storage.objects;
CREATE POLICY "Contractors can delete own registration documents"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'contractor-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM public.contractor_profiles p
      WHERE p.user_id = auth.uid() AND p.status IN ('draft', 'correction_required')
    )
  );
