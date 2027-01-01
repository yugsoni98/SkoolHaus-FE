/**
 * Emulated click-through: runs the built app in jsdom against a running backend, signs in
 * and opens every screen in the sidebar (and every tab on it), and reports page errors,
 * 5xx API calls, "Failed to load" messages and screens that throw.
 *
 * Not a real browser: layout, CSS and real input behaviour are not checked.
 *
 *   E2E_API=http://localhost:8000 npx vite build --ssr e2e/emulated/entry.tsx --outDir e2e/emulated/out
 *   E2E_WHO=owner E2E_LOGIN=... E2E_PASSWORD=... E2E_TOTP=... node e2e/emulated/run.mjs
 *   E2E_WHO=parent E2E_TOKEN=<access token> node e2e/emulated/run.mjs   (skips the sign-in form)
 *   E2E_WIZARD=1 ...   walks the year migration wizard and creates the next year instead
 *
 * When a role needs an authenticator and the setup first asks for a code sent to the phone,
 * set E2E_OTP_LOG to the backend's console log: the local fake sender prints codes there.
 */
import { JSDOM } from "jsdom";
import { createHmac } from "node:crypto";

const nativeFetch = globalThis.fetch.bind(globalThis);
const API = process.env.E2E_API || "http://localhost:8000";
const WHO = process.env.E2E_WHO || "owner";
const BROKEN = /Failed to load|Something went wrong|Couldn't load|Failed to fetch/i;
const problems = [];
const seen = new Set();
const note = (where, what) => {
  const key = `${where}|${what}`;
  if (!seen.has(key)) { seen.add(key); problems.push(`${where}: ${what}`); }
};
let where = "start";

const dom = new JSDOM('<!doctype html><html><head></head><body><div id="root"></div></body></html>', {
  url: WHO === "ops" ? "http://localhost:3000/ops" : "http://localhost:3000/",
  pretendToBeVisual: true,
});
const { window } = dom;

// What a browser has and jsdom doesn't
window.matchMedia = (q) => ({ matches: false, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false });
class RO { observe() {} unobserve() {} disconnect() {} }
window.ResizeObserver = RO;
window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
window.HTMLElement.prototype.scrollIntoView = function () {};
window.HTMLElement.prototype.hasPointerCapture = () => false;
window.HTMLElement.prototype.releasePointerCapture = () => {};
window.scrollTo = () => {};
window.URL.createObjectURL = () => "blob:emulated";
window.URL.revokeObjectURL = () => {};

