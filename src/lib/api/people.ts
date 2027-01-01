/** Students, guardians, staff and enrolments. */
import { ApiError, api, getSchoolId } from "./client";
import { rupees } from "./fees";
import { type Accepted, type OnProgress, downloadInBackground, runInBackground } from "./jobs";

export interface StudentRow {
  id: string;
  school_id: string;
  name: string;
  admission_number: string;
  status: string;
  gender: string;
  birth_date: string;
  section_id: string | null;
  roll_number: number | null;
  rte: boolean;
}

export interface Student {
  id: string;
  school_id: string;
  person_id: string;
  first_name: string;
  middle_name: string | null;
  last_name: string | null;
  birth_date: string;
  gender: string;
  admission_number: string;
  admission_date: string | null;
  status: string;
  blood_group: string | null;
  social_category: string | null;
  enrolment?: { id: string; section_id: string; class_id: string; year_id: string; roll_number: number | null; rte: boolean } | null;
  [key: string]: unknown;
}

export interface Guardian {
  id: string;
  first_name: string;
  last_name: string | null;
  phones: string[];
  email: string | null;
  occupation: string | null;
  address: Record<string, unknown>;
  account_id: string | null;
  relation: string;
  is_primary: boolean;
  gets_fee_messages: boolean;
  [key: string]: unknown;
}

export interface StaffRow {
  id: string;
  name?: string;
  first_name?: string;
  last_name?: string | null;
  employee_code?: string | null;
  designation?: string | null;
  status?: string;
  [key: string]: unknown;
}

export type Relation = "mother" | "father" | "guardian" | "grandparent" | "sibling" | "other";

function school(id?: string | null): string {
  const s = id || getSchoolId();
  if (!s) throw new Error("Choose a school first");
  return s;
}

export async function listStudents(q: { year_id?: string; class_id?: string; section_id?: string; status?: string; q?: string } = {}): Promise<StudentRow[]> {
  const out: StudentRow[] = [];
  let cursor: string | null | undefined;
  do {
    const page = await api.get<{ items: StudentRow[]; next_cursor: string | null }>("/people/students", {
      school_id: school(),
      ...q,
      limit: 200,
      ...(cursor ? { cursor } : {}),
    });
    out.push(...(page.items || []));
    cursor = page.next_cursor;
  } while (cursor && out.length < 5000);
  return out;
}

export function getStudent(id: string): Promise<Student> {
  return api.get<Student>(`/people/students/${id}`);
}

export function createStudent(body: {
  first_name: string;
  last_name?: string | null;
  birth_date: string;
  gender: "male" | "female" | "transgender";
  blood_group?: string | null;
  social_category?: "general" | "sc" | "st" | "obc" | null;
  admission_number?: string | null;
  admission_date?: string | null;
  mother_tongue?: string | null;
  minority?: string | null;
  bpl?: boolean | null;
  aay?: boolean | null;
  ews?: boolean | null;
  cwsn?: boolean | null;
  impairment_code?: number | null;
  disability_percent?: number | null;
  indian_national?: boolean | null;
  enrolment?: { section_id: string; roll_number?: number | null; rte?: boolean; joined_on?: string | null; previous_status?: string } | null;
  /** Guardian phones and ID numbers that find the same child on record; never stored. */
  existing_check?: ExistingCheck | null;
  /** A new record although it looks like a pupil on record; kept in the audit log. */
  create_anyway_reason?: string | null;
}): Promise<Student> {
  return api.post<Student>("/people/students", { ...body, school_id: school() });
}

export interface ExistingCheck {
  phones?: string[];
  aadhaar?: string | null;
  pen?: string | null;
  apaar_id?: string | null;
}

/** A pupil on record who looks like the child being admitted. */
export interface PupilMatch {
  student_id: string;
  name: string;
  admission_number: string;
  birth_date: string | null;
  status: "enrolled" | "left" | "passed_out" | string;
  left_on: string | null;
  last_class: string | null;
  /** name_birth_phone, aadhaar, pen or apaar */
  reasons: string[];
}

/** The matches when an admission was stopped because the child looks like one on record. */
export function possibleDuplicates(err: unknown): PupilMatch[] | null {
  if (err instanceof ApiError && err.code === "people.possible_duplicate") {
    const m = err.details["matches"];
    return Array.isArray(m) ? (m as PupilMatch[]) : [];
  }
  return null;
}

export const MATCH_REASON: Record<string, string> = {
  name_birth_phone: "Same name, date of birth and parent phone",
  aadhaar: "Same Aadhaar",
  pen: "Same PEN",
  apaar: "Same APAAR ID",
};

