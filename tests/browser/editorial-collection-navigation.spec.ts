import { expect, test, type Locator } from "@playwright/test";

const directory = "/catalog/collections";
const fixtures = [
  { slug: "italian-pendant-lights", product: "Iperione", browserBack: true },
  { slug: "italian-dining-tables", product: "Harvest Murano", browserBack: false },
];

test.describe("collection links without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 650 } });

  test("the catalog and the whole collection card navigate, and pagination still works", async ({ page }) => {
    await page.goto("/catalog");
    const entry = page.getByRole("link", { name: "Подборки", exact: true });
    expect((await entry.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await entry.focus();
    await expect(entry).toHaveCSS("outline-style", "solid");
    await entry.click();
    await expect(page).toHaveURL(new RegExp(`${directory}$`));

    const collection = page.getByRole("link", { name: "Итальянские подвесные светильники", exact: true });
    const card = page.locator("article").filter({ has: collection });
    await expect(card.getByRole("link")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const bounds = (await collection.boundingBox())!;
    await collection.click({ position: { x: bounds.width / 2, y: bounds.height - 5 } });
    const path = `${directory}/italian-pendant-lights`;
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.getByRole("link", { name: "Следующие товары" }).click();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://roomdesign.com.ru${path}?page=2`);

    const link = page.getByRole("link", { name: /Смотреть модель:.*Iperione/i });
    const productHref = new URL((await link.getAttribute("href"))!, page.url());
    await link.click();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://roomdesign.com.ru${productHref.pathname}`);
    await page.getByRole("link", { name: "Назад к подборке" }).click();
    await expect(page).toHaveURL(new URL(productHref.searchParams.get("from")!, page.url()).href);
    await expect(link).toBeInViewport();
  });
});

test("one tap opens each page before the application scripts arrive", async ({ context, page, baseURL }, testInfo) => {
  test.skip(!testInfo.project.use.hasTouch, "Mobile touch scenario");
  const origin = new URL(baseURL!).origin;
  const source = new URL("/preview-link-source", origin);
  source.hostname = "127.0.0.1";
  if (source.origin === origin) source.hostname = "localhost";
  const slowDocuments: string[] = [];
  let releaseScripts!: () => void;
  const scriptsHeld = new Promise<void>(resolve => { releaseScripts = resolve; });
  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.href === source.href) {
      await route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `<meta name="viewport" content="width=device-width"><a href="${origin}/catalog">Open Room Design</a>`,
      });
      return;
    }
    if (url.origin === origin && request.resourceType() === "script") {
      await scriptsHeld;
      await route.continue().catch(() => {});
      return;
    }
    if (url.origin === origin && request.isNavigationRequest()) {
      slowDocuments.push(url.pathname);
      await new Promise(resolve => setTimeout(resolve, 1200));
    }
    await route.continue();
  });

  async function tapBeforeScripts(link: Locator) {
    await link.scrollIntoViewIfNeeded();
    const bounds = (await link.boundingBox())!;
    await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  }

  try {
    await page.goto(source.href);
    await tapBeforeScripts(page.getByRole("link", { name: "Open Room Design" }));
    await expect(page).toHaveURL(`${origin}/catalog`);
    await tapBeforeScripts(page.getByRole("link", { name: "Подборки", exact: true }));
    await expect(page).toHaveURL(`${origin}${directory}`);
    await tapBeforeScripts(page.getByRole("link", { name: "Итальянские подвесные светильники", exact: true }));
    await expect(page).toHaveURL(`${origin}${directory}/italian-pendant-lights`);
    expect(slowDocuments).toEqual(["/catalog", directory, `${directory}/italian-pendant-lights`]);
  } finally {
    releaseScripts();
  }
  await page.goBack();
  await expect(page).toHaveURL(`${origin}${directory}`);
  await page.goBack();
  await expect(page).toHaveURL(`${origin}/catalog`);
});

for (const { slug, product, browserBack } of fixtures) {
  test(`returns to ${product} in the second batch`, async ({ page }) => {
    const path = `${directory}/${slug}`;
    const cards = page.locator(".editorial-collection-grid article");
    await page.goto(path);
    await expect(cards).toHaveCount(12);
    await page.getByRole("link", { name: "Следующие товары" }).scrollIntoViewIfNeeded();
    await expect(cards).toHaveCount(24);

    const link = page.getByRole("link", { name: new RegExp(`Смотреть модель:.*${product}`, "i") });
    expect(await link.evaluate(element => [...document.querySelectorAll(".public-view-product")].indexOf(element))).toBeGreaterThanOrEqual(12);
    await link.evaluate(element => element.scrollIntoView({ block: "center" }));
    const top = (await link.boundingBox())!.y;
    await link.click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(product, { ignoreCase: true });

    if (browserBack) {
      await page.goBack();
    } else {
      const back = page.getByRole("link", { name: "Назад к подборке" });
      await back.click();
    }

    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(cards).toHaveCount(24);
    await expect(link).toBeFocused();
    expect(Math.abs((await link.boundingBox())!.y - top)).toBeLessThan(12);
  });
}
