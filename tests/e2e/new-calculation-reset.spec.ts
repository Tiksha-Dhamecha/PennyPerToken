import { expect, test } from "@playwright/test";

test("resets calculator to factory defaults on New calculation after 5 Edit workload cycles", async ({
  page,
}) => {
  await page.route("**/api/reports", async (route) => {
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        reportId: "42e01e19-c052-4235-ba05-f32711810b83",
        publicUrl:
          "http://127.0.0.1:3100/reports/42e01e19-c052-4235-ba05-f32711810b83",
        created: true,
      }),
    });
  });

  await page.goto("/calculator");

  // 1. Five consecutive calculations using Edit workload
  const volumes = ["10000", "20000", "30000", "40000", "1200000"];
  for (let i = 0; i < volumes.length; i++) {
    await page.getByLabel("Workload name").fill(`Iter ${i + 1}`);
    await page.getByLabel("Monthly requests").fill(volumes[i]);
    await page.getByLabel("Avg input tokens / req").fill("2200");
    await page.getByLabel("Avg output tokens / req").fill("650");
    await page.getByRole("button", { name: /Analyze costs/i }).click();
    await expect(page).toHaveURL(/\/results$/);

    if (i < volumes.length - 1) {
      await page.getByRole("button", { name: /Edit workload/i }).click();
      await expect(page).toHaveURL(/\/calculator$/);
    }
  }

  // 2-3. Click New calculation -> verify factory defaults
  await page.getByRole("link", { name: /New calculation/i }).click();
  await expect(page).toHaveURL(/\/calculator$/);
  await expect(page.getByLabel("Workload name")).toHaveValue("New workload");
  await expect(page.getByLabel("Provider", { exact: true })).toHaveValue("openai");
  await expect(page.getByLabel("Model", { exact: true })).toHaveValue("gpt-6.2-sol");
  await expect(page.getByLabel("Monthly requests")).toHaveValue("50000");
  await expect(page.getByLabel("Avg input tokens / req")).toHaveValue("1500");
  await expect(page.getByLabel("Avg output tokens / req")).toHaveValue("400");

  // 4. Enter new values and analyze
  await page.getByLabel("Workload name").fill("Custom Bot");
  await page.getByLabel("Monthly requests").fill("123456");
  await page.getByLabel("Avg input tokens / req").fill("2000");
  await page.getByLabel("Avg output tokens / req").fill("300");
  await page.getByRole("button", { name: /Analyze costs/i }).click();
  await expect(page).toHaveURL(/\/results$/);

  // 5-6. Click Edit workload -> verify newly entered values are restored
  await page.getByRole("button", { name: /Edit workload/i }).click();
  await expect(page).toHaveURL(/\/calculator$/);
  await expect(page.getByLabel("Workload name")).toHaveValue("Custom Bot");
  await expect(page.getByLabel("Monthly requests")).toHaveValue("123456");
  await expect(page.getByLabel("Avg input tokens / req")).toHaveValue("2000");
  await expect(page.getByLabel("Avg output tokens / req")).toHaveValue("300");

  // Analyze again and click New calculation -> factory defaults restored
  await page.getByRole("button", { name: /Analyze costs/i }).click();
  await expect(page).toHaveURL(/\/results$/);
  await page.getByRole("link", { name: /New calculation/i }).click();
  await expect(page).toHaveURL(/\/calculator$/);
  await expect(page.getByLabel("Workload name")).toHaveValue("New workload");
  await expect(page.getByLabel("Monthly requests")).toHaveValue("50000");
  await expect(page.getByLabel("Avg input tokens / req")).toHaveValue("1500");
  await expect(page.getByLabel("Avg output tokens / req")).toHaveValue("400");
});
