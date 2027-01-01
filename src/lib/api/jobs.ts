/**
 * Background jobs (/api/v1/jobs). Heavy work, such as an invoice run, the timetable
 * solver, working out or publishing results, an import, or an export file, is queued by
 * the API and done by the worker; the screen
 * that started it follows the job here until it is done. Only the person who started a
 * job can see it.
 */
import { ApiError, api } from "./client";

export type JobStatus = "queued" | "running" | "done" | "failed";

export interface Job<R = unknown> {
  id: string;
  kind: string;
  status: JobStatus;
  progress: number;
  result: R | null;
  error: { code: string; message: string; details?: Record<string, unknown> } | null;
  file_url: string | null;
  /** The file was cleared away after the school's keeping time (Settings, Platform). */
  file_expired?: boolean;
  created_at: string | null;
  started_at: string | null;
  finished_at: string | null;
}

/** What a route answers when it queued the work instead of doing it (202). */
export interface Accepted<R = unknown> {
  job: Job<R>;
}

export type OnProgress = (percent: number, status: JobStatus) => void;

export function getJob<R = unknown>(id: string): Promise<Job<R>> {
  return api.get<Job<R>>(`/jobs/${id}`);
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Start work in the background and wait for it: polls every second at first, then
 * every three, and gives up if nothing has picked it up in three minutes (the worker
 * isn't running) or it isn't done in thirty. Answers the finished job.
 */
export async function followJob<R>(
  start: () => Promise<Accepted<R>>,
  onProgress?: OnProgress,
  opts: { queuedLimitMs?: number; totalLimitMs?: number } = {},
): Promise<Job<R>> {
  const { queuedLimitMs = 3 * 60_000, totalLimitMs = 30 * 60_000 } = opts;
  const began = Date.now();
  let job = (await start()).job;
  let wait = 1000;
  for (;;) {
    onProgress?.(job.progress, job.status);
    if (job.status === "done") return job;
    if (job.status === "failed") {
      throw new ApiError(422, { code: job.error?.code || "job.failed", message: job.error?.message || "This didn't finish. Please try again.", details: job.error?.details || {} });
    }
    const waited = Date.now() - began;
    if (job.status === "queued" && waited > queuedLimitMs) {
      throw new ApiError(503, { code: "job.not_started", message: "This is still waiting to start. The background worker may be stopped; please tell your SkoolHaus contact." });
    }
    if (waited > totalLimitMs) {
      throw new ApiError(504, { code: "job.too_long", message: "This is taking longer than expected. Check again in a few minutes." });
    }
    await sleep(wait);
    wait = Math.min(wait + 500, 3000);
    job = await getJob<R>(job.id);
  }
}

/** Start work in the background, wait for it and answer its result. */
export async function runInBackground<R>(
  start: () => Promise<Accepted<R>>,
  onProgress?: OnProgress,
  opts: { queuedLimitMs?: number; totalLimitMs?: number } = {},
): Promise<R> {
  return (await followJob(start, onProgress, opts)).result as R;
}

/** What a job that makes a file says about it, beside its own figures. */
export interface FileResult { file_name?: string; file_size?: number; rows?: number }

/** The file a finished job made, from the starter's own short-lived link. */
export async function jobFile(job: Job): Promise<{ blob: Blob; name: string | null }> {
  if (job.file_expired) throw new ApiError(410, { code: "file.expired", message: "This file was kept for the school's set number of days and has been cleared away. Please make it again." });
  if (!job.file_url) throw new ApiError(404, { code: "file.not_found", message: "This file is no longer available. Please make it again." });
  const path = job.file_url.replace(/^\/api\/v1/, "");
  const res = await api.get<Response>(path, undefined, { raw: true });
  const cd = res.headers.get("content-disposition") || "";
  const name = /filename="([^"]+)"/.exec(cd)?.[1] || (job.result as FileResult | null)?.file_name || null;
  return { blob: await res.blob(), name };
}

/** Make a file in the background and hand it back with the job's figures. */
export async function fileInBackground<R extends FileResult>(
  start: () => Promise<Accepted<R>>,
  onProgress?: OnProgress,
): Promise<{ blob: Blob; name: string | null; result: R; job: Job<R> }> {
  const job = await followJob(start, onProgress);
  const { blob, name } = await jobFile(job);
  return { blob, name, result: job.result as R, job };
}

/** Save a file to the person's computer under the given name. */
export function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Make a file in the background and save it, keeping the name the server gives. */
export async function downloadInBackground<R extends FileResult>(
  start: () => Promise<Accepted<R>>,
  fallback: string,
  onProgress?: OnProgress,
): Promise<R> {
  const { blob, name, result } = await fileInBackground(start, onProgress);
  saveBlob(blob, name || fallback);
  return result;
}
