/**
 * Renders the "this looks like an existing pupil" step in jsdom and checks that it shows the
 * match and its reasons, that Link hands back the pupil, and that "Create anyway" needs a
 * reason of at least 10 characters before it creates.
 *
 *   npx vite build --ssr e2e/emulated/existing-pupil.tsx --outDir e2e/emulated/out-pupil
 *   node e2e/emulated/check-existing-pupil.mjs
 */
import { JSDOM } from "jsdom";

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "http://localhost:3000/", pretendToBeVisual: true });
for (const k of ["window", "document", "navigator", "HTMLElement", "Node", "Event", "MouseEvent", "getComputedStyle"]) {
  Object.defineProperty(globalThis, k, { value: k === "window" ? dom.window : dom.window[k], configurable: true, writable: true });
}
globalThis.IS_REACT_ACT_ENVIRONMENT = false;
const { mount, readMatches } = await import("./out-pupil/existing-pupil.mjs");
const fail = (m) => { console.error(`FAIL: ${m}`); process.exit(1); };
const tick = () => new Promise((r) => setTimeout(r, 20));
const button = (label) => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === label);

if (readMatches() !== 1) fail("the refused admission's matches are not read");
const calls = [];
mount(calls);
const text = document.body.textContent;
for (const want of ["Aarav Sharma", "J1/2024/0007", "Left the school on 2026-11-02", "Same name, date of birth and parent phone", "Same PEN"]) {
  if (!text.includes(want)) fail(`the step doesn't show "${want}"`);
}
button("Link").click();
await tick();
if (calls.join() !== "link:s1") fail(`Link gave ${calls.join()}`);
button("Create anyway").click();
await tick();
const area = document.querySelector("textarea");
if (!area) fail("no reason box after Create anyway");
if (!button("Create new record").disabled) fail("a new record can be made without a reason");
const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, "value").set;
setter.call(area, "Twins with the same name");
area.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
await tick();
button("Create new record").click();
await tick();
if (calls.at(-1) !== "create:Twins with the same name") fail(`create gave ${calls.at(-1)}`);
console.log("existing pupil step: ok");