// Calls go to the backend; a refresh with E2E_TOKEN set answers with that token
const jar = new Map();
window.fetch = async (input, init = {}) => {
  let url = typeof input === "string" ? input : input.url;
  if (url.startsWith("/")) url = new URL(url, "http://localhost:3000").href;
  if (process.env.E2E_TOKEN && url.endsWith("/auth/refresh")) {
    return new Response(JSON.stringify({ status: "signed_in", access_token: process.env.E2E_TOKEN, expires_in: 900 }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  if (url.startsWith("http://localhost:3000/brand/") || url.startsWith("blob:")) return new Response("", { status: 200 });
  // A small cookie jar, so the refresh cookie set at sign-in comes back as a browser would
  const headers = new Headers(init.headers || {});
  headers.set("Origin", "http://localhost:3000"); // a browser sends this on calls to the API
  if (jar.size) headers.set("Cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
  const res = await nativeFetch(url, { method: init.method, headers, body: init.body, signal: init.signal });
  for (const c of res.headers.getSetCookie?.() || []) {
    const [pair] = c.split(";");
    const at = pair.indexOf("=");
    if (/max-age=0/i.test(c)) jar.delete(pair.slice(0, at));
    else jar.set(pair.slice(0, at), pair.slice(at + 1));
  }
  if (res.status >= 500) note(where, `API ${res.status} ${init.method || "GET"} ${new URL(url).pathname}`);
  else if (res.status >= 400 && process.env.E2E_SHOW_4XX) note(where, `API ${res.status} ${init.method || "GET"} ${new URL(url).pathname}`);
  return res;
};
window.Response = Response;
window.Headers = Headers;
window.Request = Request;

for (const k of ["window", "document", "navigator", "localStorage", "sessionStorage", "location", "history", "HTMLElement", "HTMLInputElement", "Node", "Element", "Event", "CustomEvent", "KeyboardEvent", "MouseEvent", "PointerEvent", "FocusEvent", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "matchMedia", "ResizeObserver", "IntersectionObserver", "MutationObserver", "DocumentFragment", "SVGElement", "FileReader", "Blob", "File", "FormData", "DOMParser", "NodeFilter", "fetch"]) {
  if (window[k] !== undefined) Object.defineProperty(globalThis, k, { value: window[k], configurable: true, writable: true });
}
globalThis.PointerEvent ||= window.MouseEvent;
window.PointerEvent ||= window.MouseEvent;
globalThis.IS_REACT_ACT_ENVIRONMENT = false;

const origError = console.error;
console.error = (...a) => {
  const msg = a.map(String).join(" ");
  if (/Warning: |not wrapped in act|useLayoutEffect/.test(msg)) return;
  note(where, `console.error ${msg.slice(0, 220)}`);
};
window.addEventListener("error", (e) => note(where, `page error ${e.message}`));
process.on("unhandledRejection", (e) => note(where, `unhandled ${e?.message || e}`));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const doc = window.document;
const text = (el) => (el.textContent || "").replace(/\s+/g, " ").trim();

async function until(fn, ms = 15000, what = "something") {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = fn();
    if (v) return v;
    await sleep(100);
  }
  throw new Error(`timed out waiting for ${what}; the page reads: ${text(doc.body).slice(0, 300)}`);
}

function type(el, value) {
  const proto = el instanceof window.HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
  el.dispatchEvent(new window.Event("input", { bubbles: true }));
}

function press(el) {
  for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup"]) el.dispatchEvent(new window.MouseEvent(t, { bubbles: true, cancelable: true, button: 0 }));
  el.click();
}

/** Waits until no calls have been in flight for a moment. */
let inflight = 0;
const wrapped = window.fetch;
window.fetch = globalThis.fetch = async (...a) => { inflight++; try { return await wrapped(...a); } finally { inflight--; } };
async function settle() {
  let quiet = 0;
  for (let i = 0; i < 200 && quiet < 6; i++) { await sleep(100); quiet = inflight ? 0 : quiet + 1; }
}

function totp(secret) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of secret.toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const ctr = Buffer.alloc(8);
  ctr.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac("sha1", key).update(ctr).digest();
  const o = h[h.length - 1] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, "0");
}

const shown = new WeakSet();
function checkScreen(label) {
  const main = doc.querySelector("main");
  if (!main) { note(label, "the screen went blank (no main area)"); return; }
  const t = text(main);
  if (!t) note(label, "the main area is empty");
  const bad = t.match(BROKEN);
  if (bad) note(label, `shows "${t.slice(Math.max(0, bad.index - 40), bad.index + 60)}"`);
  if (/ClassHive/i.test(text(doc.body))) note(label, "still shows the old name ClassHive");
  if (/under development/i.test(t)) note(label, "still a placeholder screen");
  for (const toast of doc.querySelectorAll("[data-sonner-toast][data-type='error']")) {
    if (shown.has(toast)) continue;
    shown.add(toast);
    note(label, `error toast "${text(toast)}"`);
  }
}

const { mount } = await import("./out/entry.mjs");
mount();
await settle();

if (WHO === "ops") {
  // The SkoolHaus team console: sign in, onboard a school, switch a module, pause and reopen
  where = "ops sign-in";
  const byText = (t, root = doc) => [...root.querySelectorAll("button")].find((b) => text(b) === t);
  type(await until(() => doc.querySelector("#ops-email"), 15000, "the team sign-in"), process.env.E2E_LOGIN);
  type(doc.querySelector("#ops-password"), process.env.E2E_PASSWORD);
  type(doc.querySelector("#ops-code"), totp(process.env.E2E_TOTP || ""));
  press(byText("Sign in"));
  await until(() => /SkoolHaus team console/.test(text(doc.body)), 15000, "the console");
  await settle();
  where = "ops onboard";
  press(byText("Onboard"));
  const name = `Emulated Vidya ${Date.now() % 100000}`;
  type(await until(() => doc.querySelector("#ob-name"), 5000, "the onboarding form"), name);
  type(doc.querySelector("[aria-label='School 1 name']"), `${name}, Kota`);
  type(doc.querySelector("[aria-label='School 1 code']"), "K1");
  type(doc.querySelector("[aria-label='Owner first name']"), "Meera");
  type(doc.querySelector("[aria-label='Owner phone']"), `98${String(Date.now()).slice(-8)}`);
  press(byText("Onboard and send the owner's invite"));
  await until(() => /Schools and modules/.test(text(doc.body)), 15000, "the new organisation");
  await settle();
  if (!text(doc.body).includes(name)) note(where, "the new organisation isn't shown");
  where = "ops module switch";
  const sw = doc.querySelector("main [role=switch]");
  const was = sw.getAttribute("aria-checked");
  press(sw);
  await settle();
  if (doc.querySelector("main [role=switch]").getAttribute("aria-checked") === was) note(where, "the module switch didn't change");
  where = "ops pause";
  press(byText("Pause"));
  type(await until(() => doc.querySelector("#move-reason"), 5000, "the pause form"), "Emulated run: checking pause and reopen");
  press(byText("Pause and sign everyone out"));
  await until(() => byText("Reopen"), 10000, "the paused organisation");
  press(byText("Reopen"));
  type(await until(() => doc.querySelector("#move-reason"), 5000, "the reopen form"), "Emulated run: reopening after the check");
  press([...doc.querySelectorAll("[role=dialog] button[type=submit]")][0]);
  await until(() => byText("Pause"), 10000, "the reopened organisation");
  await settle();
  const log = text(doc.body);
  for (const a of ["Onboarded", "Paused", "Reopened"]) if (!log.includes(a)) note("ops log", `no "${a}" entry`);
  where = "ops sign-in activity";
  const activity = [...doc.querySelectorAll("[role=tab]")].find((t) => text(t) === "Sign-in activity");
  if (!activity) note(where, "no Sign-in activity tab");
  else {
    press(activity);
    await until(() => /Sign-in activity outside the schools/.test(text(doc.body)), 10000, "the sign-in activity");
    await settle();
    if (BROKEN.test(text(doc.querySelector("[role=tabpanel]") || doc.body))) note(where, "shows an error");
  }
  where = "ops failed jobs";
  press([...doc.querySelectorAll("main [role=tab]")].find((t) => text(t) === "Failed jobs"));
  await until(() => /Jobs that failed every retry/.test(text(doc.body)), 10000, "the failed jobs tab");
  await until(() => !doc.querySelector("main .animate-pulse"), 10000, "the failed jobs list");
  if (/Couldn't load failed jobs/.test(text(doc.body))) note(where, "the list didn't load");
  console.log(`[ops] onboarded "${name}", switched a module, paused and reopened it, read the sign-in activity, opened failed jobs`);
  console.log(problems.length ? `[ops] ${problems.length} problems:\n  - ${problems.join("\n  - ")}` : `[ops] no problems found`);
  process.exit(problems.length ? 1 : 0);
}

if (!process.env.E2E_TOKEN) {
  where = "sign-in";
  const user = await until(() => doc.querySelector("#username"), 15000, "the sign-in form");
  if (!/Powered by SkoolHaus/.test(doc.body.innerHTML)) note("sign-in", "no Powered by SkoolHaus mark");
  type(user, process.env.E2E_LOGIN);
  type(doc.querySelector("#password"), process.env.E2E_PASSWORD);
  press([...doc.querySelectorAll("button[type=submit]")][0]);
  const orgButton = () => [...doc.querySelectorAll("button")].find((b) => b.closest("form") && /Choose where/.test(text(b.closest("form"))) && b.type === "button");
  let step = await until(() => doc.querySelector("#code") || doc.querySelector("header") || doc.querySelector("[data-testid=totp-secret]") || doc.querySelector("[data-testid=setup-verify]") || orgButton(), 20000, "the code step or the app");
  if (step.tagName === "BUTTON") {
    // More than one organisation: take the one named in E2E_ORG, else the last
    const all = [...step.closest("form").querySelectorAll("button[type=button]")];
    press(all.find((b) => process.env.E2E_ORG && text(b).includes(process.env.E2E_ORG)) || all[all.length - 1]);
    step = await until(() => doc.querySelector("#code") || doc.querySelector("header") || doc.querySelector("[data-testid=totp-secret]") || doc.querySelector("[data-testid=setup-verify]"), 20000, "the code step or the app");
  }
  if (step.id === "code") {
    type(step, totp(process.env.E2E_TOTP || ""));
    press([...doc.querySelectorAll("button[type=submit]")][0]);
  }
}

// A role that needs an authenticator app and has none: go through the setup screen
const wizard = () => /Academic Year Setup/.test(text(doc.body)) && doc.body;
let secretEl = await until(() => doc.querySelector("[data-testid=totp-secret]") || doc.querySelector("[data-testid=setup-verify]") || doc.querySelector("aside nav") || wizard(), 30000, "the app or the setup");
if (secretEl.dataset?.testid === "setup-verify") {
  // A password-only sign-in proves the phone or email before adding an authenticator
  where = "authenticator setup check";
  const byText = (t) => [...doc.querySelectorAll("button")].find((b) => text(b) === t);
  if (!process.env.E2E_OTP_LOG) {
    note(where, "the setup asks for a code sent to the phone; set E2E_OTP_LOG to the backend's log");
    console.log(`[${WHO}] ${problems.length} problems:\n  - ${problems.join("\n  - ")}`);
    process.exit(1);
  }
  const fs = await import("node:fs");
  const before = fs.readFileSync(process.env.E2E_OTP_LOG, "utf8").length;
  press(await until(() => { const b = byText("Send the code"); return b && !b.disabled && b; }, 5000, "the send button"));
  const code = await until(() => {
    const m = [...fs.readFileSync(process.env.E2E_OTP_LOG, "utf8").slice(before).matchAll(/mfa_setup code for [^:]+: (\d{6})/g)];
    return m.length ? m[m.length - 1][1] : null;
  }, 10000, "the code in the backend log");
  if (!/We sent a one-time code to/.test(text(doc.body))) note(where, "doesn't say where the code went");
  type(await until(() => doc.querySelector("#setup-verify-code"), 5000, "the code box"), code);
  press(await until(() => { const b = byText("Check code"); return b && !b.disabled && b; }, 5000, "the check button"));
  secretEl = await until(() => doc.querySelector("[data-testid=totp-secret]"), 10000, "the authenticator key after the check");
  console.log(`[${WHO}] phone code checked before the authenticator setup`);
}
if (secretEl.dataset?.testid === "totp-secret") {
  where = "authenticator setup";
  if (!doc.querySelector("svg[aria-label='QR code for your authenticator app'] path")) note(where, "no QR code drawn");
  const secret = text(secretEl).replace(/\s+/g, "");
  const byText = (t) => [...doc.querySelectorAll("button")].find((b) => text(b) === t);
  press(byText("I've added it"));
  const box = await until(() => doc.querySelector("#totp-code"), 5000, "the code box");
  type(box, totp(secret));
  press(await until(() => { const b = byText("Check code"); return b && !b.disabled && b; }, 5000, "the check button"));
  const codes = await until(() => doc.querySelector("[data-testid=backup-codes]"), 10000, "the backup codes");
  console.log(`[${WHO}] authenticator set up; ${codes.querySelectorAll("code").length} backup codes shown`);
  press(doc.querySelector("#codes-saved"));
  press(await until(() => { const b = byText("Continue"); return b && !b.disabled && b; }, 5000, "the continue button"));
  if (process.env.E2E_SECRET_OUT) (await import("node:fs")).writeFileSync(process.env.E2E_SECRET_OUT, secret);
}
const landed = await until(() => doc.querySelector("aside nav") || (wizard() && "wizard"), 30000, "the app after sign-in");
if (landed === "wizard") {
  // A new school: the first screen is the academic year wizard, as it should be
  console.log(`[${WHO}] signed in; the academic year setup opened first (new school)`);
  console.log(problems.length ? `[${WHO}] ${problems.length} problems:\n  - ${problems.join("\n  - ")}` : `[${WHO}] no problems found`);
  process.exit(problems.length ? 1 : 0);
}
await settle();
where = "dashboard";
checkScreen("Dashboard");
if (process.env.E2E_PRINT_DASHBOARD) console.log(`[${WHO}] dashboard reads: ${text(doc.querySelector("main") || doc.body).slice(0, 1200)}`);
const schoolName = text(doc.querySelector("header") || doc.body).slice(0, 80);
console.log(`[${WHO}] signed in; header reads "${schoolName}"`);

if (process.env.E2E_WIZARD) {
  // The year migration wizard against the real API: each step shows the server's dry run,
  // then Create rolls the year over and promotes. Expects a school whose last class has no
  // next class yet (its students wait unplaced) and a year that runs past today (early run).
  const byText = (t) => [...doc.querySelectorAll("button")].find((b) => text(b) === t && !b.disabled);
  where = "year wizard";
  press([...doc.querySelectorAll("aside nav button")].find((b) => text(b) === "Academic Year"));
  await settle();
  press(await until(() => byText("Start Migration"), 10000, "the Start Migration button"));
  await until(() => doc.querySelector("#yearName")?.value, 15000, "the new year's name from the dry run");
  const next = async (what) => { press(await until(() => byText("Next"), 15000, `Next (${what})`)); await settle(); };
  await next("year");
  if (!/Class 5/.test(text(doc.body))) note(where, "the base year's classes aren't listed");
  await next("classes");
  const reason = await until(() => doc.querySelector("input[placeholder^='e.g., Board results']"), 15000, "the early-run reason");
  type(reason, "Emulated run: results are out early");
  await settle();
  const step3 = text(doc.body);
  if (!/Promotion Map/.test(step3)) note(where, "no promotion map");
  if (!/No class yet/.test(step3)) note(where, "the class with no next class isn't shown as unplaced");
  if (/Alice Johnson|Carol Davis/.test(step3)) note(where, "still shows sample students");
  await next("promotion");
  await next("subjects");
  await next("timetable");
  press(await until(() => byText("Create Academic Year"), 15000, "the Create button"));
  await until(() => /Academic Year Created!/.test(text(doc.body)), 20000, "the success message");
  const said = text(doc.body).match(/\d{4}-\d{2}: [^.]*\./)?.[0] || "";
  console.log(`[${WHO}] wizard: ${said}`);
  if (!/promoted/.test(said)) note(where, "the success message has no real counts");
  console.log(problems.length ? `[${WHO}] ${problems.length} problems:\n  - ${problems.join("\n  - ")}` : `[${WHO}] no problems found`);
  process.exit(problems.length ? 1 : 0);
}

const labels = [...doc.querySelectorAll("aside nav button")].map(text).filter(Boolean);
console.log(`[${WHO}] ${labels.length} screens: ${labels.join(", ")}`);
let opened = 0;
for (const label of labels) {
  where = label;
  const btn = [...doc.querySelectorAll("aside nav button")].find((b) => text(b) === label);
  if (!btn) { note(label, "sidebar button vanished"); continue; }
  press(btn);
  await settle();
  checkScreen(label);
  opened++;
  // Every tab on the screen
  const tabs = [...doc.querySelectorAll("main [role=tab]")].map(text);
  for (const tab of tabs.slice(1)) {
    where = `${label} > ${tab}`;
    const t = [...doc.querySelectorAll("main [role=tab]")].find((x) => text(x) === tab);
    if (!t) continue;
    press(t);
    await settle();
    checkScreen(where);
    opened++;
  }
}
// The audit log: an entry opens its detail drawer
if (labels.includes("Audit Log")) {
  where = "Audit Log > entry";
  press([...doc.querySelectorAll("aside nav button")].find((b) => text(b) === "Audit Log"));
  await settle();
  const row = doc.querySelector("main tbody tr.cursor-pointer");
  if (!row) note(where, "no entries to open");
  else {
    press(row);
    await until(() => doc.querySelector("[role=dialog][aria-label='Audit entry']"), 5000, "the entry's details");
    if (!/What changed/.test(text(doc.querySelector("[role=dialog][aria-label='Audit entry']")))) note(where, "the details don't show what changed");
    opened++;
  }
}
// Settings: change one number, save, then put it back as it was
if (labels.includes("Settings")) {
  where = "Settings > save";
  press([...doc.querySelectorAll("aside nav button")].find((b) => text(b) === "Settings"));
  await settle();
  const form = await until(() => doc.querySelector("main [data-testid^='settings-']:not([data-testid='settings-save'])"), 10000, "a settings tab").catch(() => null);
  const saveBtn = () => doc.querySelector("main [data-testid=settings-save]");
  if (!form) note(where, "the Settings screen shows no settings");
  else if (!saveBtn()) {
    if (WHO === "owner") note(where, "the owner can't save settings");
  } else {
    const row = [...form.querySelectorAll("[data-setting]")].find((r) => { const i = r.querySelector("input[type=number]"); return i && !i.disabled && i.value !== ""; });
    if (!row) note(where, "no number setting to change");
    else {
      const name = row.dataset.setting;
      const box = () => doc.querySelector(`main [data-setting='${name}'] input[type=number]`);
      const badge = () => text(doc.querySelector(`main [data-setting='${name}'] .text-xs`) || doc.body);
      const old = box().value;
      const wasOwn = /Set for this school|Set for the organisation/.test(badge());
      const max = box().max === "" ? Infinity : Number(box().max);
      const next = String(Number(old) + (Number(old) + 1 > max ? -1 : 1));
      const saveAndWait = async (what) => {
        press(await until(() => { const b = saveBtn(); return b && !b.disabled && b; }, 5000, `the save button (${what})`));
        await until(() => doc.querySelector("main [data-testid=settings-saved]") || doc.querySelector("main [role=alert]"), 10000, `the save to finish (${what})`);
        await settle();
        const err = doc.querySelector("main [role=alert]");
        if (err) note(where, `saving ${name} (${what}) failed: ${text(err)}`);
        return !err;
      };
      type(box(), next);
      if (await saveAndWait("change")) {
        if (box().value !== next) note(where, `${name} shows ${box().value} after saving ${next}`);
        if (!/Set for this school|Set for the organisation/.test(badge())) note(where, `${name} isn't shown as set after saving`);
        // Put it back: clear it if it wasn't set here before, else type the old value
        if (wasOwn) type(box(), old);
        else press([...doc.querySelectorAll(`main [data-setting='${name}'] button`)].find((b) => /organisation's value|default/.test(text(b))));
        if (await saveAndWait("put back") && box().value !== old) note(where, `${name} shows ${box().value} after putting back ${old}`);
        console.log(`[${WHO}] settings: changed ${name} from ${old} to ${next}, saved, and put it back`);
        // A value out of range is shown under its own box and not saved
        if (max !== Infinity) {
          type(box(), String(max + 1));
          press(await until(() => { const b = saveBtn(); return b && !b.disabled && b; }, 5000, "the save button (too big)"));
          await settle();
          const err = doc.querySelector(`main [data-setting='${name}'] [data-testid=setting-error]`);
          if (!err) note(where, `${name} above its largest value shows no error under it`);
          press([...doc.querySelectorAll("main button")].find((b) => text(b) === "Discard"));
          await settle();
          if (box().value !== old) note(where, `Discard didn't bring ${name} back to ${old}`);
        }
      }
      opened++;
    }
  }
}

// Compliance: a deletion request's plan opens with what goes and what stays, and a paper
// consent form opens with its scan or where-kept field (when the school has them)
if (labels.includes("Compliance")) {
  const tab = async (name) => {
    press([...doc.querySelectorAll("aside nav button")].find((b) => text(b) === "Compliance"));
    await settle();
    const t = [...doc.querySelectorAll("main [role=tab]")].find((x) => text(x) === name);
    if (t) { press(t); await settle(); }
    return !!t;
  };
  const button = (t) => [...doc.querySelectorAll("main button")].find((b) => text(b) === t && !b.disabled);
  where = "Compliance > deletion plan";
  if (await tab("Data Requests")) {
    if (!/Legal holds/.test(text(doc.body))) note(where, "no legal holds card");
    const view = button("View Plan") || button("Make Plan");
    if (view) {
      press(view);
      const d = await until(() => doc.querySelector("[role=dialog]"), 8000, "the plan");
      await until(() => /What goes/.test(text(d)), 8000, "the plan's contents");
      if (!/What stays, and why/.test(text(d))) note(where, "the plan doesn't say what stays");
      if (!/Approve and Erase/.test(text(d))) note(where, "no approve button");
      d.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await settle();
      opened++;
    }
  }
  where = "Compliance > paper consent";
  if (await tab("Consents")) {
    const rec = button("Record Paper Form");
    if (rec) {
      press(rec);
      const d = await until(() => doc.querySelector("[role=dialog]"), 8000, "the paper form dialog");
      if (!/where the paper is kept/.test(text(d))) note(where, "no where-kept field");
      if (!d.querySelector("input[type=file]")) note(where, "no scan upload");
      d.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await settle();
      opened++;
    }
    if (/Paper, no proof/.test(text(doc.body))) console.log(`[${WHO}] some paper consents have no proof`);
  }
}
console.log(`[${WHO}] opened ${opened} screens and tabs`);
console.log(problems.length ? `[${WHO}] ${problems.length} problems:\n  - ${problems.join("\n  - ")}` : `[${WHO}] no problems found`);
console.error = origError;
process.exit(problems.length ? 1 : 0);
