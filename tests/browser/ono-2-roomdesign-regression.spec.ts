import { expect, test } from "@playwright/test";

const assistantRoutes = ["/templates", "/templates/design-battle", "/account", "/admin"];

test("Ono stays off the magazine landing and remains floating on application pages", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".it-orb")).toHaveCount(0);
  await expect(page.locator(".it-hero-orb")).toHaveCount(0);
  await expect(page.locator(".ono-orb-canvas")).toHaveCount(0);
  await expect(page.locator(".home-magazine")).toBeVisible();

  for (const route of assistantRoutes) {
    await page.goto(route);
    await expect(page.locator(".it-orb")).toHaveCount(1);
    await expect(page.locator(".it-hero-orb")).toHaveCount(0);
    await expect(page.locator("[data-ono-widget]")).toHaveCount(0);
  }
});

test("homepage has one text-only 3D action after the how-it-works link and opens project entry", async ({ page }) => {
  await page.goto("/");
  const navigation = page.getByRole("navigation", {name:"Главная навигация"});
  const modelAction = page.getByRole("button", {name:/Создать 3D[ -]модель/});
  await expect(modelAction).toHaveCount(1);
  await expect(navigation.getByRole("button", {name:"Создать 3D модель", exact:true})).toBeVisible();
  await expect(modelAction.locator("xpath=preceding-sibling::*[1]")).toHaveText("Как это работает");
  await expect(modelAction).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await modelAction.click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", {name:"Создайте аккаунт"})).toHaveCount(0);
  await navigation.getByRole("button", {name:"Начать проект", exact:true}).click();
  await expect(page.getByRole("heading", {name:"Создайте аккаунт"})).toBeVisible();
});

test("homepage signup action uses the same pill shape as the project action", async ({ page }) => {
  await page.goto("/");
  const signup = page.getByRole("button", { name: "Зарегистрироваться" });
  const project = page.locator(".home-project-action>button");
  await expect(signup).toBeVisible();
  await expect(project).toBeVisible();
  expect(await signup.evaluate((element) => getComputedStyle(element).borderRadius)).toBe("999px");
  expect(await project.evaluate((element) => getComputedStyle(element).borderRadius)).toBe("999px");
});

test("floating Ono shows a clear rest state when unavailable", async ({ page }) => {
  await page.route("**/api/it", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Модель временно недоступна." }) });
  });
  await page.goto("/templates");
  await page.getByRole("button", {name:/Открыть Оно/}).click();
  await page.getByLabel("Сообщение для Оно").fill("Тестовый вопрос");
  await page.getByRole("button", { name: "Отправить" }).click();
  const response = page.getByRole("region", { name: "Разговор с Оно" });
  await expect(response.getByText("ОНО отдыхает")).toBeVisible();
  await expect(page.locator(".it-layer")).toHaveAttribute("data-state", "error");
});

test("floating Ono retries one interrupted Ono request without duplicating the message", async ({ page }) => {
  let postAttempts = 0;
  await page.route("**/api/it", async (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ sessionId: "11111111-1111-4111-8111-111111111111", messages: [] }) });
    }
    if (route.request().method() !== "POST") return route.continue();
    postAttempts += 1;
    if (postAttempts === 1) return route.abort("failed");
    const turn = { text: "Соединение восстановлено.", state: "speaking" };
    return route.fulfill({
      status: 200,
      contentType: "application/x-ndjson",
      body: `${JSON.stringify({ type: "result", turn, sessionId: "11111111-1111-4111-8111-111111111111", requestId: "22222222-2222-4222-8222-222222222222", timing: { firstEventMs: 1, totalMs: 2 } })}\n`,
    });
  });
  await page.goto("/templates");
  await page.getByRole("button", {name:/Открыть Оно/}).click();
  await page.getByLabel("Сообщение для Оно").fill("Найди похожее кресло");
  await page.getByRole("button", { name: "Отправить" }).click();
  await expect(page.getByText("Соединение восстановлено.")).toBeVisible();
  await expect(page.locator(".it-message-user")).toHaveCount(1);
  await expect(page.locator(".it-message-it")).toHaveCount(1);
  expect(postAttempts).toBe(2);
});

