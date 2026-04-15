import { apiFetch } from "../utils/api";

const BASE_URL = () => (import.meta as any).env.VITE_API_BASE_URL || "";

// ── Types ──────────────────────────────────────────────────────────────────

export interface Module {
    id: number;
    name: string;
}

export interface SubModule {
    id: number;
    module_id: number;
    name: string;
    module_name: string;
}

export interface Role {
    id: number;
    name: string;
    description: string | null;
    institute_id: number;
    system_role: boolean;
    permission_count: number;
    user_count: number;
    status: number;
}

export interface RolePermissionSubModule {
    id: number;
    name: string;
    selected: boolean;
}

export interface RolePermissionModule {
    module_id: number;
    module_name: string;
    sub_modules: RolePermissionSubModule[];
}

export interface AddInstituteRequest {
    name: string;
    address: string;
    phone_number: string;
    email: string;
    module_ids: number[]; // integer array, NOT csv string
    type: number;         // 0 = school, 1 = college
    prefix?: string;
    logo?: string;        // base64 PNG
    website?: string;
    established_year?: number;
}

export interface AddRoleRequest {
    id: number | null;
    name: string;
    description: string;
    status: number;
    permission: { module_id: number; sub_module_ids: number[] }[];
}

// ── API Functions ──────────────────────────────────────────────────────────

export async function getModules(): Promise<Module[]> {
    const res = await apiFetch(`${BASE_URL()}/institute/get_modules`, {
        headers: { accept: "application/json" },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to fetch modules");
    return Array.isArray(data?.modules) ? data.modules : [];
}

export async function addModule(id: number | null, name: string): Promise<string> {
    const res = await apiFetch(`${BASE_URL()}/institute/add_module`, {
        method: "POST",
        headers: { accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ id, name }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to save module");
    return data?.message || "Module saved successfully";
}

export async function getSubModules(): Promise<SubModule[]> {
    const res = await apiFetch(`${BASE_URL()}/institute/get_sub_modules`, {
        headers: { accept: "application/json" },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to fetch sub-modules");
    return Array.isArray(data?.sub_modules) ? data.sub_modules : [];
}

export async function addSubModule(id: number | null, module_id: number, name: string): Promise<string> {
    const res = await apiFetch(`${BASE_URL()}/institute/add_sub_module`, {
        method: "POST",
        headers: { accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ id, module_id, name }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to save sub-module");
    return data?.message || "Sub-module saved successfully";
}

export async function getRoles(): Promise<Role[]> {
    const res = await apiFetch(`${BASE_URL()}/institute/get_roles`, {
        headers: { accept: "application/json" },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to fetch roles");
    return Array.isArray(data?.roles) ? data.roles : [];
}

export async function addRole(req: AddRoleRequest): Promise<string> {
    const res = await apiFetch(`${BASE_URL()}/institute/add_role`, {
        method: "POST",
        headers: { accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(req),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to save role");
    return data?.message || "Role saved successfully";
}

export async function getRolePermissions(role_id: number | null): Promise<RolePermissionModule[]> {
    const res = await apiFetch(`${BASE_URL()}/institute/get_role_permissions`, {
        method: "POST",
        headers: { accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ role_id }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to fetch role permissions");
    return Array.isArray(data?.all_modules) ? data.all_modules : [];
}

export async function addInstitute(req: AddInstituteRequest): Promise<string> {
    const res = await apiFetch(`${BASE_URL()}/institute/add_institute`, {
        method: "POST",
        headers: { accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(req),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to add institute");
    return data?.message || "Institute added successfully";
}

export interface InstituteData {
    id: number;
    name: string;
    logo: string;
    type: number;
    address: string;
    phone_number: string;
    email: string;
    status: number;
    created_at: string;
    updated_at: string;
    created_by_name?: string;
    updated_by_name?: string;
    website?: string;
    established_year?: number;
    modules?: string[];
}

export async function getInstitutes(): Promise<InstituteData[]> {
    const res = await apiFetch(`${BASE_URL()}/institute/get_institutes`, {
        headers: { accept: "application/json" },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to fetch institutes");
    return Array.isArray(data?.data) ? data.data : [];
}

export async function getInstituteModules(): Promise<RolePermissionModule[]> {
    const res = await apiFetch(`${BASE_URL()}/institute/get_institute_modules`, {
        headers: { accept: "application/json" },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to fetch institute modules");
    return Array.isArray(data?.modules) ? data.modules : [];
}
