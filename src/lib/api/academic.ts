/** Academic years, terms, classes, sections, subjects and class plans. */
import { api, getSchoolId } from "./client";

export type Named = Record<string, string>;

export interface Term {
  id: string;
  name: Named;
  kind: string;
  position: number;
  start_date: string;
  end_date: string;
}

export interface Year {
  id: string;
  school_id: string;
  name: string;
  start_date: string;
  end_date: string;
  /** planning, active or closed. A year only moves forward. */
  status: "planning" | "active" | "closed" | string;
  board: string | null;
  terms: Term[];
}

export interface SchoolClass {
  id: string;
  year_id: string;
  grade_level: string;
  name: Named;
  board?: string | null;
  status?: string;
  [key: string]: unknown;
}

export interface Section {
  id: string;
  class_id: string;
  name: string;
  display_name: Named;
  normal_limit?: number | null;
  hard_limit?: number | null;
  room?: string | null;
  medium?: string | null;
  status?: string;
  [key: string]: unknown;
}

export interface Subject {
  id: string;
  school_id?: string | null;
  code: string;
  board_code?: string | null;
  name: Named;
  kind: string;
  status?: string;
  [key: string]: unknown;
}

export function text(n: Named | null | undefined, lang = "en"): string {
  if (!n) return "";
  return n[lang] || n.en || Object.values(n)[0] || "";
}

/** Lists come back either bare or as {items}; take the list either way. */
function items<T>(r: unknown, key = "items"): T[] {
  if (Array.isArray(r)) return r as T[];
  const o = (r || {}) as Record<string, unknown>;
  const v = o[key] ?? o.items;
  return Array.isArray(v) ? (v as T[]) : [];
}

function school(id?: string | null): string {
  const s = id || getSchoolId();
  if (!s) throw new Error("Choose a school first");
  return s;
}

// Years ----------------------------------------------------------------------------------

export async function listYears(schoolId?: string | null): Promise<Year[]> {
  return items<Year>(await api.get("/academic/years", { school_id: school(schoolId) }));
}

export function createYear(body: {
  name: string;
  start_date: string;
  end_date: string;
  school_id?: string;
  board?: string | null;
  with_terms?: boolean;
  early_start_reason?: string | null;
}): Promise<Year> {
  return api.post<Year>("/academic/years", { with_terms: true, ...body, school_id: school(body.school_id) });
}

export function updateYear(id: string, body: { name?: string; start_date?: string; end_date?: string }): Promise<Year> {
  return api.patch<Year>(`/academic/years/${id}`, body);
}

/** Make a planning year the current one. The school's previous active year closes. */
export function activateYear(id: string): Promise<Year> {
  return api.post<Year>(`/academic/years/${id}/activate`);
}

export async function activeYear(schoolId?: string | null): Promise<Year | null> {
  return (await listYears(schoolId)).find((y) => y.status === "active") || null;
}

export interface RolloverResult {
  year: { name: string; start_date: string; end_date: string };
  counts: Partial<Record<"terms" | "classes" | "sections" | "subject_groups" | "plan_lines" | "teaching_assignments" | "calendar_entries", number>>;
  promotion: Array<{
    from: Named;
    from_class_id?: string;
    from_grade: string;
    to: Named | null;
    leaves: boolean;
    unplaced?: boolean;
  }>;
  /** False for a dry run, and when the year was rolled over before (nothing new made). */
  created: boolean;
  new_year_id: string | null;
}

/** Next year's structure from this one: terms, classes, sections, subject plans, teachers
 * and yearly holidays. dry_run walks the same steps without saving. Running it again for
 * the same year returns the year made the first time. */
export function rolloverYear(
  yearId: string,
  body: {
    dry_run: boolean;
    start_date?: string | null;
    end_date?: string | null;
    name?: string | null;
    copy_teachers?: boolean;
    skip_section_ids?: string[];
  },
): Promise<RolloverResult> {
  return api.post<RolloverResult>(`/academic/years/${yearId}/rollover`, body);
}

// Classes and sections -------------------------------------------------------------------

export async function listClasses(yearId: string): Promise<SchoolClass[]> {
  return items<SchoolClass>(await api.get("/academic/classes", { year_id: yearId }), "classes");
}

export function createClass(body: { year_id: string; grade_level: string; name?: Named | null; board?: string }): Promise<SchoolClass> {
  return api.post<SchoolClass>("/academic/classes", body);
}

export function updateClass(id: string, body: { name?: Named; status?: string }): Promise<SchoolClass> {
  return api.patch<SchoolClass>(`/academic/classes/${id}`, body);
}

