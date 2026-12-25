import { expect, test } from "@playwright/test";

test("catalog hearts never change the configurator proposal", async ({page}) => {
  await page.route("**/api/auth/me", route => route.fulfill({json:{user:{
    id:"catalog-user", firstName:"Иван", lastName:"Петров", role:"user", email:"test@example.org"
  }}}));
  await page.goto("/catalog/brands/and-costa");
  const card = page.locator(".brand-product-card").first();
  const heart = card.locator(".product-favorite");
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  const productHref = await card.locator("h3 a").getAttribute("href");
  expect(productHref).toMatch(/^\/catalog\/products\//);
  await page.goto(productHref!);
  await expect(page.locator(".public-product-media .product-favorite")).toHaveAttribute("aria-pressed", "true", {timeout:20000});

  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open("room-design-cabinet-specification", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("items", {
      keyPath: ["scope","fingerprint"]
    }).createIndex("scope", "scope");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const photo = new Blob([Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1kAAAAASUVORK5CYII="), c=>c.charCodeAt(0))],{type:"image/png"});
      const tx = db.transaction("items", "readwrite");
      for (const scope of ["catalog", "saloni-furniture", "project:test"]) {
        tx.objectStore("items").put({
          scope, fingerprint:"example", name:scope, factory:scope==="saloni-furniture"?"saloni":"norr-mobler",
          modules:[], size:{width:800,depth:500,height:900}, price:"1 000 ₽", createdAt:1,
          photos:{front:photo,view:photo}
        });
      }
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => reject(tx.error);
    };
  }));
  await page.goto("/designers");
  await page.locator(".site-navigation .account-trigger").click();
  const opened = page.waitForEvent("popup");
  await page.getByRole("link", {name:"Избранные товары", exact:true}).click();
  const favorites = await opened;
  await expect(favorites).toHaveURL(/\/favorites$/);
  await expect(page).toHaveURL(/\/designers$/);
  await expect(favorites.locator(".favorite-page li")).toHaveCount(3);
  const previewOpened = favorites.context().waitForEvent("page");
  await favorites.getByRole("link", {name:"Спецификация", exact:true}).click();
  const preview = await previewOpened;
  await expect(preview).toHaveURL(/\/favorites\/specification$/);
  await expect(favorites).toHaveURL(/\/favorites$/);
  await expect(preview.locator(".proposal-download")).toBeVisible({timeout:30000});
  await expect(preview.locator(".proposal-actions").getByRole("link", { name: "Скачать PowerPoint" })).toBeVisible();
  await expect(preview.locator(".proposal-actions button")).toHaveCount(0);
  await expect(preview.locator(".proposal-slides")).toContainText("saloni-furniture");
  await expect(preview.locator(".proposal-slides")).not.toContainText("project:test");
  await preview.close();
  await favorites.getByRole("region", {name:/Из каталога/}).getByRole("button", {name:/Удалить из избранного/}).click();
  await favorites.reload();
  await expect(favorites.locator(".favorite-page li h3")).toHaveText(["catalog", "saloni-furniture"]);
  await favorites.close();
  await page.goto("/catalog/brands/and-costa");
  await expect(heart).toBeEnabled();
  await expect(heart).toHaveAttribute("aria-pressed", "false");
});