/** What fees set up again for a pupil who came back (amounts in paise). */
export interface FeesCarriedOver {
  concessions: { code: string; name: string; status: string; how: "kept" | "requested" }[];
  invoices: { id: string; number: string; label: string; due_on: string; amount: number; due: number; status: string }[];
  paid_before_leaving: string[];
  not_billed_while_away: number;
  credit_used: number;
  billed_up_to: string;
}

export interface Readmitted extends Student {
  carried_over: { fees?: FeesCarriedOver };
}

/** Admit a pupil who left again, on their own record, with a new place. The answer says
 * what was carried over for them, such as their fees. */
export function readmitStudent(
  studentId: string,
  enrolment: { section_id: string; roll_number?: number | null; rte?: boolean; joined_on?: string | null },
  reason?: string | null,
): Promise<Readmitted> {
  return api.post<Readmitted>(`/people/students/${studentId}/readmit`, { enrolment, reason: reason || null });
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The carried-over fees as short lines for the screen. Nothing when fees are off. */
export function carriedOverLines(c: Readmitted["carried_over"] | undefined): string[] {
  const f = c?.fees;
  if (!f) return [];
  const lines: string[] = [];
  const kept = f.concessions.filter((x) => x.how === "kept").map((x) => x.name);
  const asked = f.concessions.filter((x) => x.how === "requested");
  if (kept.length) lines.push(`Concessions kept: ${kept.join(", ")}`);
  const waiting = asked.filter((x) => x.status === "pending").map((x) => x.name);
  const given = asked.filter((x) => x.status !== "pending").map((x) => x.name);
  if (given.length) lines.push(`Concessions given again: ${given.join(", ")}`);
  if (waiting.length) lines.push(`Concessions waiting for approval: ${waiting.join(", ")}`);
  if (f.invoices.length) {
    const total = f.invoices.reduce((sum, i) => sum + i.amount, 0);
    lines.push(`${plural(f.invoices.length, "invoice", "invoices")} raised (${f.invoices.map((i) => i.label).join(", ")}), ${rupees(total)}`);
  } else {
    lines.push("No new invoices yet");
  }
  if (f.not_billed_while_away) lines.push(`${plural(f.not_billed_while_away, "instalment", "instalments")} from the time away not billed`);
  if (f.paid_before_leaving.length) lines.push(`${plural(f.paid_before_leaving.length, "invoice", "invoices")} paid before leaving kept as paid`);
  if (f.credit_used) lines.push(`${rupees(f.credit_used)} on account used`);
  return lines;
}

export function updateStudent(id: string, body: Partial<Omit<Student, "id" | "school_id" | "person_id">>): Promise<Student> {
  return api.patch<Student>(`/people/students/${id}`, body);
}

export async function studentGuardians(id: string): Promise<Guardian[]> {
  const r = await api.get<{ items: Guardian[] } | Guardian[]>(`/people/students/${id}/guardians`);
  return Array.isArray(r) ? r : r.items || [];
}

export function addGuardian(studentId: string, link: {
  relation: Relation;
  guardian?: { first_name: string; last_name?: string | null; phones?: string[]; email?: string | null; occupation?: string | null; address?: Record<string, unknown> | null };
  guardian_id?: string;
  is_primary?: boolean;
  gets_fee_messages?: boolean;
}): Promise<{ items: Guardian[] }> {
  return api.post(`/people/students/${studentId}/guardians`, link);
}

export function inviteGuardian(id: string): Promise<{ account_id: string }> {
  return api.post(`/people/guardians/${id}/invite`);
}

export async function listGuardians(q: { q?: string } = {}): Promise<Guardian[]> {
  const r = await api.get<{ items: Guardian[] } | Guardian[]>("/people/guardians", q);
  return Array.isArray(r) ? r : r.items || [];
}

export async function listStaff(q: { q?: string; status?: string } = {}): Promise<StaffRow[]> {
  const r = await api.get<{ items: StaffRow[] } | StaffRow[]>("/people/staff", { school_id: school(), ...q });
  return Array.isArray(r) ? r : r.items || [];
}

export function createStaff(body: Record<string, unknown>): Promise<StaffRow> {
  return api.post<StaffRow>("/people/staff", { school_id: school(), ...body });
}

/** "Rakesh Kumar Sharma" → first "Rakesh Kumar", last "Sharma". */
export function splitName(full: string): { first_name: string; last_name: string | null } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { first_name: parts[0] || "", last_name: null };
  return { first_name: parts.slice(0, -1).join(" "), last_name: parts[parts.length - 1] };
}

