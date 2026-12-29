/** Students, guardians, staff and enrolments. */
import { api, getSchoolId } from "./client";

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
  enrolment?: { section_id: string; roll_number?: number | null; rte?: boolean; joined_on?: string | null } | null;
}): Promise<Student> {
  return api.post<Student>("/people/students", { ...body, school_id: school() });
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
  errors: { line?: number; problems?: string[]; [key: string]: unknown }[];
  error_count: number;
}

/** Checks a CSV of students, then saves it when every row is fine (all rows or none). */
export function importStudents(yearId: string, csv: string, checkOnly: boolean): Promise<ImportResult> {
  return api.post<ImportResult>("/people/import", csv, {
    query: { year_id: yearId, check_only: checkOnly },
    headers: { "Content-Type": "text/csv" },
  });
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
