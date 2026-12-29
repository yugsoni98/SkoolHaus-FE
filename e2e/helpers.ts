import { createHmac } from "node:crypto";
import { expect, type Page } from "@playwright/test";

/** A login from the environment: E2E_<WHO>_LOGIN, _PASSWORD and, with two-step sign-in, _TOTP. */
export function login(who: "OWNER" | "PARENT" | "TEACHER") {
  const user = process.env[`E2E_${who}_LOGIN`];
  const password = process.env[`E2E_${who}_PASSWORD`];
  return user && password ? { user, password, totp: process.env[`E2E_${who}_TOTP`] } : null;
}

function base32(s: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of s.replace(/=+$/, "").toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, "0");
  const out = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(out);
}

/** The current six-digit code for an authenticator secret. */
export function totp(secret: string, at = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const h = createHmac("sha1", base32(secret)).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

/** Errors the page logs, and failed API calls, collected for a test to check at the end. */
export function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/favicon|Download the React DevTools/.test(m.text())) problems.push(`console: ${m.text()}`);
  });
  page.on("response", (r) => {
    if (r.url().includes("/api/v1/") && r.status() >= 500) problems.push(`API ${r.status()}: ${r.request().method()} ${new URL(r.url()).pathname}`);
  });
  return problems;
}

export async function signIn(page: Page, who: { user: string; password: string; totp?: string }): Promise<void> {
  await page.goto("/");
  await page.locator("#username").fill(who.user);
  await page.locator("#password").fill(who.password);
  await page.getByRole("button", { name: /sign in/i }).click();
  const code = page.locator("#code");
  const org = page.getByText("Choose where to sign in");
  const signedIn = page.locator("header");
  await expect(code.or(org).or(signedIn).first()).toBeVisible({ timeout: 20_000 });
  if (await code.isVisible()) {
    if (!who.totp) throw new Error("This login asks for a two-step code: set E2E_<WHO>_TOTP to its secret");
    await code.fill(totp(who.totp));
    await page.getByRole("button", { name: /verify/i }).click();
  }
  if (await org.isVisible().catch(() => false)) await page.locator("button", { hasText: /./ }).nth(0).click();
  await expect(page.locator("header")).toBeVisible({ timeout: 20_000 });
}

/** Clicks a sidebar item by its label, opening the menu first on a phone. */
export async function openModule(page: Page, label: string): Promise<void> {
  const nav = page.locator("aside nav");
  if (!(await nav.isVisible())) await page.locator("header button").first().click();
  await nav.getByRole("button", { name: label, exact: true }).click();
}
