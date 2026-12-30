/**
 * A parent's, student's or teacher's own view: /api/v1/me/*.
 *
 * Parents and students never send a school header (the backend refuses one from them);
 * every call here goes out with { school: false } so it works for staff too.
 */
import { api } from "./client";
import type { Invoice, Payment } from "./fees";
import type { Leave } from "./attendance";
import type { Grid, Slot } from "./timetable";
import type { SubjectResult } from "./exams";

const ME: { school: false } = { school: false };

export interface CalendarItem {
  kind: string;
  title: string;
  from: string;
  to: string;
}

export interface ChildCard {
  student_id: string;
  name: string;
  school_id: string;
  class: string | null;
  attendance?: { today: string[] | null; percent: number; teaching_days: number; below_minimum: boolean };
  fees?: { overdue: number; next_due: { amount: number; on: string; label: string } | null; open_total: number };
  coming_up: CalendarItem[];
}

export interface TeachingClass {
  section_id: string;
  section: string | null;
  role: "class_teacher" | "subject_teacher" | "co_teacher" | string;
  subject: string | null;
  register_taken_today?: boolean;
  leave_waiting?: number;
}

export interface TeacherDay {
  date: string;
  classes: TeachingClass[];
  /** A period of their own, or substitution: true for one they cover for someone else today. */
  periods_today: { period: number; section: string | null; subject: string | null; covered_by_someone_else?: boolean; substitution?: boolean }[];
  registers_to_take: number;
  leave_waiting: number;
  today: CalendarItem[];
  unread_notices: number | null;
}

export interface MyHome {
  date: string;
  family?: { date: string; children: ChildCard[]; unread_notices: number };
  teaching?: TeacherDay;
  unread_notices?: number;
}

export function myHome(): Promise<MyHome> {
  return api.get("/me/home", undefined, ME);
}

export interface MyFeeChild {
  student_id: string;
  school_id: string;
  name: string;
  balance: number;
  /** False for a pupil viewing their own fees: paying is for their parents. */
  can_pay?: boolean;
  invoices: Invoice[];
  payments: Payment[];
}

export async function myFees(): Promise<MyFeeChild[]> {
  return (await api.get<{ items: MyFeeChild[] }>("/me/fees", undefined, ME)).items || [];
}

export interface OnlineOrder {
  order_id: string;
  provider: string;
  provider_order_id: string;
  key_id: string;
  amount: number;
  currency: string;
  expires_at: string;
}

/** Starts an online payment. Without a payment gateway set up the backend answers fees.online_off. */
export function startOnlinePayment(studentId: string, amount?: number): Promise<OnlineOrder> {
  return api.post("/me/fees/orders", { student_id: studentId, ...(amount ? { amount } : {}) }, ME);
}

/** Test mode only: finishes checkout as if the parent paid in their UPI app. */
export function payInTest(orderId: string): Promise<{ status: string }> {
  return api.post(`/me/fees/orders/${orderId}/test-pay`, undefined, ME);
}

export interface MyMandate {
  id: string;
  student_id: string;
  provider: string;
  max_amount: number;
  charge_day: number;
  whole_family: boolean;
  status: "pending" | "active" | "cancelled" | string;
  test_mode: boolean;
  next_notice: { on: string; amount: number } | null;
  last_charged_on: string | null;
  last_result: string | null;
}

export async function myMandates(): Promise<MyMandate[]> {
  return (await api.get<{ items: MyMandate[] }>("/me/fees/mandates", undefined, ME)).items || [];
}

export function setUpAutopay(body: { student_id: string; max_amount: number; charge_day: number; whole_family?: boolean }): Promise<MyMandate> {
  return api.post("/me/fees/mandates", body, ME);
}

export function approveAutopayInTest(id: string): Promise<MyMandate> {
  return api.post(`/me/fees/mandates/${id}/test-approve`, undefined, ME);
}

export function cancelAutopay(id: string): Promise<MyMandate> {
  return api.post(`/me/fees/mandates/${id}/cancel`, undefined, ME);
}

export async function downloadMyReceipt(p: Pick<Payment, "id" | "receipt_number">): Promise<void> {
  const res = await api.get<Response>(`/me/fees/payments/${p.id}/receipt.pdf`, undefined, { ...ME, raw: true });
  save(await res.blob(), `${p.receipt_number.replace(/\//g, "-")}.pdf`);
}

