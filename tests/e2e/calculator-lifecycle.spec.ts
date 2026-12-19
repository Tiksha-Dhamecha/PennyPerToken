import { expect, test } from "@playwright/test";

test.describe("Calculator submission lifecycle (production build)", () => {
  test("supports three consecutive calculations, Edit workload, New calculation, and browser Back without sticking", async ({
    page,
  }) => {
    await page.goto("/calculator");

    // Ensure GPT-6.2 Sol is selected and configure 100,000 reqs, 1,000 in, 500 out ($700 baseline)
    await page.getByLabel("Provider", { exact: true }).selectOption("openai");
    await page.getByLabel("Model", { exact: true }).selectOption("gpt-6.2-sol");
    await page.getByLabel("Monthly requests").fill("100000");
    await page.getByLabel("Avg input tokens / req").fill("1000");
    await page.getByLabel("Avg output tokens / req").fill("500");

    // Cycle 1: 100,000 requests -> $700.00 baseline
    const analyzeBtn = page.getByRole("button", { name: /Analyze costs/i });
    await expect(analyzeBtn).toBeEnabled();
    await analyzeBtn.click();

    await page.waitForURL("**/results");
    await expect(page.getByText(/Current:\s*\$700\.00\/mo/)).toBeVisible();

    // Return via Edit workload
    await page.getByRole("button", { name: /Edit workload/i }).click();
    await page.waitForURL("**/calculator");

    // Verify Analyze costs is NOT stuck in Analyzing... and is enabled
    const analyzeBtnCycle2 = page.getByRole("button", {
      name: "Analyze costs",
    });
    await expect(analyzeBtnCycle2).toBeVisible();
    await expect(analyzeBtnCycle2).toBeEnabled();

    // Cycle 2: 200,000 requests -> $1,400.00 baseline
    await page.getByLabel("Monthly requests").fill("200000");
    await analyzeBtnCycle2.click();

    await page.waitForURL("**/results");
    await expect(page.getByText(/Current:\s*\$1,400\.00\/mo/)).toBeVisible();

    // Return via New calculation link
    await page.getByRole("link", { name: /New calculation/i }).click();
    await page.waitForURL("**/calculator");

    const analyzeBtnCycle3 = page.getByRole("button", {
      name: "Analyze costs",
    });
    await expect(analyzeBtnCycle3).toBeVisible();
    await expect(analyzeBtnCycle3).toBeEnabled();

    // Cycle 3: 300,000 requests -> $2,100.00 baseline
    await page.getByLabel("Monthly requests").fill("300000");
    await analyzeBtnCycle3.click();

    await page.waitForURL("**/results");
    await expect(page.getByText(/Current:\s*\$2,100\.00\/mo/)).toBeVisible();

    // Browser Back navigation -> calculator remains enabled and interactive
    await page.goBack();
    await page.waitForURL("**/calculator");

    const analyzeBtnAfterBack = page.getByRole("button", {
      name: "Analyze costs",
    });
    await expect(analyzeBtnAfterBack).toBeVisible();
    await expect(analyzeBtnAfterBack).toBeEnabled();
  });
});
