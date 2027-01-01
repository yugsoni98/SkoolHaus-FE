/** Compliance: the APAAR checklist and IDs, consents, the UDISE+ file and families' data
 * requests. */
import { api, getSchoolId } from "./client";
import { downloadFrom, type SheetFormat } from "./people";

const ME: { school: false } = { school: false };

function school(): string {
  const s = getSchoolId();
  if (!s) throw new Error("Choose a school first");
  return s;
}

export type Purpose = "apaar" | "photo_public" | "third_party_sharing" | "marketing" | "whatsapp";
export const PURPOSE_NAMES: Record<Purpose, string> = {
  apaar: "APAAR ID",
  photo_public: "Photos in public",
  third_party_sharing: "Sharing with partners",
  marketing: "Promotional messages",
  whatsapp: "WhatsApp alerts",
};

/** How an answer was given; a paper form shows its scan or where it is kept, and "missing"
 * for an older paper answer recorded with neither. */
export interface ConsentProof { method: "paper" | "app" | "in_person"; proof: "scan" | "note" | "missing" | null; proof_document_id: string | null; paper_kept_at: string | null }

export interface ConsentRow {
  student_id: string;
  name: string;
  admission_number: string;
  section_id: string;
  consents: Record<Purpose, boolean | null>;
  proof?: Record<Purpose, ConsentProof | null>;
}

export async function consentOverview(yearId: string): Promise<{ purposes: Purpose[]; items: ConsentRow[] }> {
  return api.get("/people/consents", { year_id: yearId });
}

/** A scan or photo of the signed paper form, kept as the student's consent_form document. */
export function uploadConsentProof(studentId: string, file: Blob, name?: string): Promise<{ id: string; kind: string }> {
  return api.post(`/people/students/${studentId}/consents/proof`, file, {
    query: name ? { name } : {},
    headers: { "Content-Type": file.type || "application/octet-stream" },
  });
}

/** A paper form needs proofDocumentId or paperKeptAt. */
export function recordPaperConsent(studentId: string, body: {
  purpose: Purpose; given: boolean; proof_document_id?: string | null; paper_kept_at?: string | null; note?: string | null;
}): Promise<unknown> {
  return api.post(`/people/students/${studentId}/consents`, { ...body, method: "paper" });
}

export function consentProofLink(documentId: string): Promise<{ url: string; expires_in: number }> {
  return api.get(`/people/consents/proof/${documentId}/link`);
}

export function downloadConsents(yearId: string, format: SheetFormat): Promise<void> {
  return downloadFrom("/people/consents", { year_id: yearId, format }, `consents.${format}`);
}

export function downloadApaar(yearId: string, format: SheetFormat): Promise<void> {
  return downloadFrom("/people/exports/apaar", { year_id: yearId, format }, `apaar.${format}`);
}

export interface ApaarImport { rows: number; problems: { row: number; problem: string }[]; saved: boolean }

export function importApaar(file: Blob, checkOnly: boolean): Promise<ApaarImport> {
  return api.post("/people/imports/apaar", file, {
    query: { school_id: school(), check_only: checkOnly },
    headers: { "Content-Type": file.type || "application/octet-stream" },
  });
}

export function udiseFile(yearId: string, includeAadhaar: boolean): Promise<{ rows: number; url: string; expires_in: number }> {
  return api.post("/people/exports/udise", undefined, { query: { year_id: yearId, include_aadhaar: includeAadhaar } });
}

export type RequestKind = "copy" | "correction" | "erasure";
export const KIND_NAMES: Record<RequestKind, string> = { copy: "A copy of the data", correction: "A correction", erasure: "Deletion" };

export interface DataRequest {
  id: string;
  student_id: string;
  student: string | null;
  kind: RequestKind;
  detail: string | null;
  status: "open" | "done" | "refused";
  due_on: string;
  overdue: boolean;
  response: string | null;
  decided_at: string | null;
  has_copy: boolean;
  created_at: string | null;
  plan?: ErasurePlan | null;
  planned_by?: string | null;
  planned_at?: string | null;
}

export interface PlanLine { rule: string; what: string; why: string; count: number; minimal?: boolean }

/** What a deletion request erases, what the school keeps and why, and what stops it now. */
export interface ErasurePlan {
  student: { id: string; name: string; admission_number: string };
  erase: PlanLine[];
  keep: PlanLine[];
  guardians: { id: string; name: string; relation: string; action: "erase" | "keep"; why: string }[];
  accounts: number;
  blockers: { code: string; message: string; amount?: number }[];
  fingerprint: string;
  made_at: string;
  done?: Record<string, number>;
}

export function planErasure(id: string): Promise<DataRequest> {
  return api.post(`/people/data-requests/${id}/erasure-plan`);
}

/** The second person's approval; the erasure runs at once. */
export function approveErasure(id: string, fingerprint: string, response: string): Promise<DataRequest> {
  return api.post(`/people/data-requests/${id}/erasure-approve`, { fingerprint, response });
}

export interface LegalHold { student_id: string; name: string; admission_number: string; reason: string | null; placed_by: string | null; placed_at: string | null }

export async function listLegalHolds(): Promise<LegalHold[]> {
  return (await api.get<{ items: LegalHold[] }>("/people/legal-holds", { school_id: school() })).items || [];
}

export function placeLegalHold(studentId: string, reason: string): Promise<LegalHold> {
  return api.put(`/people/students/${studentId}/legal-hold`, { reason });
}

export function liftLegalHold(studentId: string): Promise<LegalHold> {
  return api.del(`/people/students/${studentId}/legal-hold`);
}

export async function listDataRequests(status?: "open" | "done" | "refused"): Promise<DataRequest[]> {
  return (await api.get<{ items: DataRequest[] }>("/people/data-requests", { school_id: school(), ...(status ? { status } : {}) })).items || [];
}

export function makeDataCopy(id: string): Promise<DataRequest> {
  return api.post(`/people/data-requests/${id}/copy`);
}

export function answerDataRequest(id: string, status: "done" | "refused", response: string): Promise<DataRequest> {
  return api.post(`/people/data-requests/${id}/answer`, { status, response });
}

// A family's own side -------------------------------------------------------------------------

export interface MyPrivacyChild {
  student_id: string;
  name: string;
  can_consent: boolean;
  consents: { current: Record<Purpose, boolean | null>; history: { purpose: Purpose; given: boolean; method: string; at: string | null }[] };
  requests: DataRequest[];
}

export function myPrivacy(): Promise<{ children: MyPrivacyChild[]; purposes: Purpose[] }> {
  return api.get("/me/privacy", undefined, ME);
}

export function giveConsent(studentId: string, purpose: Purpose, given: boolean): Promise<unknown> {
  return api.post("/me/consents", { student_id: studentId, purpose, given }, ME);
}

export function askDataRequest(studentId: string, kind: RequestKind, detail: string | null): Promise<DataRequest> {
  return api.post("/me/data-requests", { student_id: studentId, kind, detail }, ME);
}

export function myDataCopy(id: string): Promise<{ url: string }> {
  return api.get(`/me/data-requests/${id}/copy`, undefined, ME);
}
