import { expect, test } from "@playwright/test";

test("handles 5 consecutive High→Low→Medium→High→Low calculations without sticking or state contamination", async ({
  page,
}) => {
  const idByRequests: Record<number, string> = {
    1_200_000: "42e01e19-c052-4235-ba05-f32711810b83",
    5_000: "11111111-2222-4333-8444-555555555555",
    50_000: "22222222-3333-4444-8555-666666666666",
  };
  const seenKeys: string[] = [];

  await page.route("**/api/reports", async (route) => {
    const body = route.request().postDataJSON() as {
      idempotencyKey: string;
      workloads: { monthlyRequests: number }[];
    };
    seenKeys.push(body.idempotencyKey);
    const reqs = body.workloads[0]?.monthlyRequests;
    const reportId =
      idByRequests[reqs] ?? "99999999-0000-4111-8222-333333333333";
    // Simulate a brief realistic DB latency so loading->saved transition is exercised
    await new Promise((r) => setTimeout(r, 120));
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        reportId,
        publicUrl: `http://127.0.0.1:3000/reports/${reportId}`,
        created: true,
      }),
    });
  });

  await page.route("**/api/leads", async (route) => {
    const body = route.request().postDataJSON() as { reportId: string };
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        saved: true,
        leadType: "consultation_request",
        reportId: body.reportId,
        reportUrl: `http://127.0.0.1:3000/reports/${body.reportId}`,
        emailStatus: "provider_accepted",
        message: "Your consultation request has been recorded.",
      }),
    });
  });

  // 1. High savings (1,200,000 reqs) -> submit consultation
  await page.goto("/calculator");
  await page.getByLabel("Provider", { exact: true }).selectOption("openai");
  await page.getByLabel("Model", { exact: true }).selectOption("gpt-6.2-sol");
  await page.getByLabel("Monthly requests").fill("1200000");
  await page.getByLabel("Avg input tokens / req").fill("1000");
  await page.getByLabel("Avg output tokens / req").fill("500");
  await page.getByRole("button", { name: /Analyze costs/i }).click();

  await expect(page).toHaveURL(/\/results$/);
  await expect(page.getByText(idByRequests[1_200_000])).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Request a 15-minute call/i })
  ).toBeEnabled();
  await page.getByLabel(/Email address/i).fill("tester@example.com");
  await page.getByRole("button", { name: /Request a 15-minute call/i }).click();
  await expect(
    page.getByText(/Your consultation request has been recorded/i)
  ).toBeVisible();

  // 2. Low savings (5,000 reqs) via New calculation
  await page.getByRole("link", { name: /New calculation/i }).click();
  await expect(page).toHaveURL(/\/calculator$/);
  await page.getByLabel("Provider", { exact: true }).selectOption("openai");
  await page.getByLabel("Model", { exact: true }).selectOption("gpt-6.2-sol");
  await page.getByLabel("Monthly requests").fill("5000");
  await page.getByLabel("Avg input tokens / req").fill("1000");
  await page.getByLabel("Avg output tokens / req").fill("500");
  await page.getByRole("button", { name: /Analyze costs/i }).click();

  await expect(page).toHaveURL(/\/results$/);
  await expect(page.getByText(idByRequests[5_000])).toBeVisible();
  await expect(page.getByText(idByRequests[1_200_000])).toHaveCount(0);
  await expect(
    page.getByText(/Your consultation request has been recorded/i)
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Notify me when prices drop/i })
  ).toBeEnabled();
  await expect(page.getByLabel(/Email address/i)).toHaveValue("");
  await expect(page.getByRole("checkbox")).not.toBeChecked();

  // 3. Medium savings (50,000 reqs) via Edit workload
  await page.getByRole("button", { name: /Edit workload/i }).click();
  await expect(page).toHaveURL(/\/calculator$/);
  await page.getByLabel("Monthly requests").fill("50000");
  await page.getByRole("button", { name: /Analyze costs/i }).click();

  await expect(page).toHaveURL(/\/results$/);
  await expect(page.getByText(idByRequests[50_000])).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Email me this report/i })
  ).toBeEnabled();

  // 4. High savings again (1,200,000 reqs) via Edit workload
  await page.getByRole("button", { name: /Edit workload/i }).click();
  await expect(page).toHaveURL(/\/calculator$/);
  await page.getByLabel("Monthly requests").fill("1200000");
  await page.getByRole("button", { name: /Analyze costs/i }).click();

  await expect(page).toHaveURL(/\/results$/);
  await expect(page.getByText(idByRequests[1_200_000])).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Request a 15-minute call/i })
  ).toBeEnabled();

  // 5. Low savings again (5,000 reqs) via Edit workload
  await page.getByRole("button", { name: /Edit workload/i }).click();
  await expect(page).toHaveURL(/\/calculator$/);
  await page.getByLabel("Monthly requests").fill("5000");
  await page.getByRole("button", { name: /Analyze costs/i }).click();

  await expect(page).toHaveURL(/\/results$/);
  await expect(page.getByText(idByRequests[5_000])).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Notify me when prices drop/i })
  ).toBeEnabled();
  await expect(page.getByRole("checkbox")).not.toBeChecked();

  expect(seenKeys.length).toBeGreaterThanOrEqual(5);
  expect(new Set(seenKeys).size).toBe(3);
});
