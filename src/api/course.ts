import { apiFetch } from "../utils/api";

const BASE_URL = () => (import.meta as any).env.VITE_API_BASE_URL || "";

// ── Types ──────────────────────────────────────────────────────────────────

export interface Course {
    id: number;
    name: string;
    academic_year_id: number;
    academic_year_name: string;
    student_count: number;
    section_count: number;
    status: number;
    created_by: string;
    created_at: string;
}

export interface CourseDropdownItem {
    id: number;
    name: string;
}

export interface Section {
    id: number;
    name: string;
    course_id: number;
    course_name: string;
    capacity: number;
    student_count: number;
    academic_year_name: string;
    status: number;
}

export interface SectionDropdownItem {
    id: number;
    name: string;
    course_id: number;
    course_name: string;
    capacity: number;
}

export interface GetCoursesRequest {
    page: number;
    limit: number;
    search?: string;
    status?: number;
}

export interface GetCoursesResponse {
    total: number;
    courses: Course[];
}

export interface AddCourseRequest {
    id: number | null;
    name: string;
    status: number;
}

export interface GetSectionsRequest {
    page: number;
    limit: number;
}

export interface GetSectionsResponse {
    total: number;
    data: Section[];
}

export interface AddSectionRequest {
    id: number | null;
    name: string;
    courses: number[];
    capacity: number;
    status: number;
}

// ── API Functions ──────────────────────────────────────────────────────────

export async function getCourses(req: GetCoursesRequest): Promise<GetCoursesResponse> {
    const res = await apiFetch(`${BASE_URL()}/course/get_course`, {
        method: "POST",
        headers: { accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(req),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to fetch courses");
    return data as GetCoursesResponse;
}

export async function createCourse(req: AddCourseRequest): Promise<string> {
    const res = await apiFetch(`${BASE_URL()}/course/create`, {
        method: "POST",
        headers: { accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(req),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to save course");
    return data?.message || "Course saved successfully";
}

export async function getCourseDropdown(): Promise<CourseDropdownItem[]> {
    const res = await apiFetch(`${BASE_URL()}/course/course_dd`, {
        headers: { accept: "application/json" },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to fetch course dropdown");
    return Array.isArray(data?.courses) ? data.courses : [];
}

export async function getSectionDropdown(course_ids: number[]): Promise<SectionDropdownItem[]> {
    const res = await apiFetch(`${BASE_URL()}/course/section_dd`, {
        method: "POST",
        headers: { accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ course_ids }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to fetch section dropdown");
    return Array.isArray(data?.all_sections) ? data.all_sections : [];
}

export async function getSections(req: GetSectionsRequest): Promise<GetSectionsResponse> {
    const res = await apiFetch(`${BASE_URL()}/course/get_section`, {
        method: "POST",
        headers: { accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(req),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to fetch sections");
    return data as GetSectionsResponse;
}

export async function addSection(req: AddSectionRequest): Promise<string> {
    const res = await apiFetch(`${BASE_URL()}/course/add_section`, {
        method: "POST",
        headers: { accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(req),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to save section");
    return data?.message || "Section saved successfully";
}