test("homepage keeps one compact project action and no audience switch on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".home-project-action>button")).toBeVisible();
  await expect(page.locator(".home-project-copy")).toBeHidden();
  await expect(page.locator(".home-audience-switch")).toHaveCount(0);
  await expect(page.getByRole("navigation", {name:"Главная навигация"}).getByRole("button", {name:"Создать 3D модель", exact:true})).toBeVisible();
});

test("the homepage fits the magazine and keeps its controls and navigation within reach", async ({ page }) => {
  const viewports = [
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 600 },
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ];
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const magazine = page.locator(".home-magazine");
    const navigation = page.locator(".home-masthead > .site-navigation");
    await expect(magazine.getByRole("heading", { name: /Интерьер с подиума/, level: 1 })).toBeVisible();
    await expect(navigation).toHaveCSS("position", "sticky");
    await expect(magazine.locator(".magazine-arrows")).toBeInViewport({ ratio: 1 });
    if (viewport.width > 750) {
      await expect(magazine.locator(".magazine-stage")).toBeInViewport({ ratio: 1 });
    }
    await expect(page.locator(".ono-orb-canvas")).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.locator(".home-project-environment").scrollIntoViewIfNeeded();
    await expect.poll(() => navigation.evaluate((header) => header.getBoundingClientRect().top)).toBeCloseTo(0);
  }
});

test("homepage uses the approved neutral background and responsive project dividers", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const desktopStyles = await page.evaluate(() => {
    const project = document.querySelector(".home-project-environment");
    const divider = document.querySelector(".home-project-divider");
    if (!(project instanceof HTMLElement) || !(divider instanceof HTMLElement)) throw new Error("Project environment is missing");
    return {
      body: getComputedStyle(document.body).backgroundColor,
      hero: getComputedStyle(document.querySelector(".home-magazine")!).backgroundColor,
      project: getComputedStyle(project).backgroundColor,
      templates: getComputedStyle(document.querySelector(".home-template-entry")!).backgroundColor,
      topHeight: getComputedStyle(project, "::before").height,
      topColor: getComputedStyle(project, "::before").backgroundColor,
      bottomHeight: getComputedStyle(project, "::after").height,
      bottomColor: getComputedStyle(project, "::after").backgroundColor,
      dividerDisplay: getComputedStyle(divider).display,
      dividerWidth: getComputedStyle(divider).width,
      dividerColor: getComputedStyle(divider).backgroundColor,
    };
  });
  expect(desktopStyles).toEqual({
    body: "rgb(252, 252, 251)",
    hero: "rgb(255, 255, 255)",
    project: "rgb(252, 252, 251)",
    templates: "rgb(252, 252, 251)",
    topHeight: "1px",
    topColor: "rgb(218, 219, 224)",
    bottomHeight: "1px",
    bottomColor: "rgb(225, 225, 227)",
    dividerDisplay: "block",
    dividerWidth: "1px",
    dividerColor: "rgb(212, 214, 218)",
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".home-project-divider")).toBeHidden();
});

test("Ono 2.0 keeps the approved UI and accepts a local image without generating", async ({ page }) => {
  await page.goto("/templates/design-battle");
  await page.getByRole("button", { name: /Открыть Оно/ }).click();
  await expect(page.getByRole("region", { name: "Разговор с Оно" })).toBeVisible();
  await expect(page.getByLabel("Сообщение для Оно")).toBeVisible();
  await expect(page.getByRole("button", { name: "Прикрепить изображение" })).toBeVisible();
  await page.getByRole("region", { name: "Разговор с Оно" }).locator("input[type=file]").setInputFiles({
    name: "room.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZPWQAAAAASUVORK5CYII=", "base64"),
  });
  await expect(page.getByText("Изображение прикреплено")).toBeVisible();
  await expect(page.locator(".it-message")).toHaveCount(0);
  await page.getByRole("button", { name: "Убрать изображение" }).click();
  await expect(page.getByText("Изображение прикреплено")).toHaveCount(0);
});

test("template and catalog pages expose contextual Ono suggestions", async ({ page }) => {
  await page.goto("/templates");
  await page.getByRole("button", { name: /Открыть Оно/ }).click();
  await expect(page.getByText("Какой шаблон поможет с моей задачей?")).toBeVisible();
  await page.getByRole("button", { name: "Закрыть Оно" }).click();

  await page.goto("/templates/light-scenarios");
  await page.getByRole("button", { name: /Открыть Оно/ }).click();
  await expect(page.getByText("Как работает шаблон «Сценарии света»?")).toBeVisible();
});
