/** Notices, message templates, the delivery log and a person's own inbox. */
import { api, getSchoolId } from "./client";
import { type Accepted, type OnProgress, runInBackground } from "./jobs";

/** "results" is the notice SkoolHaus makes itself when exam results are published. */
export type Audience = "school" | "classes" | "sections" | "staff" | "results";
export type Channel = "push" | "whatsapp" | "sms" | "email";
/** How a notice goes out besides the inbox: app push by default; SMS or WhatsApp reach
 * parents without the app (test mode until the school's accounts are live). */
export type NoticeChannel = "push" | "whatsapp" | "sms";
export type TemplateKey = "absence_alert" | "fee_due" | "fee_overdue" | "payment_receipt" | "notice" | "results_published";

export interface Notice {
  id: string;
  school_id: string;
  title: Record<string, string>;
  body: Record<string, string>;
  audience: Audience;
  class_ids: string[];
  section_ids: string[];
  needs_ack: boolean;
  channels?: NoticeChannel[];
  status: "draft" | "published" | string;
  published_at: string | null;
  read_at?: string | null;
  acked_at?: string | null;
  reached?: number;
  /** Parents without the app reached by SMS or WhatsApp. */
  by_text?: number;
}

export interface Receipts {
  notice_id: string;
  reached: number;
  read: number;
  acknowledged: number;
  needs_ack: boolean;
}

export interface Template {
  id?: string;
  school_id?: string | null;
  key: TemplateKey;
  channel?: Channel | null;
  language: string;
  subject: string | null;
  body: string;
  values: string[];
  dlt_template_id?: string | null;
  sender?: string | null;
  whatsapp_name?: string | null;
  category?: string;
  status?: string;
}

export interface Message {
  id: string;
  key: string;
  student_id: string | null;
  guardian_id: string | null;
  channel: string;
  language: string;
  body: string;
  provider?: string | null;
  /** True when test mode logged it and nothing was sent. */
  test?: boolean;
  /** How many SMS the text takes. */
  parts?: number | null;
  status: "queued" | "sent" | "delivered" | "read" | "failed" | "skipped" | string;
  reason: string | null;
  cost: number;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  created_at: string | null;
}

export interface Usage {
  month: string;
  channels: Record<string, Record<string, number>>;
  cost: number;
  cap: number | null;
  cap_reached: boolean;
}

function school(): string {
  const s = getSchoolId();
  if (!s) throw new Error("Choose a school first");
  return s;
}

function items<T>(r: { items: T[] } | T[]): T[] {
  return Array.isArray(r) ? r : r.items || [];
}

export async function listNotices(): Promise<Notice[]> {
  return items(await api.get("/comms/notices", { school_id: school() }));
}

export function createNotice(body: { title: string; body: string; audience: Audience; class_ids?: string[]; section_ids?: string[]; needs_ack?: boolean; language?: string; channels?: NoticeChannel[] }): Promise<Notice> {
  const lang = body.language || "en";
  return api.post("/comms/notices", {
    school_id: school(),
    title: { [lang]: body.title },
    body: { [lang]: body.body },
    audience: body.audience,
    class_ids: body.class_ids || [],
    section_ids: body.section_ids || [],
    needs_ack: !!body.needs_ack,
    channels: body.channels && body.channels.length ? body.channels : ["push"],
  });
}

/** Changes a draft, or a notice that reached nobody, so it can be published again. */
export function updateNotice(id: string, body: { title?: Record<string, string>; body?: Record<string, string>; audience?: Audience; class_ids?: string[]; section_ids?: string[]; channels?: NoticeChannel[]; needs_ack?: boolean }): Promise<Notice> {
  return api.patch(`/comms/notices/${id}`, body);
}

/** Publishes in the background: reaching a whole school takes a while. */
export function publishNotice(id: string, onProgress?: OnProgress): Promise<Notice> {
  return runInBackground(
    () => api.post<Accepted<Notice>>(`/comms/notices/${id}/publish`, undefined, { query: { background: true } }),
    onProgress,
  );
}

export function noticeReceipts(id: string): Promise<Receipts> {
  return api.get(`/comms/notices/${id}/receipts`);
}

export async function listTemplates(): Promise<{ items: Template[]; built_in: Template[] }> {
  const r = await api.get<{ items: Template[]; built_in: Template[] }>("/comms/templates", { school_id: school() });
  return { items: r.items || [], built_in: r.built_in || [] };
}

export function saveTemplate(body: { key: TemplateKey; channel: Channel; language: string; subject?: string | null; body: string; dlt_template_id?: string | null; sender?: string | null; whatsapp_name?: string | null }): Promise<Template> {
  return api.put("/comms/templates", { school_id: school(), category: "utility", ...body });
}

export function previewTemplate(channel: Channel, body: string, values: Record<string, string>): Promise<{ text: string; values: string[]; missing: string[]; dlt_text: string | null }> {
  return api.post("/comms/templates/preview", { channel, body, values });
}

export async function listMessages(q: { status?: string; student_id?: string; limit?: number } = {}): Promise<Message[]> {
  return items(await api.get("/comms/messages", { school_id: school(), limit: 200, ...q }));
}

export interface Provider { school_id: string; channel: Channel; provider: string; config: Record<string, string>; active: boolean; secret: string | null; webhook_path: string | null }

export async function listProviders(): Promise<{ items: Provider[]; test_mode_allowed: boolean }> {
  const r = await api.get<{ items: Provider[]; test_mode_allowed: boolean }>("/comms/providers", { school_id: school() });
  return { items: r.items || [], test_mode_allowed: !!r.test_mode_allowed };
}

/** Switches a channel to test mode (logs only) or off. Real accounts are set up separately. */
export function setTestMode(channel: "sms" | "whatsapp", on: boolean): Promise<Provider> {
  return api.put("/comms/providers", { school_id: school(), channel, provider: "test", active: on });
}

export function testSend(body: { channel: "sms" | "whatsapp"; to: string; key: TemplateKey; language: string; values: Record<string, string> }): Promise<Message> {
  return api.post("/comms/test-send", { school_id: school(), ...body });
}

export function usage(month?: string): Promise<Usage> {
  return api.get("/comms/usage", { school_id: school(), ...(month ? { month } : {}) });
}

// A person's own notices --------------------------------------------------------------------

export function myNotices(): Promise<{ items: Notice[]; unread: number }> {
  return api.get("/me/notices", undefined, { school: false });
}

export function markNoticeRead(id: string): Promise<unknown> {
  return api.post(`/me/notices/${id}/read`, undefined, { school: false });
}

export function acknowledgeNotice(id: string): Promise<unknown> {
  return api.post(`/me/notices/${id}/acknowledge`, undefined, { school: false });
}

/** The text in the reader's language, or English, or whatever there is. */
export function inLanguage(t: Record<string, string> | null | undefined, lang = "en"): string {
  if (!t) return "";
  return t[lang] || t.en || Object.values(t)[0] || "";
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hour${Math.floor(s / 3600) === 1 ? "" : "s"} ago`;
  const d = Math.floor(s / 86400);
  return d < 7 ? `${d} day${d === 1 ? "" : "s"} ago` : new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
