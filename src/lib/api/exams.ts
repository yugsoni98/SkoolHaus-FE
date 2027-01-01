/** Assessment plans, marks sheets, results, report cards and the progress card. */
import { api } from "./client";
import { type Accepted, type OnProgress, downloadInBackground, runInBackground } from "./jobs";

export type ComponentKind = "theory" | "practical" | "internal";

export interface Component {
  id?: string;
  code: string;
  name: string;
  kind: ComponentKind;
  max_marks: string | number;
  weight: string | number;
  term_id?: string | null;
}

export interface ExamPlan {
  id: string;
  year_id: string;
  class_id: string;
  name: string;
  scale_id: string;
  pass_percent: string;
  pass_each_kind: boolean;
  supplementary_max: number;
  best_of: { of: string[]; count: number; weight: number }[];
  published: boolean;
  /** Sections whose results families see; all of them once fully published. */
  published_sections?: string[];
  /** The last day these exams cover; pupils in a section that day get its results. */
  ends_on?: string | null;
  components: Component[];
}

export interface Scale {
  id: string;
  school_id: string | null;
  name: string;
  bands: { grade: string; from: number; to: number; remark: string | null }[];
}

export interface SheetStudent {
  student_id: string;
  name: string;
  roll_number: number | null;
  marks: string | number | null;
  absent: boolean;
  exempt: boolean;
  remark?: string | null;
}

export interface Sheet {
  id: string;
  component: string;
  max_marks: string;
  section_id: string;
  subject_id: string;
  status: "open" | "submitted" | "approved" | string;
  students: SheetStudent[];
}

export interface SheetRow {
  id: string;
  component: string;
  section_id: string;
  subject_id: string;
  status: string;
}

export interface SubjectResult {
  subject: string;
  percent: string | null;
  grade: string | null;
  passed: boolean | null;
  parts: Record<string, string>;
  missing: string[];
  /** Exempt in every component: left out of the average and the failure count. */
  exempt?: boolean;
  /** Outside the best five (CBSE best of five): not counted. */
  left_out?: boolean;
  /** Grace marks that made this subject a pass. */
  grace?: number;
  supplementary?: { percent: string; passed: boolean; absent: boolean };
}

export interface StudentResult {
  student_id: string;
  section_id: string;
  percent: string | null;
  grade: string | null;
  result: "pass" | "fail" | "supplementary" | "incomplete" | string;
  missing: string[];
  published: boolean;
  subjects: SubjectResult[];
  grace?: Record<string, number>;
  left_out?: string[];
}

export type HpcGoal = "health_wellbeing" | "effective_communicator" | "involved_learner";
export type HpcLevel = "beginning" | "progressing" | "proficient" | "advanced";

export interface HpcEntry {
  term: number;
  goal: HpcGoal;
  source: "teacher" | "peer";
  level: HpcLevel;
  note: string | null;
}

function items<T>(r: { items: T[] } | T[]): T[] {
  return Array.isArray(r) ? r : r.items || [];
}

export async function listScales(): Promise<Scale[]> {
  return items(await api.get("/exams/scales"));
}

export async function listPlans(yearId: string): Promise<ExamPlan[]> {
  return items(await api.get("/exams/plans", { year_id: yearId }));
}

export function getExamPlan(id: string): Promise<ExamPlan> {
  return api.get(`/exams/plans/${id}`);
}

export type BestOf = { of: string[]; count: number; weight: number };

export function createExamPlan(body: { year_id: string; class_id: string; name: string; pass_percent?: number; pass_each_kind?: boolean; scale_id?: string | null; supplementary_max?: number; best_of?: BestOf[]; components: Omit<Component, "id">[]; ends_on?: string | null }): Promise<ExamPlan> {
  return api.post("/exams/plans", body);
}

/** Sets the last day the plan's exams cover (not while results are published). */
export function setPlanEnd(planId: string, endsOn: string | null): Promise<ExamPlan> {
  return api.patch(`/exams/plans/${planId}`, { ends_on: endsOn });
}

