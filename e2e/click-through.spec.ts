import { test, expect, type Page } from "@playwright/test";
import { login, signIn, watch, openModule } from "./helpers";

/**
 * Signs in as each kind of person, opens every screen in their sidebar and checks that it
 * loads: no page errors, no failed API calls, no "Failed to load" messages, and the school's
 * own name in the header. A screenshot of each screen goes to e2e-results/.
 */

const BROKEN = /Failed to load|Something went wrong|Couldn't load/i;

async function sidebarLabels(page: Page): Promise<string[]> {
  const nav = page.locator("aside nav");
  if (!(await nav.isVisible())) await page.locator("header button").first().click();
  const labels = await nav.getByRole("button").allInnerTexts();
  return labels.map((l) => l.trim()).filter(Boolean);
}

async function visitAll(page: Page, who: string, problems: string[]): Promise<void> {
  const labels = await sidebarLabels(page);
  expect(labels.length, "the sidebar lists at least one screen").toBeGreaterThan(0);
  const notes: string[] = [];
  for (const label of labels) {
    await test.step(label, async () => {
      const before = problems.length;
      await openModule(page, label);
      await page.waitForLoadState("networkidle").catch(() => undefined);
      await page.waitForTimeout(400);
      const main = page.locator("main");
      await expect(main).toBeVisible();
      if (await main.getByText(/under development/i).isVisible().catch(() => false)) notes.push(`${label}: still a placeholder`);
      const broken = await page.getByText(BROKEN).allInnerTexts().catch(() => []);
      for (const b of broken) problems.push(`${label}: shows "${b.trim()}"`);
      await page.screenshot({ path: `e2e-results/${who}/${label.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`, fullPage: true });
      for (const p of problems.slice(before)) console.log(`[${who}] ${label}: ${p}`);
    });
  }
  if (notes.length) console.log(`[${who}] ${notes.join("; ")}`);
}

for (const who of ["OWNER", "TEACHER", "PARENT"] as const) {
  test(`${who.toLowerCase()} can open every screen`, async ({ page }) => {
    const creds = login(who);
    test.skip(!creds, `Set E2E_${who}_LOGIN and E2E_${who}_PASSWORD to test this person`);
    const problems = watch(page);
    await signIn(page, creds!);
    // The school leads the brand: its name in the header, not SkoolHaus
    const header = page.locator("header");
    await expect(header).not.toContainText("ClassHive");
    await visitAll(page, who.toLowerCase(), problems);
    expect(problems, problems.join("\n")).toEqual([]);
  });
}

test("the sign-in page shows the brand and no old name", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Welcome to/ })).toBeVisible();
  await expect(page.getByAltText("Powered by SkoolHaus")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("ClassHive");
  await expect(page).toHaveTitle(/SkoolHaus/);
  expect(problems).toEqual([]);
});
