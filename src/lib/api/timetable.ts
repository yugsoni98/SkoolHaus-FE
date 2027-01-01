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

export function createBells(body: { year_id: string; name: string; days: number[]; periods: BellPeriod[]; is_default?: boolean }): Promise<BellSchedule> {
  return api.post("/timetable/bell-schedules", { is_default: true, ...body });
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

export function publish(id: string): Promise<{ id: string; status: string }> {
  return api.post(`/timetable/timetables/${id}/publish`);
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
