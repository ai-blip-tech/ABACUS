import { expect, test } from "@playwright/test";

test("homepage shows the project environment and three designers from different factories", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("button", { name: "Начать проект" })).toBeVisible();
  const designers = page.getByRole("region", { name: "Дизайнеры Room Design" });
  await expect(designers.getByText("Люди за предметами")).toBeVisible();
  const cards = designers.locator(".rd-designer-card");
  await expect(cards).toHaveCount(3);
  const brands = await cards.locator("div > span").allTextContents();
  expect(new Set(brands.map(brand => brand.trim())).size).toBe(3);
  expect(brands.every(brand => brand.trim().length > 0)).toBe(true);

  await expect(page.locator("#templates, .home-featured-grid, .home-template-card")).toHaveCount(0);
  await expect(page.locator("footer.home-footer").getByRole("button", { name: "Связаться с нами", exact: true })).toBeVisible();
});