export interface ImportResult {
  saved: number;
  valid_rows: number;
  /** Rows that add new pupils, and rows whose admission number updates a pupil already here. */
  to_add?: number;
  to_update?: number;
  /** After a save: pupils added and updated, and guardians flagged as a possible same family. */
  added?: number;
  updated?: number;
  flags?: number;
  errors: { line?: number; problems?: string[]; [key: string]: unknown }[];
  error_count: number;
}

/** Checks an Excel (.xlsx) or CSV file of students, then saves it when every row is fine
 * (all rows or none). Runs in the background, since a whole school's file is large. */
export function importStudents(yearId: string, file: string | Blob, checkOnly: boolean, onProgress?: OnProgress): Promise<ImportResult> {
  const isText = typeof file === "string";
  return runInBackground(
    () => api.post<Accepted<ImportResult>>("/people/import", file, {
      query: { year_id: yearId, check_only: checkOnly, background: true },
      headers: { "Content-Type": isText ? "text/csv" : (file as Blob).type || "application/octet-stream" },
    }),
    onProgress,
  );
}

export type SheetFormat = "xlsx" | "csv";

function saveFile(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Downloads a file the server makes, keeping the name it gives. */
export async function downloadFrom(path: string, query: Record<string, string | number | boolean | undefined>, fallback: string): Promise<void> {
  const res = await api.get<Response>(path, query, { raw: true });
  const cd = res.headers.get("content-disposition") || "";
  const name = /filename="([^"]+)"/.exec(cd)?.[1] || fallback;
  saveFile(await res.blob(), name);
}

/** The import's columns with one sample row, as Excel or CSV. */
export function downloadImportTemplate(format: SheetFormat): Promise<void> {
  return downloadFrom("/people/import/template", { format }, `students-import-template.${format}`);
}

/** A year's students (or one section's) in the import's columns, made in the background. */
export async function exportStudents(yearId: string, format: SheetFormat, sectionId?: string, onProgress?: OnProgress): Promise<void> {
  await downloadInBackground(
    () => api.get<Accepted<{ rows: number }>>("/people/exports/students", { year_id: yearId, format, background: true, ...(sectionId ? { section_id: sectionId } : {}) }),
    `students.${format}`,
    onProgress,
  );
}

// Leaving and transfer certificates -----------------------------------------------------------

export type LeaveKind = "transfer" | "dropout" | "relocation" | "other";

export function leaveSchool(studentId: string, body: { on: string; reason: string; kind: LeaveKind }): Promise<Student> {
  return api.post(`/people/students/${studentId}/leave`, body);
}

export interface TransferCertificate {
  id: string;
  serial_number: string;
  copy: number;
  duplicate: boolean;
  issued_on: string;
  status: "issued" | "cancelled" | string;
  fields: Record<string, unknown>;
  reissue_of: string | null;
  cancel_reason: string | null;
}

export async function listTcs(studentId: string): Promise<TransferCertificate[]> {
  const r = await api.get<{ items: TransferCertificate[] }>(`/people/students/${studentId}/transfer-certificates`);
  return r.items || [];
}

export function issueTc(studentId: string, body: {
  dues_cleared?: boolean; dues_override_reason?: string | null; reason_for_leaving?: string | null; conduct?: string;
  qualified_for_promotion?: "yes" | "no" | "not_applicable"; games_and_activities?: string | null; remarks?: string | null;
}): Promise<TransferCertificate> {
  return api.post(`/people/students/${studentId}/transfer-certificate`, body);
}

export function duplicateTc(id: string): Promise<TransferCertificate> {
  return api.post(`/people/transfer-certificates/${id}/duplicate`);
}

export function cancelTc(id: string, reason: string, reissue: boolean): Promise<{ cancelled: TransferCertificate; reissued?: TransferCertificate }> {
  return api.post(`/people/transfer-certificates/${id}/cancel`, { reason, reissue });
}