/** The school's own exam rules, each off until switched on. */
export interface ExamSettings {
  school_id?: string;
  best_of_five: boolean;
  best_of_five_grades: string[];
  best_of_five_languages: number;
  grace_marks: boolean;
  grace_max_marks: number;
  grace_max_subjects: number;
  results_notice: boolean;
  results_by_sms_whatsapp: boolean;
}

export function getExamSettings(schoolId: string): Promise<ExamSettings> {
  return api.get("/exams/settings", { school_id: schoolId });
}

export function saveExamSettings(schoolId: string, body: Partial<ExamSettings>): Promise<ExamSettings> {
  return api.put("/exams/settings", { ...body, school_id: schoolId });
}

export interface SectionReadiness {
  section_id: string;
  name: string;
  pupils: number;
  not_worked_out: number;
  incomplete: number;
  ready: boolean;
  published: boolean;
}

/** Each section: pupils due a result, how many aren't ready, and whether it's published. */
export function readiness(planId: string): Promise<{ ends_on: string; sections: SectionReadiness[] }> {
  return api.get(`/exams/plans/${planId}/readiness`);
}

export async function planSheets(planId: string): Promise<SheetRow[]> {
  return items(await api.get(`/exams/plans/${planId}/sheets`));
}

export function openSheet(componentId: string, sectionId: string, subjectId: string): Promise<Sheet> {
  return api.get("/exams/sheets", { component_id: componentId, section_id: sectionId, subject_id: subjectId });
}

export function saveMarks(sheetId: string, marks: { student_id: string; marks?: number | null; absent?: boolean; exempt?: boolean }[]): Promise<Sheet & { saved: number }> {
  return api.put(`/exams/sheets/${sheetId}/marks`, { marks });
}

export function submitSheet(id: string): Promise<{ id: string; status: string }> {
  return api.post(`/exams/sheets/${id}/submit`);
}

export function approveSheet(id: string): Promise<{ id: string; status: string }> {
  return api.post(`/exams/sheets/${id}/approve`);
}

export function reopenSheet(id: string, reason: string): Promise<{ id: string; status: string }> {
  return api.post(`/exams/sheets/${id}/reopen`, { reason });
}

/** Works out results in the background; onProgress follows it. */
export function compute(planId: string, sectionId?: string, onProgress?: OnProgress): Promise<{ counts: Record<string, number> }> {
  return runInBackground(
    () => api.post<Accepted<{ counts: Record<string, number> }>>(`/exams/plans/${planId}/compute`, { section_id: sectionId || null }, { query: { background: true } }),
    onProgress,
  );
}

export async function results(planId: string, sectionId?: string): Promise<StudentResult[]> {
  return items(await api.get(`/exams/plans/${planId}/results`, sectionId ? { section_id: sectionId } : {}));
}

export function setRemark(planId: string, studentId: string, remark: string | null): Promise<StudentResult> {
  return api.put(`/exams/plans/${planId}/students/${studentId}/remark`, { remark });
}

/** Every section at once (refused, with what's missing, unless all are ready), or only
 * the sections given, the rest later. */
export function publishResults(planId: string, sectionIds?: string[], onProgress?: OnProgress): Promise<{ published: number }> {
  return runInBackground(
    () => api.post<Accepted<{ published: number }>>(`/exams/plans/${planId}/publish`, sectionIds && sectionIds.length ? { section_ids: sectionIds } : undefined, { query: { background: true } }),
    onProgress,
  );
}

/** Takes published results back from families, so marks can be corrected. */
export function unpublishResults(planId: string, reason: string): Promise<{ unpublished: number }> {
  return api.post(`/exams/plans/${planId}/unpublish`, { reason });
}

