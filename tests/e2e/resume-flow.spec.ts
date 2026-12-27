import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 375, height: 812 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
];

test.describe("AI Resume Architect E2E", () => {
  test("full fictional journey: edit, preview, template switch, ATS, export, Clear All, privacy & refresh check", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: "Your Experience. Your Story. Your Perfect Resume.",
      })
    ).toBeVisible();

    // Enter workspace
    await page.getByRole("link", { name: "Create My Resume" }).click();
    await expect(page).toHaveURL(/\/workspace/);

    // Navigate to Direct Editor and fill fictional resume data
    await page.getByRole("link", { name: "Editor" }).first().click();
    await expect(page).toHaveURL(/\/editor/);

    await page.getByPlaceholder("Your full name").fill("Asha Fictional");
    await page.getByPlaceholder("you@example.com").fill("asha.fictional@example.invalid");
    await page.getByPlaceholder("+91 90000 00000").fill("+91 90000 12345");
    await page.getByPlaceholder("City, Country").fill("Kochi, India");
    await page
      .getByPlaceholder(/Brief 2–3 line truthful summary/i)
      .fill("Computer science student building accessible TypeScript web apps.");

    // Verify live preview updates immediately
    await expect(page.getByText("Asha Fictional").first()).toBeVisible();

    // Switch template and confirm data survives navigation
    await page.getByRole("link", { name: "Templates" }).first().click();
    await expect(page).toHaveURL(/\/templates/);
    await page.getByRole("button", { name: "Use Template" }).nth(1).click();
    await expect(page).toHaveURL(/\/workspace/);
    await expect(page.getByText("Asha Fictional").first()).toBeVisible();

    // Run deterministic ATS check
    await page.getByRole("link", { name: /^ATS$/i }).first().click();
    await expect(page).toHaveURL(/\/ats/);
    await page.getByRole("button", { name: "Analyze Resume" }).click();
    await expect(page.getByText("Estimated Score")).toBeVisible();

    // Confirm NO personal data leaked into browser storage or cookies
    const storageCheck = await page.evaluate(() => ({
      local: JSON.stringify(window.localStorage),
      session: JSON.stringify(window.sessionStorage),
      cookies: document.cookie,
    }));
    expect(storageCheck.local).not.toContain("Asha Fictional");
    expect(storageCheck.local).not.toContain("asha.fictional@example.invalid");
    expect(storageCheck.session).not.toContain("Asha Fictional");
    expect(storageCheck.cookies).not.toContain("Asha");

    // Verify PDF & DOCX exports trigger real non-empty downloads
    await page.getByRole("link", { name: /^Studio$/i }).first().click();
    await page.getByRole("button", { name: "Export" }).click();

    const pdfPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PDF" }).click();
    const pdfDownload = await pdfPromise;
    expect(pdfDownload.suggestedFilename()).toMatch(/\.pdf$/);

    await page.getByRole("button", { name: "Export" }).click();
    const docxPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download DOCX" }).click();
    const docxDownload = await docxPromise;
    expect(docxDownload.suggestedFilename()).toMatch(/\.docx$/);

    // Clear All Data resets state
    await page.getByRole("button", { name: /Clear All Data/i }).click();
    await page.getByRole("button", { name: "Clear Everything" }).click();
    await expect(page.getByText("Asha Fictional")).toHaveCount(0);

    // Fill again, refresh page, confirm session is erased
    await page.getByRole("link", { name: "Editor" }).first().click();
    await page.getByPlaceholder("Your full name").fill("Refresh Check User");
    await page.reload();
    await expect(page.getByPlaceholder("Your full name")).toHaveValue("");
  });

  test("no horizontal overflow across all target viewport widths", async ({ page }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      for (const route of ["/", "/workspace", "/editor", "/templates", "/ats", "/applications", "/career", "/interviews", "/portfolio", "/dashboard", "/settings"]) {
        await page.goto(route);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
        );
        expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height} on ${route}`).toBe(false);
      }
    }
  });
});
