import { apiFetch } from "../utils/api";

const BASE_URL = () => (import.meta as any).env.VITE_API_BASE_URL || "";

// ── Types ──────────────────────────────────────────────────────────────────

/** 
 * subject_type values (from API docs):
 * 0 = Mandatory (entire course, all sections, section_id=0)
 * 1 = Mandatory course-level (same as 0)
 * 2 = Optional (specific sections only)
 * 3 = Elective (specific sections only)
 */
export type SubjectType = 0 | 1 | 2 | 3;

export interface SubjectCourseEntry {
    course_id: number;
    /** For mandatory: empty array []. For optional/elective: array of section IDs [1, 2] */
    sections: number[];
}

export interface AddSubjectsRequest {
    name: string;
    code: string;
    subject_type: SubjectType;
    course: SubjectCourseEntry[];
}

// ── API Functions ──────────────────────────────────────────────────────────

export async function addSubjects(req: AddSubjectsRequest): Promise<string> {
    const res = await apiFetch(`${BASE_URL()}/subject/add_subjects/`, {
        method: "POST",
        headers: { accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(req),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to add subject");
    return data?.message || "Subject added successfully";
}