function save(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadReportCard(planId: string, studentId: string, name: string): Promise<void> {
  const res = await api.get<Response>(`/exams/plans/${planId}/students/${studentId}/report-card.pdf`, undefined, { raw: true });
  save(await res.blob(), `report-card-${name.replace(/\s+/g, "-").toLowerCase()}.pdf`);
}

export async function downloadBoardExport(planId: string, board: "cbse" | "cisce" | "state", format: "csv" | "xlsx" = "csv", onProgress?: OnProgress): Promise<void> {
  await downloadInBackground(
    () => api.get<Accepted<{ rows: number }>>(`/exams/plans/${planId}/export`, { board, format, background: true }),
    `marks-${board}.${format}`,
    onProgress,
  );
}

/** Every report card of one section in one zip, a PDF per pupil, made in the background. */
export async function downloadSectionReportCards(planId: string, sectionId: string, onProgress?: OnProgress): Promise<{ cards: number; file_name?: string }> {
  return downloadInBackground(
    () => api.post<Accepted<{ cards: number; file_name?: string }>>(`/exams/plans/${planId}/report-cards`, undefined, { query: { section_id: sectionId, background: true } }),
    "report-cards.zip",
    onProgress,
  );
}

// Grade scales ------------------------------------------------------------------------------

export type Band = { grade: string; from: number; to: number; remark?: string | null };

export function createScale(body: { school_id?: string | null; name: string; bands: Band[] }): Promise<Scale> {
  return api.post("/exams/scales", body);
}

export function updateScale(id: string, body: { name?: string; bands?: Band[] }): Promise<Scale> {
  return api.patch(`/exams/scales/${id}`, body);
}

export function deleteScale(id: string): Promise<unknown> {
  return api.del(`/exams/scales/${id}`);
}

// Marks sheets as files -----------------------------------------------------------------------

export async function downloadSheet(sheetId: string, format: "xlsx" | "csv", name: string): Promise<void> {
  const res = await api.get<Response>(`/exams/sheets/${sheetId}/download`, { format }, { raw: true });
  save(await res.blob(), `${name}.${format}`);
}

export interface SheetUpload { rows: number; saved: number; errors: { row: number; problem: string }[] }

/** Marks from the filled-in sheet (Excel or CSV), matched by admission number. */
export function uploadSheet(sheetId: string, file: Blob, checkOnly: boolean): Promise<SheetUpload> {
  return api.post(`/exams/sheets/${sheetId}/upload`, file, {
    query: { check_only: checkOnly },
    headers: { "Content-Type": file.type || "application/octet-stream" },
  });
}

// Supplementary exams ---------------------------------------------------------------------------

export interface SupplementaryRow extends StudentResult {
  failed: string[];
  entries: Record<string, SupplementaryEntry>;
}

/** A supplementary mark counts only once someone who didn't enter it approves it. */
export interface SupplementaryEntry {
  marks: string | null;
  max_marks: string;
  absent: boolean;
  status: "entered" | "approved" | string;
}

export async function supplementaryList(planId: string): Promise<SupplementaryRow[]> {
  return items(await api.get(`/exams/plans/${planId}/supplementary`));
}

export function putSupplementary(planId: string, studentId: string, body: { subject: string; marks?: number | null; max_marks: number; absent?: boolean }): Promise<StudentResult & { entry: SupplementaryEntry & { subject: string } }> {
  return api.put(`/exams/plans/${planId}/students/${studentId}/supplementary`, body);
}

export function approveSupplementary(planId: string, studentId: string, subject: string): Promise<StudentResult> {
  return api.post(`/exams/plans/${planId}/students/${studentId}/supplementary/${encodeURIComponent(subject)}/approve`);
}

export async function studentHpc(studentId: string, yearId: string): Promise<HpcEntry[]> {
  return items(await api.get(`/exams/students/${studentId}/hpc`, { year_id: yearId }));
}

export function saveHpc(body: { student_id: string; year_id: string; term: number; goal: HpcGoal; level: HpcLevel; note?: string | null; source?: "teacher" | "peer" }): Promise<{ items: HpcEntry[] }> {
  return api.put("/exams/hpc", { source: "teacher", ...body });
}

/** A parent's or student's own published results. */
export function myResults(): Promise<{ items: unknown[] }> {
  return api.get("/me/results", undefined, { school: false });
}
