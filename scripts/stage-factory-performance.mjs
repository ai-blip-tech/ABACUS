import assert from "node:assert/strict";
import { chromium } from "playwright";
import sharp from "sharp";

const scenarios = [
  { name: "Calia Italia", query: "calia=1&type=sofa&model=fox-trot-relax", root: "/calia-configurator/" },
  { name: "Saloni", query: "saloni=1&type=sofa&model=cubic", root: "/saloni-configurator/" },
];
const mediaSamples = [
  "/catalog-brand-photos/calia-italia/aplomb-2-0/main-01.webp",
  "/brands/saloni/cubic.webp",
  "/saloni-configurator/swatches/23986.webp",
];
const origins = { local: "http://127.0.0.1:3901", s3: "http://127.0.0.1:3902" };
const loading = '.rd-calia-loading[role="status"]';
const geometry = /\.(3ds|glb)$/;
const timeout = 24_000;
const roundMs = start => Math.round(performance.now() - start);
const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

async function ready(page) {
  await page.locator("canvas").first().waitFor({ timeout });
  await page.locator(loading).first().waitFor({ state: "hidden", timeout });
  assert.equal(await page.locator('.rd-calia-loading[role="alert"]').count(), 0, "3D load failed");
  await page.evaluate(frames);
}

async function modelResponse(page, scenario, exclude = "") {
  const response = await page.waitForResponse(response => {
    const { pathname } = new URL(response.url());
    return response.ok() && pathname.startsWith(scenario.root) && geometry.test(pathname) && pathname !== exclude;
  }, { timeout });
  return response;
}

async function open(page, scenario, mode) {
  const expected = modelResponse(page, scenario);
  const start = performance.now();
  await Promise.all([page.goto(origins[mode] + "/room-design-planner/view?" + scenario.query,
    { waitUntil: "domcontentloaded", timeout }), expected]);
  const response = await expected;
  await ready(page);
  assert.equal(response.headers()["x-room-design-asset-source"], mode === "s3" ? "s3-petersburg-stage" : "stage-local");
  return { ms: roundMs(start), geometry: new URL(response.url()).pathname };
}

async function canvasPixels(page) {
  const box = await page.locator("canvas").first().boundingBox({ timeout: 4_000 });
  const viewport = page.viewportSize();
  assert.ok(box && viewport, "The canvas is outside the test viewport");
  const left = Math.max(0, box.x);
  const top = Math.max(0, box.y);
  const clip = {
    x: left, y: top,
    width: Math.min(box.x + box.width, viewport.width) - left,
    height: Math.min(box.y + box.height, viewport.height) - top,
  };
  const png = await page.screenshot({ clip, timeout: 6_000 });
  return sharp(png).resize(96, 64).removeAlpha().raw().toBuffer();
}

async function run(browser, scenario, mode, repeat) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 850 }, locale: "ru-RU" });
  const page = await context.newPage();
  let phase = "first open";
  const limit = setTimeout(() => void context.close(), 35_000);
  try {
    const first = await open(page, scenario, mode);
    phase = "repeat open";
    await page.goto("about:blank", { timeout });
    const warm = await open(page, scenario, mode);

    phase = "model change";
    await page.getByRole("button", { name: "Модели", exact: true }).click();
    const modelList = page.locator(".rd-table-model-list");
    if (!(await modelList.locator('button[aria-pressed="false"]:visible').count())) {
      const collection = page.locator(".rd-cabinet-panel details:not([open]) summary:visible").first();
      if (await collection.count()) await collection.click();
    }
    const choice = scenario.name === "Calia Italia"
      ? modelList.locator("button").filter({ hasText: /^Art Nouveau$/ }).first()
      : modelList.locator('button[aria-pressed="false"]:visible').first();
    if (scenario.name === "Calia Italia" && !await choice.isVisible()) {
      await page.locator(".rd-calia-chair-models details").filter({ has: choice }).locator("summary").click();
    }
    const chosenModel = await choice.innerText({ timeout });
    const changed = modelResponse(page, scenario, first.geometry);
    const modelStart = performance.now();
    await Promise.all([choice.click({ timeout }), changed]);
    await ready(page);
    const modelMs = roundMs(modelStart);
    const chosenResponse = await changed;
    assert.equal(chosenResponse.headers()["x-room-design-asset-source"], mode === "s3" ? "s3-petersburg-stage" : "stage-local");

    phase = "texture change";
    await page.getByRole("button", { name: "Обивка", exact: true }).click();
    const collection = page.locator(".rd-puella-collections details:not([open]) summary:visible").first();
    if (await collection.count()) await collection.click();
    const sample = page.locator('.rd-furniture-texture-samples button[aria-pressed="false"]:visible').first();
    await sample.waitFor({ timeout });
    const material = await sample.getAttribute("aria-label");
    const canvas = page.locator("canvas").first();
    const isCalia = scenario.name === "Calia Italia";
    const appliedFabric = isCalia ? await canvas.getAttribute("data-calia-applied-fabric") : null;
    if (isCalia) assert.ok(appliedFabric, "The initial Calia material was not applied");
    const before = isCalia ? null : await canvasPixels(page);
    const textureStart = performance.now();
    await sample.click();
    await page.getByRole("button", { name: material, exact: true, pressed: true }).first().waitFor({ timeout });
    if (before) {
      let changedPixels = 0;
      while (roundMs(textureStart) < 8_000 && changedPixels < 20) {
        await page.evaluate(frames);
        const current = await canvasPixels(page);
        changedPixels = current.reduce((sum, byte, index) => sum + Number(Math.abs(byte - before[index]) > 20), 0);
      }
      assert.ok(changedPixels >= 20, "Selected material did not visibly change the canvas");
    } else {
      await page.waitForFunction(current => {
        const applied = document.querySelector("canvas")?.dataset.caliaAppliedFabric;
        return applied && applied !== current;
      }, appliedFabric, { timeout });
      await ready(page);
    }
    return { repeat, factory: scenario.name, mode, firstMs: first.ms, repeatMs: warm.ms,
      modelMs, textureMs: roundMs(textureStart), chosenModel, material };
  } catch (error) {
    throw new Error(`${phase}: ${error.message}`, { cause: error });
  } finally {
    clearTimeout(limit);
    await context.close();
  }
}

for (const [mode, origin] of Object.entries(origins)) {
  for (const path of mediaSamples) {
    const response = await fetch(origin + path, { method: "HEAD", signal: AbortSignal.timeout(20_000) });
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get("x-room-design-asset-source"), mode === "s3" ? "s3-petersburg-stage" : "stage-local", path);
  }
}

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
let failures = 0;
try {
  for (let repeat = 1; repeat <= 3; repeat++) {
    for (const scenario of scenarios) {
      for (const mode of repeat % 2 ? ["local", "s3"] : ["s3", "local"]) {
        try {
          console.log(JSON.stringify(await run(browser, scenario, mode, repeat)));
        } catch (error) {
          failures++;
          console.log(JSON.stringify({ repeat, factory: scenario.name, mode, error: error.message.slice(0, 350) }));
        }
      }
    }
  }
} finally {
  await browser.close();
}
if (failures) process.exitCode = 1;
