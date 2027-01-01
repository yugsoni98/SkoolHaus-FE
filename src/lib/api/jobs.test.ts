import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./client";
import { followJob, jobFile, runInBackground, type Job } from "./jobs";

const job = (over: Partial<Job>): Job => ({
  id: "job-1",
  kind: "fees.invoices.generate",
  status: "queued",
  progress: 0,
  result: null,
  error: null,
  file_url: null,
  created_at: null,
  started_at: null,
  finished_at: null,
  ...over,
});

describe("following background work", () => {
  let answers: Job[];
  beforeEach(() => {
    vi.useFakeTimers();
    answers = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(answers.shift()), { status: 200, headers: { "content-type": "application/json" } })),
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("reports progress and answers the finished result", async () => {
    answers.push(job({ status: "running", progress: 40 }), job({ status: "done", progress: 100, result: { invoices: 12 } }));
    const seen: number[] = [];
    const out = runInBackground(async () => ({ job: job({}) }), (p) => seen.push(p));
    await vi.runAllTimersAsync();
    expect(await out).toEqual({ invoices: 12 });
    expect(seen).toEqual([0, 40, 100]);
  });

  it("passes on why a job failed, with its details", async () => {
    answers.push(job({ status: "failed", error: { code: "exams.incomplete", message: "Sections aren't ready", details: { sections: ["6 A"] } } }));
    const out = followJob(async () => ({ job: job({}) })).catch((e) => e);
    await vi.runAllTimersAsync();
    const err = (await out) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect([err.code, err.message, err.details]).toEqual(["exams.incomplete", "Sections aren't ready", { sections: ["6 A"] }]);
  });

  it("says so when nothing picks the job up", async () => {
    for (let i = 0; i < 100; i++) answers.push(job({ status: "queued" }));
    const out = followJob(async () => ({ job: job({}) }), undefined, { queuedLimitMs: 5_000 }).catch((e) => e);
    await vi.runAllTimersAsync();
    expect(((await out) as ApiError).code).toBe("job.not_started");
  });
});

describe("a job's file", () => {
  it("says when the file was cleared away after its keeping time", async () => {
    const err = (await jobFile(job({ status: "done", file_expired: true })).catch((e) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe("file.expired");
  });
});
