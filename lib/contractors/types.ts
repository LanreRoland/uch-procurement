export const contractorStatuses = [
  "draft",
  "pending_review",
  "approved",
  "correction_required",
  "declined",
] as const;

export type ContractorStatus = (typeof contractorStatuses)[number];

export interface ContractorProfile {
  user_id: string;
  company_name: string;
  cac_number: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  registered_address: string;
  status: ContractorStatus;
  review_reason: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ContractorDocument {
  id: string;
  user_id: string;
  document_type: "cac_certificate";
  storage_path: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  uploaded_at: string;
}

export interface ContractorAuditEvent {
  id: string;
  event_type: string;
  actor_type: "contractor" | "administrator";
  detail: string | null;
  created_at: string;
}

export interface ContractorActionState {
  error?: string;
  success?: string;
}
