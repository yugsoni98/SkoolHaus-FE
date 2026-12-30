/** The staff dashboard: real figures for the school in the header, from /me/dashboard. */
import { api } from "./client";

export interface DashboardSummary {
  school_id: string;
  date: string;
  /** The modules switched on for this school, core ones included. */
  modules: string[];
  year: { id: string; name: string } | null;
  /** Missing when this person may not read pupils here. */
  students?:
    | { scope: "school"; enrolled: number; joined_this_month: number }
    | { scope: "my_sections"; enrolled: number; sections: number };
  staff?: { active: number; joined_this_month: number };
  classes?: { classes: number; sections: number };
  /** Paise. Missing when fees are off or this person can't read fee reports. */
  fees?: { collected_this_month: number; collected_last_month: number };
  pending: { key: PendingKey; count: number; module: string }[];
  events?: { kind: string; title: Record<string, string>; from: string; to: string }[];
}

export type PendingKey = "leave" | "applications" | "mark_sheets" | "concessions" | "fee_structures" | "data_requests";

export function dashboardSummary(): Promise<DashboardSummary> {
  return api.get<DashboardSummary>("/me/dashboard");
}