export function deleteClass(id: string): Promise<{ ok: boolean }> {
  return api.del(`/academic/classes/${id}`);
}

export async function listSections(yearId: string, classId?: string | null): Promise<Section[]> {
  return items<Section>(await api.get("/academic/sections", { year_id: yearId, class_id: classId || undefined }), "sections");
}

export function createSection(body: {
  class_id: string;
  name: string;
  display_name?: Named | null;
  normal_limit?: number | null;
  hard_limit?: number | null;
  room?: string | null;
  medium?: string | null;
}): Promise<Section> {
  return api.post<Section>("/academic/sections", body);
}

export function updateSection(id: string, body: Partial<Omit<Section, "id" | "class_id" | "name">>): Promise<Section> {
  return api.patch<Section>(`/academic/sections/${id}`, body);
}

export function deleteSection(id: string): Promise<{ ok: boolean }> {
  return api.del(`/academic/sections/${id}`);
}

export interface GradeLevel {
  code: string;
  position: number;
  stage: string;
  default_name: string;
}

export function gradeLevels(): Promise<GradeLevel[]> {
  return api.get<GradeLevel[]>("/academic/grade-levels");
}

// Subjects and plans ---------------------------------------------------------------------

export async function listSubjects(schoolId?: string | null): Promise<Subject[]> {
  return items<Subject>(await api.get("/academic/subjects", { school_id: school(schoolId) }), "subjects");
}

export function createSubject(body: {
  code: string;
  name: Named;
  kind: "scholastic" | "language" | "co_scholastic" | "skill" | "activity";
  board_code?: string | null;
  language_code?: string | null;
  school_id?: string | null;
}): Promise<Subject> {
  return api.post<Subject>("/academic/subjects", { ...body, school_id: school(body.school_id) });
}

export function updateSubject(id: string, body: { name?: Named; board_code?: string | null; status?: string }): Promise<Subject> {
  return api.patch<Subject>(`/academic/subjects/${id}`, body);
}

export interface PlanLine {
  id?: string;
  subject_id: string;
  requirement: "compulsory" | "elective";
  group_key?: string | null;
  language_slot?: string | null;
  periods_per_week?: number;
  assessed?: "marks" | "grades" | "none";
  section_ids?: string[];
  stream_ids?: string[];
}

export interface Plan {
  groups: Array<{ key: string; name: Named; min_choose: number; max_choose: number }>;
  lines: PlanLine[];
  [key: string]: unknown;
}

export function getPlan(classId: string): Promise<Plan> {
  return api.get<Plan>(`/academic/classes/${classId}/plan`);
}

export function putPlan(classId: string, plan: { groups: Plan["groups"]; lines: PlanLine[]; allow_problems?: boolean }): Promise<Plan> {
  return api.put<Plan>(`/academic/classes/${classId}/plan`, plan);
}

/** Classes with their sections in one call. */
export function structure(yearId: string): Promise<{ classes: Array<SchoolClass & { sections: Section[] }> }> {
  return api.get(`/academic/structure`, { year_id: yearId });
}

export function lineIn(l: PlanLine): PlanLine {
  return {
    subject_id: l.subject_id,
    requirement: l.requirement,
    group_key: l.group_key ?? null,
    language_slot: l.language_slot ?? null,
    periods_per_week: l.periods_per_week ?? 0,
    assessed: l.assessed ?? "marks",
    section_ids: l.section_ids ?? [],
    stream_ids: l.stream_ids ?? [],
  };
}

/**
 * Add a subject to a class's plan, keeping the rest of the plan as it is. An optional
 * subject goes in the class's "optional" group, which pupils may choose any number from.
 * sectionIds limits it to some sections; empty means every section.
 */
export async function addSubjectToClass(
  classId: string,
  subjectId: string,
  opts: { optional?: boolean; sectionIds?: string[] } = {},
): Promise<Plan> {
  const plan = await getPlan(classId);
  const groups = (plan.groups || []).map((g) => ({ key: g.key, name: g.name, min_choose: g.min_choose, max_choose: g.max_choose }));
  const lines = (plan.lines || []).filter((l) => l.subject_id !== subjectId).map(lineIn);
  let group: string | null = null;
  if (opts.optional) {
    group = "optional";
    if (!groups.some((g) => g.key === group)) groups.push({ key: group, name: { en: "Optional subjects" }, min_choose: 0, max_choose: 20 });
  }
  lines.push(lineIn({
    subject_id: subjectId,
    requirement: opts.optional ? "elective" : "compulsory",
    group_key: group,
    section_ids: opts.sectionIds || [],
  }));
  return putPlan(classId, { groups, lines, allow_problems: true });
}