export interface AttendanceSummary {
  teaching_days: number;
  present_days: number;
  absent_days: number;
  leave_days: number;
  late: number;
  percent: number;
  minimum_percent: number;
  below_minimum: boolean;
  days_short: number;
  months: { month: string; teaching_days: number; present_days: number }[];
}

export interface MyAttendanceChild {
  student_id: string;
  name: string;
  summary: AttendanceSummary;
  recent: { date: string; period: number; mark: string }[];
  leave: Leave[];
}

export async function myAttendance(): Promise<MyAttendanceChild[]> {
  return (await api.get<{ items: MyAttendanceChild[] }>("/me/attendance", undefined, ME)).items || [];
}

export type ChildLeaveKind = "medical" | "family" | "bereavement" | "sports" | "other";
export type StaffLeaveKind = "casual" | "sick" | "earned" | "maternity" | "duty" | "other";

export function askChildLeave(body: { student_id: string; from_date: string; to_date: string; kind: ChildLeaveKind; reason: string }): Promise<Leave> {
  return api.post("/me/attendance/leave", body, ME);
}

export function withdrawChildLeave(id: string): Promise<void> {
  return api.del(`/me/attendance/leave/${id}`, ME);
}

export function askStaffLeave(body: { from_date: string; to_date: string; kind: StaffLeaveKind; reason: string }): Promise<Leave> {
  return api.post("/me/attendance/staff-leave", body, ME);
}

export async function myStaffLeave(): Promise<Leave[]> {
  return (await api.get<{ items: Leave[] }>("/me/attendance/staff-leave", undefined, ME)).items || [];
}

export interface MyResult {
  plan_id: string;
  plan: string;
  student_id: string;
  section_id: string;
  subjects: SubjectResult[];
  percent: string | null;
  grade: string | null;
  result: string;
  missing: string[];
  published: boolean;
  remark: string | null;
}

export async function myResults(): Promise<{ student_id: string; results: MyResult[] }[]> {
  return (await api.get<{ children: { student_id: string; results: MyResult[] }[] }>("/me/results", undefined, ME)).children || [];
}

export async function downloadMyReportCard(planId: string, studentId: string, name: string): Promise<void> {
  const res = await api.get<Response>(`/me/results/${planId}/students/${studentId}/report-card.pdf`, undefined, { ...ME, raw: true });
  save(await res.blob(), `report-card-${name.replace(/\s+/g, "-").toLowerCase()}.pdf`);
}

export type ChildTimetable = Grid & { student_id: string };

export interface MyTimetables {
  date: string;
  children?: ChildTimetable[];
  teaching?: Grid & { covering?: Array<Slot & { date?: string }> };
}

export function myTimetables(): Promise<MyTimetables> {
  return api.get("/me/timetable", undefined, ME);
}

/** Monday is 0 in the backend's day numbers. */
export function weekday(isoDate: string): number {
  const d = new Date(`${isoDate}T00:00:00`);
  return (d.getDay() + 6) % 7;
}

export function niceDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function save(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Holistic progress card ---------------------------------------------------------------------

export type HpcGoal = "health_wellbeing" | "effective_communicator" | "involved_learner";
export type HpcLevel = "beginning" | "progressing" | "proficient" | "advanced";
export type HpcSource = "self" | "peer" | "teacher" | "parent";
export interface HpcEntry { term: number; goal: HpcGoal; source: HpcSource; level: HpcLevel; note: string | null }
export interface MyHpc { student_id: string; year_id: string; year: string | null; my_part: "self" | "parent"; goals: HpcGoal[]; levels: HpcLevel[]; items: HpcEntry[] }

export function myHpc(studentId: string): Promise<MyHpc> {
  return api.get("/me/hpc", { student_id: studentId }, ME);
}

export async function saveMyHpc(body: { student_id: string; year_id: string; term: number; goal: HpcGoal; level: HpcLevel; note?: string | null }): Promise<HpcEntry[]> {
  return ((await api.put<{ items: HpcEntry[] }>("/me/hpc", body, ME)).items) || [];
}