export async function printTc(tc: TransferCertificate): Promise<void> {
  const res = await api.get<Response>(`/people/transfer-certificates/${tc.id}/pdf`, undefined, { raw: true });
  const url = URL.createObjectURL(await res.blob());
  const w = window.open(url, "_blank");
  if (!w) saveFile(await (await fetch(url)).blob(), `TC-${tc.serial_number.replace(/\//g, "-")}.pdf`);
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function setIdentity(studentId: string, body: { aadhaar?: string | null; name_as_aadhaar?: string | null; pen?: string | null; apaar_id?: string | null }): Promise<unknown> {
  return api.post(`/people/students/${studentId}/identity`, body);
}

export const IMPORT_SAMPLE =
  "first_name,last_name,birth_date,gender,class,section,admission_number,roll_number,social_category,father_name,father_phone,mother_name,mother_phone\n" +
  "Aarav,Sharma,10/05/2014,male,6,A,,1,General,Rakesh Sharma,9829041111,Sunita Sharma,9829042222\n";

export interface StaffMember {
  id: string;
  account_id: string;
  name: string | null;
  employee_code: string | null;
  designation: string;
  department: string | null;
  main_school_id: string;
  joined_on: string;
  employment_type: string;
  qualifications: unknown[];
  can_teach: unknown[];
  status: string;
  left_on: string | null;
}

/**
 * A new staff member: an account (which sends them a sign-in invite to the phone or
 * email given) and then their staff record in the current school.
 */
export async function addStaffMember(body: {
  first_name: string;
  last_name?: string | null;
  phone?: string | null;
  email?: string | null;
  role_id?: string | null;
  designation: string;
  department?: string | null;
  joined_on: string;
  employment_type?: "permanent" | "probation" | "contract" | "part_time" | "visiting";
  employee_code?: string | null;
}): Promise<StaffMember> {
  const schoolId = school();
  const invited = await api.post<{ account: { id: string } }>("/identity/accounts", {
    first_name: body.first_name,
    last_name: body.last_name || null,
    kind: "staff",
    phone: body.phone || null,
    email: body.email || null,
    role_id: body.role_id || null,
    scope_type: "schools",
    school_ids: [schoolId],
  });
  return api.post<StaffMember>("/people/staff", {
    account_id: invited.account.id,
    main_school_id: schoolId,
    designation: body.designation,
    department: body.department || null,
    joined_on: body.joined_on,
    employment_type: body.employment_type || "permanent",
    employee_code: body.employee_code || null,
  });
}

export function updateStaff(id: string, body: { designation?: string; department?: string | null; employment_type?: string }): Promise<StaffMember> {
  return api.patch<StaffMember>(`/people/staff/${id}`, body);
}

export function findGuardiansByPhone(phone: string): Promise<Guardian[]> {
  return api.get<{ items: Guardian[] } | Guardian[]>("/people/guardians", { phone }).then((r) => (Array.isArray(r) ? r : r.items || []));
}

// Possible same family -------------------------------------------------------------------

export interface FlagGuardian {
  id: string;
  name: string | null;
  phones: string[];
  children: number;
  signs_in?: boolean;
}

/** An import or admission found a guardian with the same phone but another name or
 * relation, made a new guardian instead of linking the child, and asks staff to check. */
export interface GuardianFlag {
  id: string;
  status: "open" | "separate" | "merged" | string;
  reason: "other_name" | "other_relation" | string;
  source: "import" | "admission" | string;
  created_at: string;
  resolved_at: string | null;
  student: { id: string; name: string | null; admission_number: string | null };
  guardian: FlagGuardian;
  other: FlagGuardian;
}

export async function listGuardianFlags(schoolId?: string | null, status: string = "open"): Promise<GuardianFlag[]> {
  const s = schoolId || getSchoolId();
  if (!s) return [];
  const r = await api.get<{ items: GuardianFlag[] }>("/people/guardian-flags", { school_id: s, status });
  return r.items || [];
}

/** separate: two different people, keep both. merge: the new guardian is the one on record. */
export function resolveGuardianFlag(id: string, action: "separate" | "merge"): Promise<GuardianFlag> {
  return api.post<GuardianFlag>(`/people/guardian-flags/${id}/resolve`, { action });
}

// End-of-year promotion --------------------------------------------------------------------

export interface PromotionPupil {
  enrolment_id: string;
  student_id: string;
  name: string;
  admission_number: string;
  class: string;
  why?: string;
}

export interface PromotionClass {
  from_class_id: string;
  from: string;
  from_grade: string;
  to_class_id: string | null;
  to: string | null;
  leaves: boolean;
  pupils: number;
  promoted: number;
  detained: number;
  passed_out: number;
  unplaced: number;
}

export interface PromotionResult {
  dry_run: boolean;
  to_year_id: string | null;
  /** Before the year's last month a real run needs a reason. */
  early: boolean;
  runs_from: string;
  counts: {
    promoted: number;
    detained: number;
    held_back: number;
    passed_out: number;
    already_done: number;
    finished: number;
    unplaced: number;
  };
  classes: PromotionClass[];
  /** Pupils whose published result is a fail, kept in their class unless promoted anyway. */
  held_back: PromotionPupil[];
  /** Pupils with no class to move into; they stay in their class for staff to place. */
  unplaced: PromotionPupil[];
}

export function promoteYear(
  yearId: string,
  body: {
    to_year_id?: string | null;
    dry_run: boolean;
    detain?: string[];
    promote_anyway?: string[];
    leaving_class_ids?: string[];
    early_reason?: string | null;
  },
): Promise<PromotionResult> {
  return api.post<PromotionResult>(`/people/years/${yearId}/promote`, body);
}
