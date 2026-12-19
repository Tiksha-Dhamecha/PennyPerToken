import { expect, test } from "@playwright/test";

test("renders Phase 4C results dashboard, non-overlapping share card, exports, filters, and mobile layout", async ({
  page,
}) => {
  await page.goto("/calculator");

  await page.getByLabel("Workload name").fill("E2E Support Bot");
  await page.getByLabel("Provider", { exact: true }).selectOption("openai");
  await page.getByLabel("Model", { exact: true }).selectOption("gpt-6.2-sol");
  await page.getByLabel("Monthly requests").fill("100000");
  await page.getByLabel("Avg input tokens / req").fill("1000");
  await page.getByLabel("Avg output tokens / req").fill("500");

  await page.getByRole("button", { name: /Analyze costs/i }).click();
  await expect(page).toHaveURL(/\/results$/);

  await expect(
    page.getByRole("heading", { name: /Cost Optimization Summary/i })
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: /Savings contribution waterfall/i })
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: /Before versus after monthly spend/i })
  ).toBeVisible();
  // Ensure redundant incremental lever card was removed
  await expect(
    page.getByRole("heading", { name: /Incremental lever contribution/i })
  ).toHaveCount(0);
  await expect(
    page.getByRole("region", {
      name: /Hypothetical commitment discount simulation/i,
    })
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: /Social sharing card preview/i })
  ).toBeVisible();

  // Verify SVG footer columns do not overlap in real rendered Chrome geometry
  const footerClearance = await page
    .getByRole("region", { name: /Social sharing card preview/i })
    .evaluate((section) => {
      const texts = Array.from(section.querySelectorAll("svg text"));
      const leftTop = texts.find((el) =>
        (el.textContent ?? "").includes("Official pricing")
      );
      const rightTop = texts.find((el) =>
        (el.textContent ?? "").includes("Every token counts.")
      );
      if (!leftTop || !rightTop) {
        return {
          error: `missing nodes (count=${texts.length}, texts=${texts
            .map((t) => t.textContent)
            .join("|")})`,
        };
      }
      const leftRect = leftTop.getBoundingClientRect();
      const rightRect = rightTop.getBoundingClientRect();
      return { gap: rightRect.left - leftRect.right };
    });
  expect(footerClearance).toHaveProperty("gap");
  expect((footerClearance as { gap: number }).gap).toBeGreaterThan(24);

  // Verify JSON download content
  const jsonDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download JSON/i }).click();
  const jsonDownload = await jsonDownloadPromise;
  const jsonStream = await jsonDownload.createReadStream();
  const jsonChunks: Buffer[] = [];
  for await (const chunk of jsonStream) {
    jsonChunks.push(Buffer.from(chunk));
  }
  const parsedJson = JSON.parse(Buffer.concat(jsonChunks).toString("utf-8"));
  expect(parsedJson.schemaVersion).toBe("1.0");
  expect(parsedJson.exportedBy).toBe("PennyPerToken");
  expect(parsedJson.workloads).toHaveLength(1);

  // Verify CSV download content
  const csvDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download CSV/i }).click();
  const csvDownload = await csvDownloadPromise;
  const csvStream = await csvDownload.createReadStream();
  const csvChunks: Buffer[] = [];
  for await (const chunk of csvStream) {
    csvChunks.push(Buffer.from(chunk));
  }
  const csvText = Buffer.concat(csvChunks).toString("utf-8");
  expect(csvText).toContain("Workload Name");
  expect(csvText).toContain("E2E Support Bot");
  expect(csvText).toContain("700.0000");

  // Expand Scenario Comparison and exercise filter + sort
  await page
    .getByRole("button", { name: /Compare optimization scenarios/i })
    .click();
  await expect(page.getByRole("table")).toBeVisible();
  await page.getByRole("button", { name: "Eligible", exact: true }).click();
  await page.getByLabel("Sort").selectOption("cost_asc");
  await expect(page.getByRole("table")).toBeVisible();

  await page.getByRole("button", { name: /How we calculated this/i }).click();
  await expect(page.getByText(/Baseline calculation traces/i)).toBeVisible();

  await page.getByRole("button", { name: /Pricing and sources/i }).click();
  await expect(
    page.getByRole("link", { name: /Read full pricing methodology/i })
  ).toBeVisible();

  // Verify responsive mobile layout without horizontal overflow
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("heading", { name: /Cost Optimization Summary/i })
  ).toBeVisible();
  const hasHorizontalOverflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth + 1
  );
  expect(hasHorizontalOverflow).toBe(false);
});
