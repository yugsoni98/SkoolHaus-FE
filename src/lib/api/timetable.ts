/** Bell schedules, timetables, teaching load and substitutions. */
import { api, getSchoolId } from "./client";
import { type Accepted, type OnProgress, runInBackground } from "./jobs";

export interface BellPeriod {
  n?: number;
  break?: string;
  start: string;
  end: string;
}

export interface BellSchedule {
  id: string;
  year_id: string;
  name: string;
  days: number[];
  periods: BellPeriod[];
  is_default: boolean;
  /** Days that run on a shorter list of periods, such as a Saturday half day. */
  half_days?: number[];
  half_day_periods?: BellPeriod[];
}

export interface TimetableRow {
  id: string;
  name: string;
  status: "draft" | "published" | "archived" | string;
  /** A draft copy of the published timetable, where its changes wait to be published. */
  based_on_id?: string | null;
  bell_schedule_id: string;
  generated_at: string | null;
  published_at: string | null;
}

export interface Slot {
  id: string;
  day: number;
  period: number;
  section_id: string;
  section: string;
  subject_id: string;
  subject: string;
  /** The subject's full name, where the server sends it. */
  subject_name?: string;
  teacher_id: string | null;
  /** The teacher's name, so viewers need no staff list. */
  teacher?: string | null;
  room_id: string | null;
  room?: string | null;
  locked: boolean;
}

export interface Grid {
  timetable_id: string;
  status: string;
  based_on_id?: string | null;
  days: number[];
  periods: BellPeriod[];
  half_days?: number[];
  half_day_periods?: BellPeriod[];
  slots: Slot[];
  unplaced: { section: string; subject: string; reason: string }[];
}

export interface Assignment {
  id: string;
  year_id: string;
  account_id: string;
  section_id: string;
  subject_id: string | null;
  kind: "class_teacher" | "subject_teacher" | "co_teacher";
  valid_from: string | null;
  valid_until: string | null;
  current: boolean;
}

export interface SuggestPeriod {
  slot_id: string;
  section_id: string;
  period: number;
  subject: string;
  covered: boolean;
  candidates: { teacher_id: string; periods_that_day: number; teaches_subject: boolean }[];
}

export interface Substitution {
  id: string;
  period: number;
  section_id: string;
  absent_teacher_id: string;
  substitute_id: string;
  reason: string | null;
}

export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function items<T>(r: { items: T[] } | T[]): T[] {
  return Array.isArray(r) ? r : r.items || [];
}

export async function listBells(yearId: string): Promise<BellSchedule[]> {
  return items(await api.get("/timetable/bell-schedules", { year_id: yearId }));
}

export function createBells(body: { year_id: string; name: string; days: number[]; periods: BellPeriod[]; is_default?: boolean; half_days?: number[]; half_day_periods?: BellPeriod[] }): Promise<BellSchedule> {
  return api.post("/timetable/bell-schedules", { is_default: true, ...body });
}

/** Rename a bell schedule or set its half day; an empty half day list means none. */
export function editBells(id: string, body: { name?: string; half_days: number[]; half_day_periods: BellPeriod[] }): Promise<BellSchedule> {
  return api.patch(`/timetable/bell-schedules/${id}`, body);
}

/** The periods a day runs on: the half day's shorter list on a half day. */
export function periodsFor(b: { periods: BellPeriod[]; half_days?: number[]; half_day_periods?: BellPeriod[] }, day: number): BellPeriod[] {
  return (b.half_days || []).includes(day) && (b.half_day_periods || []).length ? b.half_day_periods || [] : b.periods;
}

export async function listTimetables(yearId: string): Promise<TimetableRow[]> {
  return items(await api.get("/timetable/timetables", { year_id: yearId }));
}

export function createTimetable(yearId: string, name: string, bellId?: string | null): Promise<TimetableRow> {
  return api.post("/timetable/timetables", { year_id: yearId, name, bell_schedule_id: bellId || null });
}

export function getGrid(id: string, q: { section_id?: string; teacher_id?: string }): Promise<Grid> {
  return api.get(`/timetable/timetables/${id}`, q);
}

/** Where a change landed: a change to the published timetable goes into its draft copy. */
export interface SlotChange { timetable_id: string; timetable_status: string }

export function putSlot(id: string, body: { section_id: string; day: number; period: number; subject_id: string; teacher_id?: string | null; room_id?: string | null; locked?: boolean }): Promise<{ id: string } & SlotChange> {
  return api.put(`/timetable/timetables/${id}/slots`, { locked: true, ...body });
}

export function deleteSlot(id: string, body: { section_id: string; day: number; period: number; subject_id: string }): Promise<{ deleted: number } & SlotChange> {
  return api.del(`/timetable/timetables/${id}/slots`, { body });
}

export interface GenerateResult { lessons: number; placed: number; unplaced: number; notes: { section: string; subject: string; reason: string }[] }

