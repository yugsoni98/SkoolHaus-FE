/**
 * Module settings: what each module lets a school or the organisation change, and the
 * values in force. The form is drawn from /platform/settings/schema, so a setting added
 * to a module on the backend shows up here without more work.
 */
import { ApiError, api } from "./client";

export type SettingType = "boolean" | "integer" | "number" | "text" | "time" | "choice" | "list" | "map" | "json";

export interface SettingField {
  key: string;
  label: string;
  help: string;
  unit: string | null;
  type: SettingType;
  default: unknown;
  nullable: boolean;
  minimum?: number;
  maximum?: number;
  max_length?: number;
  pattern?: string;
  choices?: string[];
  choice_labels?: Record<string, string>;
  value_type?: "integer" | "number" | "string" | "boolean";
}

export interface SettingsModule {
  key: string;
  name: Record<string, string>;
  kind: string;
  fields: SettingField[];
}

export type Source = "school" | "organisation" | "default";
export type SettingValues = Record<string, Record<string, { value: unknown; source: Source }>>;

/** null is the organisation level; otherwise a school id. */
export type Level = string | null;

export async function settingsSchema(): Promise<SettingsModule[]> {
  return (await api.get<{ modules: SettingsModule[] }>("/platform/settings/schema", undefined, { school: false })).modules || [];
}

export async function settingValues(level: Level): Promise<SettingValues> {
  const r = await api.get<{ modules: SettingValues }>(
    "/platform/settings",
    level ? { school_id: level } : undefined,
    level ? { school: level } : { school: false },
  );
  return r.modules || {};
}

/** Saves several settings of one module at one level together; null clears a value. */
export async function saveSettings(module: string, level: Level, values: Record<string, unknown>): Promise<Record<string, unknown>> {
  const r = await api.put<{ values: Record<string, unknown> }>(
    `/platform/settings/${encodeURIComponent(module)}`,
    { values, school_id: level },
    level ? { school: level } : { school: false },
  );
  return r.values || {};
}

/** The error messages of a refused save, by setting ("" for a rule across settings). */
export function fieldErrors(err: unknown): Record<string, string[]> {
  if (!(err instanceof ApiError)) return {};
  const fields = err.details?.fields;
  if (!fields || typeof fields !== "object") return {};
  const out: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(fields as Record<string, unknown>)) {
    out[k] = Array.isArray(v) ? v.map(String) : [String(v)];
  }
  return out;
}

/** What the box shows for a value. Lists are one per line; maps and others are JSON. */
export function toText(field: SettingField, value: unknown): string {
  if (value === null || value === undefined) return "";
  if (field.type === "list") return Array.isArray(value) ? value.join("\n") : "";
  if (field.type === "json" || field.type === "map") return JSON.stringify(value, null, 2);
  return String(value);
}

/**
 * The value to send for what was typed, or an error to show under the box. The backend
 * checks again; this only catches what would plainly be refused.
 */
export function fromText(field: SettingField, text: string): { value?: unknown; error?: string } {
  const t = text.trim();
  if (t === "" && field.type !== "text" && field.type !== "list") {
    return field.nullable ? { value: null } : { error: "This can't be blank" };
  }
  switch (field.type) {
    case "integer":
    case "number": {
      const n = Number(t);
      if (!Number.isFinite(n) || (field.type === "integer" && !Number.isInteger(n))) return { error: field.type === "integer" ? "Give a whole number" : "Give a number" };
      if (field.minimum !== undefined && n < field.minimum) return { error: `Give ${field.minimum} or more` };
      if (field.maximum !== undefined && n > field.maximum) return { error: `Give ${field.maximum} or less` };
      return { value: n };
    }
    case "time":
      return /^\d{2}:\d{2}$/.test(t) ? { value: t } : { error: "Give a time as HH:MM" };
    case "text":
      if (t === "" && field.nullable) return { value: null };
      if (field.max_length !== undefined && t.length > field.max_length) return { error: `Use at most ${field.max_length} characters` };
      return { value: t };
    case "list":
      return { value: t.split(/[\n,]/).map((x) => x.trim()).filter(Boolean) };
    case "map":
    case "json":
      try {
        return { value: JSON.parse(t) };
      } catch {
        return { error: "This isn't valid. Keep the braces, quotes and commas as shown." };
      }
    default:
      return { value: t };
  }
}

/** Two values are the same setting (so nothing needs saving). */
export function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}
