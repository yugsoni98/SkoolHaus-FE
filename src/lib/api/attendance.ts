/** Attendance: the daily register, leave, shortage and staff days. */
import { api, getSchoolId } from "./client";
import { type Accepted, type OnProgress, downloadInBackground, fileInBackground, runInBackground } from "./jobs";
import * as queue from "./offlineQueue";
import type { KeyStore, QueuedSheet, ReviewSheet, SyncResult } from "./offlineQueue";
import { signedInAccount } from "./session";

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
  /** A register taken by mistake and voided: on record, but it counts nowhere. */
  voided?: boolean;
  void_reason?: string | null;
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
  /** What needs a look: missing_out, late, leave_clash (leave on a day they were present),
   * clock (punches a machine's wrong clock made, kept but not counted). */
  flags?: string[];
  late_minutes?: number | null;
  punches?: number;
  ignored_punches?: number;
}

/** The school's rules for staff days, set in attendance settings. */
export interface StaffDayRules {
  day_starts: string;
  late_grace_minutes: number;
  double_tap_minutes: number;
  future_minutes: number;
  half_day_hours: number;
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

export function getSheet(sectionId: string, on: string, period = 0): Promise<Sheet> {
  return api.get(`/attendance/sections/${sectionId}/sheet`, { on, period });
}

export function saveSheet(sectionId: string, body: { date: string; version: number; period?: number; marks: { student_id: string; mark: Mark; note?: string | null }[] }): Promise<{ version: number; counts: Record<Mark, number>; students: number }> {
  return api.put(`/attendance/sections/${sectionId}/sheet`, { period: 0, ...body });
}

/** Voids a register taken by mistake (late-edit permission); a reason is required. */
export function voidSheet(sectionId: string, body: { date: string; period?: number; reason: string }): Promise<Sheet> {
  return api.post(`/attendance/sections/${sectionId}/sheet/void`, { period: 0, ...body });
}

export interface AttendanceSetup { mode: "daily" | "period"; periods_per_day: number; minimum_percent: number; edit_window_hours: number }

/** How this school takes attendance: once a day, or each period. */
export function attendanceSetup(): Promise<AttendanceSetup> {
  return api.get("/attendance/setup", { school_id: school() });
}

// Offline marking -------------------------------------------------------------------------------

export type { QueuedSheet, ReviewSheet } from "./offlineQueue";

const store = (): KeyStore => localStorage;

/** This person's registers kept on this device, waiting to be sent. */
export function queuedSheets(): QueuedSheet[] {
  return queue.queued(store(), signedInAccount());
}

/** This person's registers that someone else changed meanwhile, waiting for them to look. */
export function sheetsToReview(): ReviewSheet[] {
  return queue.reviews(store(), signedInAccount());
}

/** Keeps a register on this device to send later; a newer one for the same class, day and
 * period replaces the older. */
export function queueSheet(s: Omit<QueuedSheet, "client_id">): void {
  queue.enqueue(store(), signedInAccount(), s);
}

/** Send my marks over the newer copy next time the registers go. */
export function resendReviewed(clientId: string): void {
  queue.resend(store(), signedInAccount(), clientId);
}

/** Keep the newer copy and drop my offline marks. */
export function dropReviewed(clientId: string): void {
  queue.drop(store(), signedInAccount(), clientId);
}

/** True when the failure means the server couldn't be reached, not that it said no. */
export function isOffline(e: unknown): boolean {
  return (typeof navigator !== "undefined" && navigator.onLine === false) || e instanceof TypeError;
}

/** Sends this person's registers kept on this device. Saved ones leave the queue, ones
 * someone else changed meanwhile wait for review, refused ones come back so the teacher
 * can look again. */
export async function sendQueued(): Promise<{ saved: number; conflicts: ReviewSheet[]; failed: QueuedSheet[] }> {
  const list = queuedSheets().slice(0, 50);
  if (!list.length) return { saved: 0, conflicts: [], failed: [] };
  const r = await api.post<{ results: SyncResult[] }>("/attendance/sync", {
    sheets: list.map(({ section_name: _n, ...rest }) => rest),
  });
  return queue.settle(store(), signedInAccount(), list, r.results);
}

// The month register --------------------------------------------------------------------------

/** The month's register as a file, made in the background. */
export async function monthRegister(sectionId: string, month: string, format: "xlsx" | "csv", onProgress?: OnProgress): Promise<Blob> {
  const { blob } = await fileInBackground(
    () => api.get<Accepted<{ rows: number }>>(`/attendance/sections/${sectionId}/register`, { month, format, background: true }),
    onProgress,
  );
  return blob;
}

// UDISE+ ------------------------------------------------------------------------------------

export function fillUdiseDays(yearId: string, onProgress?: OnProgress): Promise<{ students: number }> {
  return runInBackground(
    () => api.post<Accepted<{ students: number }>>(`/attendance/years/${yearId}/udise-days`, undefined, { query: { background: true } }),
    onProgress,
  );
}

/** The UDISE+ students file, made in the background and saved to this computer. */
export function udiseExport(yearId: string, onProgress?: OnProgress): Promise<{ rows: number }> {
  return downloadInBackground(
    () => api.post<Accepted<{ rows: number }>>("/people/exports/udise", undefined, { query: { year_id: yearId, background: true } }),
    "udise-students.csv",
    onProgress,
  );
}

// Punch machines ------------------------------------------------------------------------------

export interface Device {
  id: string;
  school_id: string;
  serial: string;
  name: string;
  allowed_ip: string | null;
  has_key: boolean;
  /** false when the machine has neither a key nor a pinned address, so it is never heard */
  can_be_heard: boolean;
  active: boolean;
  last_seen: string | null;
  refused_at: string | null;
  refused_ip: string | null;
  refused_count: number;
  /** Punches a wrong clock on the machine made: kept, but not counted. */
  clock_flagged?: number;
}
/** Shown once, when a machine is added or given a new key: only its hash is kept. */
export interface DeviceKey { key: string; push_path: string }
export interface DeviceUser { id: string; pin: string; staff_id: string | null; student_id: string | null; name: string | null }

export async function listDevices(): Promise<Device[]> {
  return items(await api.get("/attendance/devices", { school_id: school() }));
}

export function newDeviceKey(id: string): Promise<Device & DeviceKey> {
  return api.post(`/attendance/devices/${id}/key`, {});
}

export function addDevice(body: { serial: string; name: string; allowed_ip?: string | null }): Promise<Device & DeviceKey> {
  return api.post("/attendance/devices", { school_id: school(), ...body });
}

export function editDevice(id: string, body: { name?: string; allowed_ip?: string | null; active?: boolean }): Promise<Device> {
  return api.patch(`/attendance/devices/${id}`, body);
}

export function deviceUsers(): Promise<{ items: DeviceUser[]; unmatched: { pin: string; punches: number; last: string }[] }> {
  return api.get("/attendance/device-users", { school_id: school() });
}

export function setDeviceUser(body: { pin: string; staff_id?: string | null; student_id?: string | null }): Promise<unknown> {
  return api.put("/attendance/device-users", { school_id: school(), ...body });
}

export function removeDeviceUser(id: string): Promise<unknown> {
  return api.del(`/attendance/device-users/${id}`);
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

/** The staff day with the rules it was worked out by. */
export async function staffDayFull(on: string): Promise<{ items: StaffDay[]; rules: StaffDayRules | null }> {
  const r = await api.get<{ items: StaffDay[]; rules?: StaffDayRules }>("/attendance/staff/day", { school_id: school(), on });
  return { items: r.items || [], rules: r.rules || null };
}

/** Change one of the school's attendance settings, such as the late grace. */
export function saveAttendanceSetting(key: "staff_day_starts" | "staff_late_grace_minutes" | "punch_double_tap_minutes" | "punch_future_minutes", value: string | number): Promise<unknown> {
  return api.put("/platform/settings", { module: "attendance", key, value, school_id: school() });
}

export function markStaffDay(body: { staff_id: string; date: string; status: "present" | "absent" | "half_day" | "leave" | "on_duty"; note?: string | null }): Promise<unknown> {
  return api.put("/attendance/staff/day", body);
}

export async function listStaffLeave(status = "pending"): Promise<Leave[]> {
  return items(await api.get("/attendance/staff/leave", { school_id: school(), status }));
}

/** On approval: the days written as leave, the school's off days left alone, and days
 * they were present, kept as they were (clashes for HR to settle). */
export interface StaffLeaveDecided extends Leave { days_marked?: number; days_off?: string[]; clashes?: string[] }

export function decideStaffLeave(id: string, approve: boolean): Promise<StaffLeaveDecided> {
  return api.post(`/attendance/staff/leave/${id}/decide`, { approve, note: null });
}

export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