/** The solver runs in the background; onProgress follows it. */
export function generate(id: string, onProgress?: OnProgress): Promise<GenerateResult> {
  return runInBackground(() => api.post<Accepted<GenerateResult>>(`/timetable/timetables/${id}/generate`, undefined, { query: { background: true } }), onProgress);
}

/** Checks every period for clashes and publishes, in the background. */
export function publish(id: string, onProgress?: OnProgress): Promise<{ id: string; status: string }> {
  return runInBackground(
    () => api.post<Accepted<{ id: string; status: string }>>(`/timetable/timetables/${id}/publish`, undefined, { query: { background: true } }),
    onProgress,
  );
}

/** One thing that stops a timetable being published. */
export interface Clash {
  kind: "section_busy" | "teacher_busy" | "room_busy" | "outside_bells" | "teacher_other_school" | string;
  day: number;
  day_name: string;
  period: number;
  lessons: { slot_id: string; section_id: string; section: string | null; subject: string | null; teacher_id: string | null; teacher: string | null; room: string | null }[];
  other_school?: string | null;
  other_time?: string;
}

export async function listClashes(id: string): Promise<Clash[]> {
  return (await api.get<{ clashes: Clash[] }>(`/timetable/timetables/${id}/clashes`)).clashes || [];
}

/** A clash in plain words, for the list shown when publishing is refused. */
export function clashText(c: Clash): string {
  const at = `${c.day_name}, Period ${c.period}`;
  const l = c.lessons;
  const subjects = l.map((x) => x.subject || "a lesson").join(" and ");
  if (c.kind === "section_busy") return `${at}: ${l[0]?.section || "A class"} has ${subjects} at once`;
  if (c.kind === "teacher_busy") return `${at}: ${l[0]?.teacher || "A teacher"} teaches ${l.map((x) => x.section || "a class").join(" and ")} at once`;
  if (c.kind === "room_busy") return `${at}: room ${l[0]?.room || ""} is booked for ${l.map((x) => x.section || "a class").join(" and ")}`;
  if (c.kind === "outside_bells") return `${at}: ${l[0]?.section || "A class"} has ${subjects} in a period the bell schedule doesn't run that day`;
  if (c.kind === "teacher_other_school") return `${at}: ${l[0]?.teacher || "A teacher"} teaches at ${c.other_school || "another school"} then (${c.other_time || ""})`;
  return at;
}

export async function listAssignments(yearId: string, sectionId?: string): Promise<Assignment[]> {
  return items(await api.get("/academic/teaching-assignments", { year_id: yearId, current_only: true, ...(sectionId ? { section_id: sectionId } : {}) }));
}

export function assignTeacher(body: { section_id: string; account_id: string; subject_id?: string | null; kind: "class_teacher" | "subject_teacher" }): Promise<Assignment> {
  return api.post("/academic/teaching-assignments", body);
}

export function endAssignment(id: string, on: string): Promise<Assignment> {
  return api.patch(`/academic/teaching-assignments/${id}`, { valid_until: on });
}

export function suggest(yearId: string, on: string, teacherId: string): Promise<{ date: string; periods: SuggestPeriod[] }> {
  return api.get("/timetable/substitutions/suggest", { year_id: yearId, on, teacher_id: teacherId });
}

export function substitute(body: { date: string; slot_id: string; substitute_id: string; reason?: string | null }): Promise<Substitution> {
  return api.post("/timetable/substitutions", body);
}

/** Cancels cover; the covering teacher is told. Cover on a past day can't be cancelled. */
export function cancelSubstitution(id: string, reason?: string | null): Promise<{ id: string; cancelled: boolean }> {
  return api.post(`/timetable/substitutions/${id}/cancel`, { reason: reason || null });
}

export async function listSubstitutions(on: string): Promise<Substitution[]> {
  return items(await api.get("/timetable/substitutions", { school_id: getSchoolId(), on }));
}

export interface MyTimetable {
  date: string;
  teaching?: Grid & { covering?: Array<Slot & { date?: string }> };
  [key: string]: unknown;
}

export function myTimetable(): Promise<MyTimetable> {
  return api.get("/me/timetable", undefined, { school: false });
}

// Rooms ------------------------------------------------------------------------------------------

export type RoomKind = "classroom" | "lab" | "computer" | "library" | "hall" | "ground";
export interface Room { id: string; code: string; name: string; kind: RoomKind; capacity: number | null; active: boolean }

export async function listRooms(): Promise<Room[]> {
  return items(await api.get("/timetable/rooms", { school_id: getSchoolId() }));
}

export function addRoom(body: { code: string; name: string; kind: RoomKind; capacity?: number | null }): Promise<Room> {
  return api.post("/timetable/rooms", { school_id: getSchoolId(), ...body });
}

export function editRoom(id: string, body: { name?: string; kind?: RoomKind; capacity?: number | null; active?: boolean }): Promise<Room> {
  return api.patch(`/timetable/rooms/${id}`, body);
}
