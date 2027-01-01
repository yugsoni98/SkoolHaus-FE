/**
 * Checks the background job helpers in plain Node (no browser, no backend): work started
 * with background=true is followed at /jobs/{id} until done, a failed job's details reach
 * the screen as a normal API error would, and a job's file is fetched from its own link
 * with the name the server gives.
 *
 *   node e2e/checks/background-jobs.mjs
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

// The API modules import each other without extensions, as Vite allows: bundle them first.
const dir = mkdtempSync(join(tmpdir(), "jobs-check-"));
const out = join(dir, "jobs.mjs");
await build({
  stdin: { contents: 'export * from "./jobs"; export { ApiError, api } from "./client";', resolveDir: new URL("../../src/lib/api/", import.meta.url).pathname, loader: "ts" },
  bundle: true, format: "esm", platform: "neutral", outfile: out, logLevel: "error",
});
const { ApiError, api, fileInBackground, followJob, runInBackground } = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

const job = (status, extra = {}) => ({
  id: "j1", kind: "people.students.export", status, progress: status === "done" ? 100 : 40,
  result: null, error: null, file_url: null, created_at: null, started_at: null, finished_at: null, ...extra,
});
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let calls = [];
let answers = [];
globalThis.fetch = async (url, init = {}) => {
  calls.push(`${init.method || "GET"} ${url}`);
  const next = answers.shift();
  assert.ok(next, `unexpected call ${url}`);
  return next(url);
};

// A file job: queued, running, done; then its file from the starter's link
answers = [
  () => json({ job: job("queued") }, 202),
  () => json(job("running")),
  () => json(job("done", { result: { rows: 3, file_name: "students-2026-27.xlsx" }, file_url: "/api/v1/files/download?t=abc" })),
  () => new Response("sheet-bytes", { headers: { "content-disposition": 'attachment; filename="students-2026-27.xlsx"' } }),
];
const seen = [];
const got = await fileInBackground(
  () => api.get("/people/exports/students", { year_id: "y1", format: "xlsx", background: true }),
  (pct, status) => seen.push(`${status}:${pct}`),
);
assert.equal(got.name, "students-2026-27.xlsx");
assert.equal(await got.blob.text(), "sheet-bytes");
assert.equal(got.result.rows, 3);
assert.match(calls[0], /background=true/);
assert.match(calls[1], /\/api\/v1\/jobs\/j1$/);
assert.match(calls[3], /\/api\/v1\/files\/download\?t=abc$/);
assert.deepEqual(seen, ["queued:40", "running:40", "done:100"]);

// A failed job: its code, message and details arrive as an ApiError
calls = [];
answers = [
  () => json({ job: job("queued") }, 202),
  () => json(job("failed", { error: { code: "timetable.clashes", message: "This timetable has 1 clash to fix first", details: { clashes: [{ kind: "teacher_busy" }] } } })),
];
await assert.rejects(
  runInBackground(() => api.post("/timetable/timetables/t1/publish", undefined, { query: { background: true } })),
  (e) => e instanceof ApiError && e.code === "timetable.clashes" && e.details.clashes.length === 1,
);

// A job that never starts gives up with a clear message
answers = [() => json({ job: job("queued") }, 202), () => json(job("queued"))];
await assert.rejects(
  followJob(() => api.post("/comms/notices/n1/publish"), undefined, { queuedLimitMs: 1 }),
  (e) => e instanceof ApiError && e.code === "job.not_started",
);

console.log("background jobs: ok");
