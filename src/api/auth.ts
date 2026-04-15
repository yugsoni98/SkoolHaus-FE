import { apiFetch } from "../utils/api";

const BASE_URL = () => (import.meta as any).env.VITE_API_BASE_URL || "";

export interface LoginRequest {
    username: string;
    password: string;
}

export interface LoginUser {
    username: string;
    email: string;
    first_name: string;
    last_name: string;
    role: number;
    institute_id: number;
    academic_year: number;
    login_flag: number;
    id?: string;
    name?: string;
}

export interface Permission {
    module_id: string;
    module_name: string;
    sub_modules: { id: number; name: string }[];
}

export interface LoginResponse {
    token: string;
    message: string;
    user: LoginUser;
    permissions: Permission[];
    acadmic_year_flag: number;
    institute_name: string;
    institute_logo: string;
}

export async function login(req: LoginRequest): Promise<LoginResponse> {
    const res = await fetch(`${BASE_URL()}/auth/login`, {
        method: "POST",
        headers: { "accept": "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(req),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Invalid credentials");
    return data as LoginResponse;
}

export async function logout(token: string): Promise<void> {
    const BASE = BASE_URL();
    if (!BASE || !token) return;
    await fetch(`${BASE}/auth/logout`, {
        method: "POST",
        headers: {
            accept: "application/json",
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ token }),
    });
}

export async function changePassword(oldPassword: string, newPassword: string): Promise<string> {
    const res = await apiFetch(`${BASE_URL()}/auth/change_password`, {
        method: "POST",
        headers: { "accept": "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Password change failed");
    return data?.message || "Password changed successfully";
}
