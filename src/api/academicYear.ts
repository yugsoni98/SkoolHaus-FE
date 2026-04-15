import { apiFetch } from "../utils/api";

const BASE_URL = () => (import.meta as any).env.VITE_API_BASE_URL || "";

// ── Types ──────────────────────────────────────────────────────────────────

export interface AcademicYear {
    id: number;
    name: string;
    start_date: string;
    end_date: string;
    duration_in_days: number;
    status: number;
    created_by_name: string;
    updated_by_name: string;
}

export interface AcademicYearsResponse {
    message: string;
    current_academic_year: number;
    data: AcademicYear[];
}

export interface AddAcademicYearRequest {
    id: number | null;
    start_date: string;
    end_date: string;
    status: number; // 1=active, 2=planned, 0=delete
}

export interface AddAcademicYearResponse {
    message: string;
    data: { id: number; name: string };
}

// ── API Functions ──────────────────────────────────────────────────────────

export async function getAcademicYears(): Promise<AcademicYearsResponse> {
    const res = await apiFetch(`${BASE_URL()}/academic_year/get_acadmic_year`, {
        headers: { accept: "application/json" },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to fetch academic years");
    return data as AcademicYearsResponse;
}

export async function addAcademicYear(req: AddAcademicYearRequest): Promise<AddAcademicYearResponse> {
    const res = await apiFetch(`${BASE_URL()}/academic_year/add_academic_year`, {
        method: "POST",
        headers: { accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(req),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to save academic year");
    return data as AddAcademicYearResponse;
}

export async function setCurrentAcademicYear(id: number): Promise<string> {
    const res = await apiFetch(`${BASE_URL()}/academic_year/set_current_academic_year`, {
        method: "POST",
        headers: { accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to set current academic year");
    return data?.message || "Academic year set successfully";
}
