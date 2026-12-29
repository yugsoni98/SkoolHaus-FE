/** Attendance: the daily register, leave, shortage and staff days. */
import { api, getSchoolId } from "./client";

/** P present, A absent, L late, H half day, LV on leave, OD on duty. */
export type Mark = "P" | "A" | "L" | "H" | "LV" | "OD";

export interface SheetStudent {
  student_id: string;
  name: string;
  roll_number: number | null;
  mark: Mark | null;
  note: string | null;
  on_leave: boolean;
}

export interface Sheet {
  section_id: string;
  date: string;
  period: number;
  working_day: boolean;
  taken: boolean;
  version: number;
  editable: boolean;
  students: SheetStudent[];
  [key: string]: unknown;
}

export interface Leave {
  id: string;
  student_id: string | null;
  staff_id: string | null;
  from: string;
  to: string;
  kind: string;
  reason: string;
  status: "pending" | "approved" | "rejected" | string;
  decision_note: string | null;
}

export interface StaffDay {
  staff_id: string;
  name: string;
  employee_code: string | null;
  status: "present" | "absent" | "half_day" | "leave" | "on_duty" | "unmarked" | string;
  first_in: string | null;
  last_out: string | null;
  source: string | null;
  note: string | null;
}

export interface DailyCount {
  date: string;
  present: number;
  late: number;
  half_day: number;
  absent: number;
  leave: number;
  on_duty: number;
  marked: number;
  percent: number | null;
  sections_taken: number;
}

function school(): string {
  const s = getSchoolId();
  if (!s) throw new Error("Choose a school first");
  return s;
}

function items<T>(r: { items: T[] } | T[]): T[] {
  return Array.isArray(r) ? r : r.items || [];
}

export function getSheet(sectionId: string, on: string): Promise<Sheet> {
  return api.get(`/attendance/sections/${sectionId}/sheet`, { on });
}

export function saveSheet(sectionId: string, body: { date: string; version: number; marks: { student_id: string; mark: Mark; note?: string | null }[] }): Promise<{ version: number; counts: Record<Mark, number>; students: number }> {
  return api.put(`/attendance/sections/${sectionId}/sheet`, { period: 0, ...body });
}

export async function listLeave(q: { section_id?: string; status?: string } = {}): Promise<Leave[]> {
  return items(await api.get("/attendance/leave", q));
}

export function requestLeave(body: { student_id: string; from_date: string; to_date: string; kind: "medical" | "family" | "bereavement" | "sports" | "other"; reason: string }): Promise<Leave> {
  return api.post("/attendance/leave", body);
}

export function decideLeave(id: string, approve: boolean, note?: string | null): Promise<Leave> {
  return api.post(`/attendance/leave/${id}/decide`, { approve, note: note || null });
}

export async function shortage(yearId: string, asOf?: string): Promise<string> {
  const res = await api.get<Response>("/attendance/reports/shortage", { year_id: yearId, ...(asOf ? { as_of: asOf } : {}) }, { raw: true });
  return (await res.text()).replace(/^\ufeff/, "");
}

export function daily(yearId: string, start: string, end: string): Promise<{ sections: number; items: DailyCount[] }> {
  return api.get("/attendance/reports/daily", { year_id: yearId, start, end });
}

export function studentSummary(studentId: string): Promise<{ percent: number; teaching_days: number; present_days: number; below_minimum: boolean; minimum_percent: number; days_short: number }> {
  return api.get(`/attendance/students/${studentId}/summary`);
}

export async function staffDays(on: string): Promise<StaffDay[]> {
  return items(await api.get("/attendance/staff/day", { school_id: school(), on }));
}

export function markStaffDay(body: { staff_id: string; date: string; status: "present" | "absent" | "half_day" | "leave" | "on_duty"; note?: string | null }): Promise<unknown> {
  return api.put("/attendance/staff/day", body);
}

export async function listStaffLeave(status = "pending"): Promise<Leave[]> {
  return items(await api.get("/attendance/staff/leave", { school_id: school(), status }));
}

export function decideStaffLeave(id: string, approve: boolean): Promise<Leave> {
  return api.post(`/attendance/staff/leave/${id}/decide`, { approve, note: null });
}

export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
