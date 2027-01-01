/**
 * Background jobs (/api/v1/jobs). Heavy work, such as an invoice run, the timetable
 * solver or working out results, is queued by the API and done by the worker; the screen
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
  error: { code: string; message: string } | null;
  file_url: string | null;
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
 * isn't running) or it isn't done in thirty.
 */
export async function runInBackground<R>(
  start: () => Promise<Accepted<R>>,
  onProgress?: OnProgress,
  opts: { queuedLimitMs?: number; totalLimitMs?: number } = {},
): Promise<R> {
  const { queuedLimitMs = 3 * 60_000, totalLimitMs = 30 * 60_000 } = opts;
  const began = Date.now();
  let job = (await start()).job;
  let wait = 1000;
  for (;;) {
    onProgress?.(job.progress, job.status);
    if (job.status === "done") return job.result as R;
    if (job.status === "failed") {
      throw new ApiError(422, { code: job.error?.code || "job.failed", message: job.error?.message || "This didn't finish. Please try again." });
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
