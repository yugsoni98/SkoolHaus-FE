/** Admission cycles, enquiries and applications. */
import { api, getSchoolId } from "./client";

export interface Cycle {
  id: string;
  school_id: string;
  year_id: string;
  name: string;
  opens_on: string;
  closes_on: string;
  status: "draft" | "open" | "closed";
  required_documents: string[];
}

export interface Enquiry {
  id: string;
  cycle_id: string;
  child_name: string;
  birth_date: string | null;
  grade_level: string;
  guardian_name: string;
  phone: string;
  email: string | null;
  source: string;
  status: "new" | "contacted" | "visit" | "dropped" | "converted" | string;
  follow_up_on: string | null;
  note: string | null;
  application_id: string | null;
}

export interface ApplicantGuardian {
  relation: "mother" | "father" | "guardian" | "grandparent" | "sibling" | "other";
  first_name: string;
  last_name?: string | null;
  phone?: string | null;
  email?: string | null;
  occupation?: string | null;
}

export interface Application {
  id: string;
  cycle_id: string;
  application_number: string;
  grade_level: string;
  pool: "general" | "rte";
  child: { first_name: string; last_name?: string | null; birth_date: string; gender: string; [key: string]: unknown };
  guardians: ApplicantGuardian[];
  status: string;
  defect_note: string | null;
  reject_reason: string | null;
  age: { years: number | null; months: number | null; ok: boolean | null };
  student_id: string | null;
  [key: string]: unknown;
}

/** Where an application can go next, as the backend allows. */
export const NEXT_STATUS: Record<string, string[]> = {
  submitted: ["needs_fixing", "verified", "rejected", "withdrawn"],
  needs_fixing: ["submitted", "rejected", "withdrawn"],
  verified: ["offered", "waitlisted", "rejected", "withdrawn"],
  waitlisted: ["offered", "rejected", "withdrawn"],
  offered: ["accepted", "withdrawn", "rejected"],
  accepted: ["withdrawn"],
};

function list<T>(r: { items: T[] } | T[]): T[] {
  return Array.isArray(r) ? r : r.items || [];
}

export async function listCycles(): Promise<Cycle[]> {
  return list(await api.get<{ items: Cycle[] } | Cycle[]>("/admissions/cycles", { school_id: getSchoolId() }));
}

export function createCycle(body: { year_id: string; name: string; opens_on: string; closes_on: string; required_documents?: string[] }): Promise<Cycle> {
  return api.post<Cycle>("/admissions/cycles", body);
}

export function updateCycle(id: string, body: { name?: string; opens_on?: string; closes_on?: string; status?: "draft" | "open" | "closed" }): Promise<Cycle> {
  return api.patch<Cycle>(`/admissions/cycles/${id}`, body);
}

export async function listEnquiries(cycleId: string): Promise<Enquiry[]> {
  return list(await api.get<{ items: Enquiry[] } | Enquiry[]>("/admissions/enquiries", { cycle_id: cycleId }));
}

export function createEnquiry(body: { cycle_id: string; child_name: string; birth_date?: string | null; grade_level: string; guardian_name: string; phone: string; email?: string | null; source?: string; follow_up_on?: string | null; note?: string | null }): Promise<Enquiry> {
  return api.post<Enquiry>("/admissions/enquiries", body);
}

export function updateEnquiry(id: string, body: { status?: "new" | "contacted" | "visit" | "dropped"; follow_up_on?: string | null; note?: string | null }): Promise<Enquiry> {
  return api.patch<Enquiry>(`/admissions/enquiries/${id}`, body);
}

export async function listApplications(cycleId: string): Promise<Application[]> {
  return list(await api.get<{ items: Application[] } | Application[]>("/admissions/applications", { cycle_id: cycleId }));
}

export function createApplication(body: {
  cycle_id: string;
  grade_level: string;
  pool?: "general" | "rte";
  child: { first_name: string; last_name?: string | null; birth_date: string; gender: "male" | "female" | "transgender"; previous_school?: string | null };
  guardians: ApplicantGuardian[];
  enquiry_id?: string | null;
}): Promise<Application> {
  return api.post<Application>("/admissions/applications", body);
}

export function moveApplication(id: string, to: string, note?: string | null): Promise<Application> {
  return api.post<Application>(`/admissions/applications/${id}/status`, { to, note: note || null });
}

/** Admit an accepted application. When the child looks like a pupil on record the call is
 * refused with those matches: send link_student_id to admit that pupil again, or
 * create_anyway_reason to make a new record anyway. */
export function enrolApplication(
  id: string,
  sectionId: string,
  choice: { link_student_id?: string; create_anyway_reason?: string } = {},
): Promise<{ student_id: string; [key: string]: unknown }> {
  return api.post(`/admissions/applications/${id}/enrol`, { section_id: sectionId, ...choice });
}

export function statusLabel(s: string): string {
  return s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

export interface SeatPlan {
  grade_level: string;
  total_seats: number;
  rte_seats: number;
  general_seats: number;
  rte_reason: string | null;
  rte_filled: number;
  general_filled: number;
}

export async function getSeats(cycleId: string): Promise<SeatPlan[]> {
  return list(await api.get<{ items: SeatPlan[] } | SeatPlan[]>(`/admissions/cycles/${cycleId}/seats`));
}

/** Seats per class. The backend works out the RTE 25% share for entry classes itself. */
export async function putSeats(cycleId: string, seats: { grade_level: string; total_seats: number }[]): Promise<SeatPlan[]> {
  return list(await api.put<{ items: SeatPlan[] } | SeatPlan[]>(`/admissions/cycles/${cycleId}/seats`, { seats }));
}
