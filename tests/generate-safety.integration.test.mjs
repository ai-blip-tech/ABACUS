import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import test, { after } from "node:test";
import { roomMaterialInstruction } from "../public/in-my-room/room-material.mjs";

const root = await mkdtemp(join(tmpdir(), "room-design-generate-safety-"));
process.env.ROOM_DESIGN_DATA_DIR = root;
process.env.OPENAI_API_KEY = "integration-test-placeholder";
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) return nextResolve(pathToFileURL(join(process.cwd(), specifier.slice(2) + (extname(specifier) ? "" : ".ts"))).href, context);
  return nextResolve(specifier, context);
} });
const auth = await import("../lib/auth.ts");
const billing = await import("../lib/billing.ts");
const { database } = await import("../lib/server-runtime.ts");
const { POST } = await import("../app/api/generate/route.ts");
const { GET: generationStatus } = await import("../app/api/lighting/generate/status/route.ts");
const { GET: generationImage } = await import("../app/api/account/generations/[id]/route.ts");
const { registerTechnicalLightingOperation } = await import("../lib/technical-lighting-operations.ts");
await auth.ensureStore();
const user = { id: "safety-user", email: "safety@example.test", role: "user", tenantId: "tenant_norrmobler", tenantSlug: "norrmobler", tenantRole: "member", firstName: "Test", lastName: "", phone: "", companyRole: "" };
const now = new Date().toISOString();
await database.prepare("INSERT INTO users (id, email, password_hash, password_salt, password_algorithm, password_iterations, global_role, first_name, created_at) VALUES (?, ?, 'x', 'x', 'google-only', 600000, 'user', 'Test', ?)").bind(user.id, user.email, now).run();
await database.prepare("INSERT INTO tenant_memberships (tenant_id, user_id, role, created_at) VALUES (?, ?, 'member', ?)").bind(user.tenantId, user.id, now).run();
await database.prepare("INSERT INTO plans (id, code, name, price, currency, billing_period, included_tokens, limits_json, active, sort_order, created_at, updated_at) VALUES ('plan_safety_paid', 'safety-paid', 'Safety paid', 100, 'RUB', 'month', 0, '{}', 1, 10, ?, ?)").bind(now, now).run();
await database.prepare("INSERT INTO subscriptions (id, user_id, plan_id, status, started_at, created_at, updated_at) VALUES ('subscription_safety_paid', ?, 'plan_safety_paid', 'active', ?, ?, ?)").bind(user.id, now, now, now).run();
const session = await auth.createSession(user);
await billing.creditTokens({ userId: user.id, type: "correction", amount: 1_000_000, idempotencyKey: "safety-seed" });
await billing.updateGlobalSettings(user.id, { token_charging_enabled: true });
const originalFetch = globalThis.fetch;
after(async () => { globalThis.fetch = originalFetch; await rm(root, { recursive: true, force: true }); });

const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl4bAAAAABJRU5ErkJggg==";
const pointEdit = { x: 50, y: 50, markedImage: png };
const globalEdit = { prompt: "Сделай стены светлее", roomImage: png, globalEdit: { instruction: "Сделай стены светлее" } };
const templateEdit = { operation: "global_edit", prompt: "[template:design-battle; output:Решение A]", roomImage: png, templateEdit: { templateId: "design-battle", instructions: "Создай решение A", outputLabel: "Решение A", referenceImages: [png, png] } };
const operations = [
  { name: "material", body: { operation: "material", prompt: "Измени материал", roomImage: png, referenceImage: png, pointEdit, material: { instruction: "Применить материал" } }, images: 3 },
  { name: "replace", body: { operation: "replace", prompt: "Замени диван", roomImage: png, referenceImage: png, pointEdit, replacement: { name: "диван" } }, images: 3 },
  { name: "remove", body: { operation: "remove", prompt: "Удали диван", roomImage: png, pointEdit, removal: { name: "диван" } }, images: 2 },
  { name: "place", body: { operation: "place", prompt: "Добавь кресло", roomImage: png, referenceImage: png, pointEdit, placement: { x: 50, y: 50 } }, images: 3 },
  { name: "global_edit", body: globalEdit, images: 1 },
  { name: "template_edit", body: templateEdit, images: 3 },
];
let nextId = 0;
const request = (body, id = `safety-${++nextId}`, headers = {}) => new Request("https://norr-club.testaimoblernorr.chatgpt.site/api/generate", { method: "POST", headers: { Cookie: `room_session=${session}`, "Content-Type": "application/json", "Idempotency-Key": id, ...headers }, body: JSON.stringify(body) });
const balance = async () => (await billing.getTokenAccount(user.id)).balance;
const transactions = async (id) => (await database.prepare("SELECT type FROM token_transactions WHERE reference_id = ? ORDER BY type").bind(id).all()).results.map((row) => row.type);
const generationCount = async (id) => Number((await database.prepare("SELECT COUNT(*) AS count FROM generations WHERE id = ?").bind(id).first()).count);
const lightingSet = (count, mode = "plan") => {
  const products = Array.from({ length: count }, (_, index) => ({ assetId: `asset-${mode}-${index + 1}`, productId: `product-${index + 1}`, name: `Product ${index + 1}`, article: `A-${index + 1}`, type: index ? "Светильник" : "Трек", quantity: 1 }));
  const referenceManifest = products.map((product) => ({ assetId: product.assetId, productId: product.productId, article: product.article, sourceKind: "user", source: png }));
  return { products, referenceManifest };
};

test("point-guided operations reject invalid images and points before reserve or provider", async () => {
  globalThis.fetch = () => { throw new Error("Provider must not be called"); };
  const before = await balance();
  const material = operations[0].body;
  const cases = [
    { ...globalEdit, roomImage: undefined },
    { ...globalEdit, globalEdit: { instruction: " " } },
    { ...material, roomImage: "data:image/png;base64,bm90LWltYWdl" },
    { ...material, referenceImage: undefined },
    { ...material, referenceImage: "data:image/png;base64,bm90LWltYWdl" },
    { ...material, pointEdit: undefined },
    { ...material, pointEdit: { x: -1, y: 50, markedImage: png } },
    { ...material, pointEdit: { x: 50, y: 50, markedImage: "data:image/png;base64,bm90LWltYWdl" } },
  ];
  for (const body of cases) assert.equal((await POST(request(body))).status, 400);
  assert.equal(await balance(), before);
});

test("explicit material routing rejects Add, Replace and Remove payloads before reserve", async () => {
  globalThis.fetch = () => { throw new Error("Provider must not be called"); };
  const before = await balance();
  const material = operations[0].body;
  for (const body of [{ ...material, placement: { x: 50, y: 50 } }, { ...material, replacement: { name: "диван" } }, { ...material, removal: { name: "диван" } }]) {
    assert.equal((await POST(request(body))).status, 400);
  }
  assert.equal(await balance(), before);
});

test("all edit operations reject insufficient tokens without calling provider", async () => {
  globalThis.fetch = () => { throw new Error("Provider must not be called"); };
  await database.prepare("UPDATE token_accounts SET balance = 0 WHERE user_id = ?").bind(user.id).run();
  for (const { body } of operations) assert.equal((await POST(request(body))).status, 402);
  await billing.creditTokens({ userId: user.id, type: "correction", amount: 1_000_000, idempotencyKey: "safety-reseed" });
});

test("provider error and timeout refund exactly once for every edit operation", async () => {
  for (const { name, body } of operations) {
    for (const failure of ["provider", "timeout"]) {
      const id = `failed-${name}-${failure}`;
      const before = await balance();
      globalThis.fetch = async (_url, options) => {
        assert.ok(options.signal, "provider request must have a timeout signal");
        if (failure === "timeout") throw new DOMException("Timed out", "TimeoutError");
        return Response.json({ error: { message: "Provider failed" } }, { status: 503 });
      };
      const response = await POST(request(body, id));
      assert.equal(response.status, failure === "timeout" ? 504 : 503);
      assert.equal(await balance(), before);
      assert.deepEqual(await transactions(id), ["generation", "refund"]);
      assert.equal(await generationCount(id), 0);
      assert.equal((await POST(request(body, id))).status, 409);
      assert.equal(await balance(), before);
    }
  }
});

test("success sends clean plus marked images, never a segmentation mask, and charges once", async () => {
  for (const { name, body, images } of operations) {
    const id = `success-${name}`;
    const before = await balance();
    let calls = 0;
    globalThis.fetch = async (url, options) => {
      calls += 1;
      assert.equal(url, "https://api.openai.com/v1/images/edits");
      assert.ok(options.signal);
      assert.equal(options.body.getAll("image[]").length, images);
      assert.equal(options.body.get("mask"), null);
      const providerPrompt = String(options.body.get("prompt"));
      if (!["global_edit", "template_edit"].includes(name)) assert.match(providerPrompt, /temporary crosshair\b/);
      if (name === "material") assert.match(providerPrompt, /exclusively as a source of colour, material, texture/);
      if (name === "template_edit") assert.match(providerPrompt, /Images 2–3 are supporting references/);
      return Response.json({ data: [{ b64_json: png.split(",")[1] }], usage: { input_tokens: 11, output_tokens: 22, total_tokens: 33 } });
    };
    const generatedResponse = await POST(request(body, id));
    assert.equal(generatedResponse.status, 200);
    const operation = body.operation || name;
    const cost = (await billing.quoteAiOperation(operation)).tokenCost;
    assert.equal(generatedResponse.headers.get("X-Room-AI-Operation"), operation);
    assert.equal(generatedResponse.headers.get("X-Room-AI-Token-Cost"), String(cost));
    assert.equal(generatedResponse.headers.get("X-Room-AI-Charging"), "enabled");
    assert.equal(generatedResponse.headers.get("X-Room-AI-Input-Tokens"), "11");
    assert.equal(generatedResponse.headers.get("X-Room-AI-Output-Tokens"), "22");
    assert.equal(generatedResponse.headers.get("X-Room-AI-Total-Tokens"), "33");
    assert.equal(await balance(), before - cost);
    assert.deepEqual(await transactions(id), ["generation"]);
    assert.equal(await generationCount(id), 1);
    assert.equal((await POST(request(body, id))).status, 409);
    assert.equal(calls, 1);
    assert.equal(await balance(), before - cost);
  }
});

test("In My Room sends the full-size max quality upscale and stores it as PNG", async () => {
  const id = "maximum-upscale";
  const input = Buffer.from(png.split(",")[1], "base64");
  const { default: sharp } = await import("sharp");
  const output = await sharp({ create: { width: 2160, height: 1440, channels: 3, background: "#e4e0d8" } }).png().toBuffer();
  let calls = 0;
  globalThis.fetch = async (url, { body, signal }) => {
    calls++;
    assert.equal(url, "https://api.openai.com/v1/images/edits");
    assert.ok(signal);
    assert.equal(body.get("size"), "2160x1440");
    assert.equal(body.get("quality"), "max");
    assert.equal(body.get("output_format"), "png");
    assert.equal(body.get("stream"), "true");
    assert.equal(body.get("partial_images"), "3");
    assert.match(body.get("prompt"), /fit the full original frame/);
    assert.equal(body.get("mask"), null);
    const images = body.getAll("image[]");
    assert.equal(images.length, 1);
    assert.deepEqual(Buffer.from(await images[0].arrayBuffer()), input);
    const event = { type: "image_edit.completed", b64_json: output.toString("base64") };
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`));
      },
    });
    return new Response(stream, { headers: { "Content-Type": "text/event-stream" } });
  };
  const response = await POST(request({ operation: "upscale", upscale: true, outputSize: "2160x1440", prompt: "Enhance the current image", roomImage: png }, id));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Content-Type"), "image/png");
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), output);
  const stored = await database.prepare("SELECT output_key, content_type FROM generations WHERE id = ?").bind(id).first();
  assert.match(stored.output_key, /\.png$/);
  assert.equal(stored.content_type, "image/png");
  assert.deepEqual(await transactions(id), ["generation"]);
  assert.equal(calls, 1);
});

test("In My Room color and texture extend from the clicked part to the complete subject", async () => {
  const cases = [
    [{ kind: "color", hex: "#2156A1" }, /#2156A1.*original texture/],
    [{ kind: "texture" }, /Transfer the color, texture, relief and finish/],
  ];
  for (const [selection, instructions] of cases) {
    const instruction = roomMaterialInstruction(selection, "Only the marked upholstery.");
    let calls = 0;
    globalThis.fetch = async (url, options) => {
      calls += 1;
      assert.equal(url, "https://api.openai.com/v1/images/edits");
      const providerPrompt = String(options.body.get("prompt"));
      assert.match(providerPrompt, instructions);
      assert.match(providerPrompt, /27% from the left and 61% from the top/);
      assert.match(providerPrompt, /Keep adjacent objects and surfaces, the rest of the image, and its lighting unchanged/);
      assert.match(providerPrompt, /A hit on a seat, backrest, armrest or built-in cushion selects the entire sofa or armchair/);
      assert.match(providerPrompt, /Keep distinct loose throw pillows, blankets and objects resting on it unchanged/);
      assert.match(providerPrompt, /A hit on a wall selects the whole visible face of that wall/);
      assert.match(providerPrompt, /A hit on the floor selects the continuous visible floor finish/);
      assert.doesNotMatch(providerPrompt, /Change predominantly/);
      assert.match(providerPrompt, /User's preference for the selected subject only: Only the marked upholstery/);
      const images = options.body.getAll("image[]");
      assert.equal(images.length, 3);
      assert.match(images[2].name, /^material-reference\./);
      return Response.json({ data: [{ b64_json: png.split(",")[1] }] });
    };
    const response = await POST(request({
      operation: "material", prompt: instruction, material: { scope: "whole-subject", instruction },
      roomImage: png, referenceImage: png, pointEdit: { x: 27, y: 61, markedImage: png },
    }));
    assert.equal(response.status, 200);
    assert.equal(calls, 1);
  }
});

test("In My Room replacement removes the complete existing object selected by its part", async () => {
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls += 1;
    assert.equal(url, "https://api.openai.com/v1/images/edits");
    const prompt = String(options.body.get("prompt"));
    assert.match(prompt, /A hit on the seat, arm, back, upholstery or attached cushion of a sofa or chair selects the entire piece/);
    assert.match(prompt, /Remove every visible part of the old item, including the parts beyond the new item's outline/);
    assert.match(prompt, /Reconstruct the newly exposed floor, wall and background/);
    assert.match(prompt, /Return one complete item from image 3 in place of the old item/);
    assert.match(prompt, /Сохраните торшер рядом/);
    assert.equal(options.body.getAll("image[]").length, 3);
    return Response.json({ data: [{ b64_json: png.split(",")[1] }] });
  };
  const response = await POST(request({
    operation: "replace", prompt: "Replace the marked sofa.",
    replacement: { scope: "whole-subject", name: "existing sofa", instruction: "Сохраните торшер рядом." },
    roomImage: png, referenceImage: png, pointEdit,
  }));
  assert.equal(response.status, 200);
  assert.equal(calls, 1);
});

test("planner ceiling fixtures are attached to their marked ceiling positions in the provider prompt", async () => {
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls += 1;
    assert.equal(url, "https://api.openai.com/v1/images/edits");
    const prompt = String(options.body.get("prompt"));
    assert.match(prompt, /Item 2: anchor it to the ceiling directly above the plan point 50% from the left and 50% from the top.*Hang the body below its ceiling canopy/);
    assert.match(prompt, /Item 3: anchor it to the ceiling directly above the plan point 72% from the left and 28% from the top.*Fit its base against or into the ceiling/);
    assert.doesNotMatch(prompt, /Item 1: anchor/);
    assert.equal(options.body.getAll("image[]").length, 3);
    return Response.json({ data: [{ b64_json: png.split(",")[1] }] });
  };
  const response = await POST(request({
    operation: "plan_render",
    prompt: "Plan contains a sofa and two ceiling fixtures.",
    planRender: {
      planImage: png,
      referenceImages: [png, png],
      items: [
        { name: "Sofa", x: 12, y: 40 },
        { name: "Pendant", mounting: "suspended", x: 50, y: 50 },
        { name: "Ceiling light", mounting: "direct", x: 72, y: 28 },
      ],
    },
  }));
  assert.equal(response.status, 200);
  assert.equal(calls, 1);
});

test("combined furniture edit forwards the saved text instruction to the provider prompt", async () => {
  const id = "success-place-with-text-instruction";
  const additionalInstruction = "Покрасить стены в оранжевый цвет";
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls += 1;
    assert.equal(url, "https://api.openai.com/v1/images/edits");
    const providerPrompt = String(options.body.get("prompt"));
    assert.match(providerPrompt, /MANDATORY SIMULTANEOUS USER CHANGE/);
    assert.match(providerPrompt, /Покрасить стены в оранжевый цвет/);
    return Response.json({ data: [{ b64_json: png.split(",")[1] }], usage: { input_tokens: 11, output_tokens: 22, total_tokens: 33 } });
  };
  const response = await POST(request({
    operation: "place",
    prompt: "Добавь выбранное кресло",
    additionalInstruction,
    roomImage: png,
    referenceImage: png,
    pointEdit,
    placement: { x: 50, y: 50 },
  }, id));
  assert.equal(response.status, 200);
  assert.equal(calls, 1);
});

test("LEVE HOME catalog images reach the furniture provider instead of failing the source allowlist", async () => {
  const id = "success-leve-home-place";
  const referenceImage = "https://levehome.ru/upload/pic/2000000055251/main/1.jpg";
  let catalogCalls = 0;
  let providerCalls = 0;
  globalThis.fetch = async (url, options) => {
    if (String(url) === referenceImage) {
      catalogCalls += 1;
      return new Response(Buffer.from(png.split(",")[1], "base64"), { headers: { "Content-Type": "image/png" } });
    }
    assert.equal(url, "https://api.openai.com/v1/images/edits");
    providerCalls += 1;
    assert.equal(options.body.getAll("image[]").length, 3);
    return Response.json({ data: [{ b64_json: png.split(",")[1] }], usage: { input_tokens: 11, output_tokens: 22, total_tokens: 33 } });
  };
  const response = await POST(request({
    operation: "place",
    prompt: "Добавь выбранный пуф",
    roomImage: png,
    referenceImage,
    pointEdit,
    placement: { x: 50, y: 50 },
  }, id));
  assert.equal(response.status, 200);
  assert.equal(catalogCalls, 1);
  assert.equal(providerCalls, 1);
});

test("moodboard builder accepts sixteen equal image references in one provider request", async () => {
  const id = "success-moodboard-builder";
  const before = await balance();
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls += 1;
    assert.equal(url, "https://api.openai.com/v1/images/edits");
    assert.equal(options.body.getAll("image[]").length, 16);
    assert.equal(options.body.get("size"), "1024x1536");
    const providerPrompt = String(options.body.get("prompt"));
    assert.match(providerPrompt, /Images 1–16 are equal material and visual references/);
    assert.match(providerPrompt, /never substitute or invent a material/);
    assert.match(providerPrompt, /Do not create an interior room/);
    return Response.json({ data: [{ b64_json: png.split(",")[1] }], usage: { input_tokens: 41, output_tokens: 22, total_tokens: 63 } });
  };
  const response = await POST(request({
    operation: "global_edit",
    prompt: "[template:moodboard-to-room; output:Материальный мудборд] Собрать material moodboard",
    roomImage: png,
    outputSize: "1024x1536",
    templateEdit: {
      templateId: "moodboard-builder",
      instructions: "Собрать все материалы в одну editorial-композицию.",
      outputLabel: "Материальный мудборд",
      referenceImages: Array.from({ length: 15 }, () => png),
    },
  }, id));
  assert.equal(response.status, 200);
  assert.equal(calls, 1);
  assert.equal(await generationCount(id), 1);
  assert.equal(await balance(), before - (await billing.quoteAiOperation("global_edit")).tokenCost);
});

test("planner camera adds a single generated reference to the materials tray", async () => {
  const { GET: listVisualizations, POST: takePhoto } = await import("../app/api/projects/[id]/visualizations/route.ts");
  const {GET: readMaterials, PUT: saveMaterials} = await import("../app/api/projects/[id]/materials-concept/route.ts");
  const projectId = "camera-project";
  const photoId = "ae1fdcd2-f895-4d8f-98fd-3afa9e78bce1";
  const endPoint = `https://roomdesign.com.ru/api/projects/${projectId}/visualizations`;
  const materials = endPoint.replace(/visualizations$/, "materials-concept");
  const headers = { Cookie: `room_session=${session}`, "Content-Type": "application/json" };
  const context = { params: Promise.resolve({ id: projectId }) };
  await database.prepare("INSERT INTO projects (id, user_id, tenant_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").bind(projectId, user.id, user.tenantId, "Camera test", now, now).run();
  const older = { id: "existing-reference", kind: "reference", title: "Существующий референс", x: 0, y: 0, width: 300, height: 300 };
  const saved = await saveMaterials(new Request(materials, {
    method: "PUT", headers,
    body: JSON.stringify({ revision: 0, document: { version: 1, nodes: [older], links: [], groups: [] } }),
  }), context);
  assert.equal(saved.status, 200);
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls += 1;
    assert.equal(url, "https://api.openai.com/v1/images/edits");
    assert.match(String(options.body.get("prompt")), /CAMERA AND GEOMETRY LOCK/);
    assert.match(String(options.body.get("prompt")), /"sheet":2/);
    assert.equal(options.body.getAll("image[]").length, 2);
    return Response.json({ data: [{ b64_json: png.split(",")[1] }] });
  };
  const capture = () => new Request(endPoint, {
    method: "POST",
    headers,
    body: JSON.stringify({ id: photoId, image: png, manifest: { sheet: 2, samples: [] }, references: [png] }),
  });
  const response = await takePhoto(capture(), context);
  assert.equal(response.status, 200, await response.clone().text());
  const result = await response.json();
  assert.equal(result.status, "ready");
  assert.equal(calls, 1);
  const listed = await listVisualizations(new Request(endPoint, { headers }), context);
  const { items } = await listed.json();
  assert.equal(items.length, 1);
  assert.equal(items[0].id, photoId);
  assert.equal(items[0].image, result.image);
  assert.match(items[0].source, /\/assets\/visual-source-/);
  assert.equal((await takePhoto(capture(), context)).status, 200);
  assert.equal(calls, 1);
  const board = await (await readMaterials(new Request(materials, { headers }), context)).json();
  assert.equal(board.revision, 2);
  const [latest, preserved] = board.document.nodes;
  assert.equal(board.document.nodes.length, 2);
  assert.equal(latest.kind, "reference");
  assert.equal(latest.generated, true);
  assert.equal(latest.trayOnly, true);
  assert.equal(latest.image, result.image);
  assert.equal(latest.originalImage, result.image);
  assert.deepEqual(preserved, older);
});

test("moodboard builder rejects a seventeenth input before reserve or provider", async () => {
  globalThis.fetch = () => { throw new Error("Provider must not be called"); };
  const before = await balance();
  const response = await POST(request({
    operation: "global_edit",
    prompt: "Слишком много материалов",
    roomImage: png,
    templateEdit: {
      templateId: "moodboard-builder",
      instructions: "Собрать мудборд.",
      outputLabel: "Материальный мудборд",
      referenceImages: Array.from({ length: 16 }, () => png),
    },
  }, "moodboard-too-many"));
  assert.equal(response.status, 400);
  assert.equal(await balance(), before);
});

test("furniture casting sends every item in one provider request and stores one final generation", async () => {
  const id = "success-furniture-casting";
  const before = await balance();
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls += 1;
    assert.equal(url, "https://api.openai.com/v1/images/edits");
    assert.equal(options.body.getAll("image[]").length, 4);
    assert.equal(options.body.get("mask"), null);
    assert.match(String(options.body.get("prompt")), /all 2 supplied furniture items together in one coherent image/);
    assert.match(String(options.body.get("prompt")), /Image 3 is furniture item 1/);
    assert.match(String(options.body.get("prompt")), /Image 4 is furniture item 2/);
    return Response.json({ data: [{ b64_json: png.split(",")[1] }], usage: { input_tokens: 21, output_tokens: 22, total_tokens: 43 } });
  };
  const response = await POST(request({
    operation: "place",
    prompt: "Мебельный кастинг: единый результат [items:2; final:yes]",
    roomImage: png,
    furnitureCasting: {
      markedImage: png,
      items: [
        { x: 30, y: 55, name: "Кровать", referenceImage: png },
        { x: 70, y: 65, name: "Пуф", referenceImage: png },
      ],
    },
  }, id));
  assert.equal(response.status, 200);
  assert.equal(calls, 1);
  assert.equal(await generationCount(id), 1);
  assert.deepEqual(await transactions(id), ["generation"]);
  assert.equal(await balance(), before - (await billing.quoteAiOperation("place")).tokenCost);
});

test("technical-lighting plan uses its default idea and sends the plan plus product references", async () => {
  const id = "success-lighting-plan";
  const before = await balance();
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls += 1;
    assert.equal(url, "https://api.openai.com/v1/images/edits");
    assert.ok(options.signal);
    assert.equal(options.body.getAll("image[]").length, 2);
    const providerPrompt = String(options.body.get("prompt"));
    assert.match(providerPrompt, /authoritative top-down technical ceiling lighting plan/);
    assert.match(providerPrompt, /3000 K/);
    assert.match(providerPrompt, /true night scene/);
    assert.match(providerPrompt, /strict non-rectangular polygon/);
    return Response.json({ data: [{ b64_json: png.split(",")[1] }], usage: { input_tokens: 31, output_tokens: 22, total_tokens: 53 } });
  };
  const response = await POST(request({
    operation: "plan_render",
    lightingPlan: {
      planImage: png,
      room: { width: 6000, length: 4500 },
      ceilingOutline: [
        { number: 1, xMm: 0, yMm: 0 },
        { number: 2, xMm: 6000, yMm: 0 },
        { number: 3, xMm: 6000, yMm: 4500 },
        { number: 4, xMm: 2500, yMm: 4500 },
        { number: 5, xMm: 2500, yMm: 2200 },
        { number: 6, xMm: 0, yMm: 2200 },
      ],
      referenceImages: [png],
      products: [{ name: "Трек 2 м", type: "track", widthMm: 35, lengthMm: 2000, source: "catalog" }],
      trackCount: 1,
      fixtureCount: 2,
      cctK: 3000,
      timeOfDay: "night",
    },
  }, id));
  assert.equal(response.status, 200);
  assert.equal(calls, 1);
  assert.equal(await generationCount(id), 1);
  assert.deepEqual(await transactions(id), ["generation"]);
  assert.equal(await balance(), before - (await billing.quoteAiOperation("plan_render")).tokenCost);
});

test("technical-lighting retries one explicit provider 5xx", async () => {
  const id = "retry-lighting-file-load";
  const before = await balance();
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls += 1;
    assert.equal(url, "https://api.openai.com/v1/images/edits");
    if (calls === 1) return Response.json({ error: { message: "temporary provider failure" } }, { status: 503 });
    return Response.json({ data: [{ b64_json: png.split(",")[1] }], usage: { input_tokens: 31, output_tokens: 22, total_tokens: 53 } });
  };
  const response = await POST(request({
    operation: "plan_render",
    lightingPlan: {
      planImage: png,
      referenceImages: [png],
      products: [{ name: "Трек", type: "track", widthMm: 35, lengthMm: 2000, source: "catalog" }],
      trackCount: 1,
      fixtureCount: 0,
      cctK: 3000,
      timeOfDay: "day",
    },
  }, id));
  assert.equal(response.status, 200);
  assert.equal(calls, 2);
  assert.equal(await generationCount(id), 1);
  assert.equal(await balance(), before - (await billing.quoteAiOperation("plan_render")).tokenCost);
});

test("technical-lighting image correction uses the current image, overlay and generic default idea", async () => {
  const id = "success-lighting-edit";
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls += 1;
    assert.equal(url, "https://api.openai.com/v1/images/edits");
    assert.ok(options.signal);
    assert.equal(options.body.getAll("image[]").length, 3);
    const providerPrompt = String(options.body.get("prompt"));
    assert.match(providerPrompt, /temporary technical-lighting overlay/);
    assert.match(providerPrompt, /daytime exterior/);
    assert.doesNotMatch(providerPrompt, /GoMoon/i);
    return Response.json({ data: [{ b64_json: png.split(",")[1] }], usage: { input_tokens: 27, output_tokens: 22, total_tokens: 49 } });
  };
  const response = await POST(request({
    operation: "place",
    roomImage: png,
    lightingEdit: {
      overlayImage: png,
      referenceImages: [png],
      products: [{ name: "Точечный светильник", type: "fixture", widthMm: 80, lengthMm: 80, source: "catalog" }],
      trackCount: 0,
      fixtureCount: 1,
      cctK: 4000,
      timeOfDay: "day",
    },
  }, id));
  assert.equal(response.status, 200);
  assert.equal(calls, 1);
  assert.equal(await generationCount(id), 1);
});

test("technical-lighting references require dimensions before token reservation", async () => {
  globalThis.fetch = () => { throw new Error("Provider must not be called"); };
  const before = await balance();
  const response = await POST(request({
    operation: "plan_render",
    lightingPlan: {
      planImage: png,
      products: [{ name: "Референс трека", type: "track", source: "reference" }],
      trackCount: 1,
      fixtureCount: 0,
      cctK: 3000,
      timeOfDay: "day",
    },
  }, "lighting-reference-without-dimensions"));
  assert.equal(response.status, 400);
  assert.equal(await balance(), before);
});

test("mixed technical-lighting and furniture payload is rejected before provider while furniture remains unchanged", async () => {
  let calls = 0;
  const before = await balance();
  globalThis.fetch = async () => { calls += 1; return Response.json({ data: [{ b64_json: png.split(",")[1] }] }); };
  const mixed = await POST(request({ ...operations[0].body, technicalLighting: true }, "mixed-lighting-furniture"));
  assert.equal(mixed.status, 400);
  assert.match((await mixed.json()).error, /Нельзя объединять/);
  assert.equal(calls, 0);
  assert.equal(await balance(), before);
  assert.equal((await POST(request(operations[0].body, "ordinary-furniture-after-mixed"))).status, 200);
  assert.equal(calls, 1);
});

test("Sharp loading is isolated to technical lighting", async () => {
  process.env.ROOM_DESIGN_TECHNICAL_SHARP_DISABLED = "1";
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; return Response.json({ data: [{ b64_json: png.split(",")[1] }] }); };
  try {
    assert.equal((await POST(request(globalEdit, "furniture-without-sharp"))).status, 200);
    const set = lightingSet(1, "sharp");
    const lighting = await POST(request({ technicalLighting: true, operation: "plan_render", lightingPlan: { planImage: png, ...set, trackCount: 1, fixtureCount: 0 } }, "lighting-without-sharp"));
    assert.equal(lighting.status, 400);
    assert.match((await lighting.json()).error, /технического света временно недоступен/);
    assert.equal(calls, 1);
  } finally { delete process.env.ROOM_DESIGN_TECHNICAL_SHARP_DISABLED; }
});

test("technical-lighting sends all 10 references and prompt indices match multipart order", async () => {
  for (const mode of ["plan", "edit"]) {
    const set = lightingSet(10, mode);
    const body = mode === "plan"
      ? { technicalLighting: true, operation: "plan_render", lightingPlan: { planImage: png, room: { width: 6000, length: 4500 }, ...set, trackCount: 1, fixtureCount: 9 } }
      : { technicalLighting: true, operation: "place", roomImage: png, lightingEdit: { overlayImage: png, ...set, trackCount: 1, fixtureCount: 9 } };
    globalThis.fetch = async (_url, options) => {
      assert.equal(options.body.getAll("image[]").length, mode === "plan" ? 11 : 12);
      const prompt = String(options.body.get("prompt"));
      const firstIndex = mode === "plan" ? 2 : 3;
      for (let index = 0; index < 10; index += 1) assert.match(prompt, new RegExp(`asset-${mode}-${index + 1}[^;]+изображение ${firstIndex + index}`));
      return Response.json({ data: [{ b64_json: png.split(",")[1] }] });
    };
    assert.equal((await POST(request(body, `ten-refs-${mode}`))).status, 200);
  }
});

test("technical-lighting accepts exactly 16 total images and rejects 17 before charge", async () => {
  const accepted = lightingSet(15, "limit");
  globalThis.fetch = async (_url, options) => { assert.equal(options.body.getAll("image[]").length, 16); return Response.json({ data: [{ b64_json: png.split(",")[1] }] }); };
  assert.equal((await POST(request({ technicalLighting: true, operation: "plan_render", lightingPlan: { planImage: png, ...accepted, trackCount: 1, fixtureCount: 14 } }, "limit-16"))).status, 200);
  const before = await balance();
  const rejected = lightingSet(16, "over-limit");
  globalThis.fetch = () => { throw new Error("Provider must not be called"); };
  const response = await POST(request({ technicalLighting: true, operation: "plan_render", lightingPlan: { planImage: png, ...rejected, trackCount: 1, fixtureCount: 15 } }, "limit-17"));
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /не более 15 референсов/);
  assert.equal(await balance(), before);
});

test("technical-lighting resolves a reopened tenant project asset", async () => {
  const projectId = "project-saved-123";
  const asset = "technical-reference-0";
  const bytes = Uint8Array.from(atob(png.split(",")[1]), (character) => character.charCodeAt(0));
  await auth.storage().put(`${auth.tenantStoragePrefix(user)}/projects/${projectId}/${asset}`, bytes, { httpMetadata: { contentType: "image/png" } });
  const set = { products: [{ assetId: "saved-asset", productId: "saved", name: "Saved", article: "S-1", type: "Светильник" }], referenceManifest: [{ assetId: "saved-asset", productId: "saved", article: "S-1", sourceKind: "project", source: `/api/projects/${projectId}/assets/${asset}` }] };
  globalThis.fetch = async (_url, options) => { assert.equal(options.body.getAll("image[]").length, 2); return Response.json({ data: [{ b64_json: png.split(",")[1] }] }); };
  assert.equal((await POST(request({ technicalLighting: true, operation: "plan_render", lightingPlan: { planImage: png, ...set, trackCount: 0, fixtureCount: 1 } }, "saved-project-asset"))).status, 200);
});

test("technical-lighting replays a completed result before reloading unavailable inputs", async () => {
  const id = "lighting-replay-before-inputs";
  const set = lightingSet(1, "replay");
  const body = { technicalLighting: true, operation: "plan_render", lightingPlan: { planImage: png, ...set, trackCount: 1, fixtureCount: 0 } };
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; return Response.json({ data: [{ b64_json: png.split(",")[1] }] }); };
  assert.equal((await POST(request(body, id))).status, 200);
  const replay = await POST(request({ ...body, lightingPlan: { ...body.lightingPlan, planImage: "/api/projects/missing/assets/missing" } }, id));
  assert.equal(replay.status, 200);
  assert.equal(replay.headers.get("x-generation-replayed"), "1");
  assert.equal(calls, 1);
});

test("technical-lighting status recovers a stored result after the original response is lost", async () => {
  const id = "lighting-lost-response-recovery";
  const set = lightingSet(1, "lost-response");
  const body = { technicalLighting: true, operation: "plan_render", lightingPlan: { planImage: png, ...set, trackCount: 1, fixtureCount: 0 } };
  const before = await balance();
  let providerCalls = 0;
  globalThis.fetch = async () => {
    providerCalls += 1;
    return Response.json({ data: [{ b64_json: png.split(",")[1] }], usage: { input_tokens: 31, output_tokens: 22, total_tokens: 53 } });
  };
  const lostResponse = await POST(request(body, id));
  assert.equal(lostResponse.status, 200);
  // Intentionally do not consume the original response body: this represents a
  // browser/proxy disconnect after the server has stored the generated image.
  const statusResponse = await generationStatus(new Request(`https://norr-club.testaimoblernorr.chatgpt.site/api/lighting/generate/status?operationId=${id}`, { headers: { Cookie: `room_session=${session}` } }));
  assert.equal(statusResponse.status, 200);
  const status = await statusResponse.json();
  assert.equal(status.status, "succeeded");
  assert.equal(status.operationId, id);
  assert.equal(status.imageUrl, `/api/account/generations/${id}`);
  const imageResponse = await generationImage(new Request(`https://norr-club.testaimoblernorr.chatgpt.site${status.imageUrl}`, { headers: { Cookie: `room_session=${session}` } }), { params: Promise.resolve({ id }) });
  assert.equal(imageResponse.status, 200);
  assert.equal((await imageResponse.arrayBuffer()).byteLength > 0, true);
  assert.equal(providerCalls, 1);
  assert.equal(await generationCount(id), 1);
  assert.equal(await balance(), before - (await billing.quoteAiOperation("plan_render")).tokenCost);
});

test("a repeated technical-lighting request while pending never reaches the provider twice", async () => {
  const id = "lighting-pending-repeat";
  const set = lightingSet(1, "pending-repeat");
  const body = { technicalLighting: true, operation: "plan_render", lightingPlan: { planImage: png, ...set, trackCount: 1, fixtureCount: 0 } };
  const before = await balance();
  let providerCalls = 0;
  let releaseProvider;
  let providerStarted;
  const started = new Promise((resolve) => { providerStarted = resolve; });
  globalThis.fetch = async () => {
    providerCalls += 1;
    providerStarted();
    return new Promise((resolve) => { releaseProvider = resolve; });
  };
  const firstRequest = POST(request(body, id));
  await started;
  const repeated = await POST(request(body, id));
  assert.equal(repeated.status, 202);
  assert.equal((await repeated.json()).status, "pending");
  assert.equal(providerCalls, 1);
  releaseProvider(Response.json({ data: [{ b64_json: png.split(",")[1] }], usage: { input_tokens: 31, output_tokens: 22, total_tokens: 53 } }));
  assert.equal((await firstRequest).status, 200);
  assert.equal(providerCalls, 1);
  assert.equal(await generationCount(id), 1);
  assert.equal(await balance(), before - (await billing.quoteAiOperation("plan_render")).tokenCost);
});

test("technical-lighting status reports an operation that exceeded its deadline as stuck", async () => {
  const id = "lighting-stuck-status";
  await registerTechnicalLightingOperation({ requestId: id, requestFingerprint: "b".repeat(64), operationType: "plan_render", userId: user.id, tenantId: user.tenantId });
  await database.prepare("UPDATE technical_lighting_operations SET created_at = ? WHERE request_id = ?").bind(new Date(Date.now() - 5 * 60 * 1000).toISOString(), id).run();
  const response = await generationStatus(new Request(`https://norr-club.testaimoblernorr.chatgpt.site/api/lighting/generate/status?operationId=${id}`, { headers: { Cookie: `room_session=${session}` } }));
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.status, "stuck");
  assert.match(payload.message, /зависшая.*не означает, что генерация прекратилась.*Повторный запрос провайдеру не отправлен/);
});

test("a late technical-lighting result replaces stuck status and remains recoverable", async () => {
  const id = "lighting-late-after-stuck";
  await registerTechnicalLightingOperation({ requestId: id, requestFingerprint: "c".repeat(64), operationType: "plan_render", userId: user.id, tenantId: user.tenantId });
  await database.prepare("UPDATE technical_lighting_operations SET created_at = ? WHERE request_id = ?").bind(new Date(Date.now() - 5 * 60 * 1000).toISOString(), id).run();
  const statusRequest = () => new Request(`https://norr-club.testaimoblernorr.chatgpt.site/api/lighting/generate/status?operationId=${id}`, { headers: { Cookie: `room_session=${session}` } });
  const delayed = await generationStatus(statusRequest());
  assert.equal((await delayed.json()).status, "stuck");
  const bytes = Uint8Array.from(atob(png.split(",")[1]), (character) => character.charCodeAt(0));
  const outputKey = `${auth.tenantStoragePrefix(user)}/generations/late/${id}.webp`;
  await auth.storage().put(outputKey, bytes, { httpMetadata: { contentType: "image/webp" } });
  await auth.recordGeneration(user, { id, operation: "plan_render", prompt: "late result", outputKey, contentType: "image/webp", bytes: bytes.byteLength });
  const completed = await generationStatus(statusRequest());
  const completedPayload = await completed.json();
  assert.equal(completedPayload.status, "succeeded");
  assert.equal(completedPayload.imageUrl, `/api/account/generations/${id}`);
  const imageResponse = await generationImage(new Request(`https://norr-club.testaimoblernorr.chatgpt.site${completedPayload.imageUrl}`, { headers: { Cookie: `room_session=${session}` } }), { params: Promise.resolve({ id }) });
  assert.equal(imageResponse.status, 200);
  assert.equal((await imageResponse.arrayBuffer()).byteLength, bytes.byteLength);
});

test("technical-lighting control request disables retry and unknown outcomes never retry", async () => {
  const set = lightingSet(1, "no-retry");
  const body = { technicalLighting: true, operation: "plan_render", lightingPlan: { planImage: png, ...set, trackCount: 1, fixtureCount: 0 } };
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; return Response.json({ error: { message: "temporary" } }, { status: 503 }); };
  assert.equal((await POST(request(body, "lighting-control-no-retry", { "X-Disable-Generation-Retry": "1" }))).status, 503);
  assert.equal(calls, 1);
  calls = 0;
  globalThis.fetch = async () => { calls += 1; throw new TypeError("connection closed after upload"); };
  const unknown = await POST(request(body, "lighting-unknown-no-retry"));
  assert.equal(unknown.status, 400);
  assert.equal(calls, 1);
  assert.match((await unknown.json()).error, /дубликат/);
});

test('a broken furniture-provider connection has a readable error, refunds, and never resubmits automatically',async()=>{
 const id='material-connection-reset',before=await balance();let calls=0;
 globalThis.fetch=async()=>{calls++;throw new TypeError('fetch failed',{cause:Object.assign(new Error('socket reset'),{code:'ECONNRESET'})});};
 const response=await POST(request(operations[0].body,id)),payload=await response.json();
 assert.equal(response.status,502);
 assert.match(payload.error,/соединение с сервисом генерации/);
 assert.doesNotMatch(payload.error,/fetch failed/);
 assert.equal(calls,1);
 assert.equal(await balance(),before);
 assert.deepEqual(await transactions(id),['generation','refund']);
 assert.equal(await generationCount(id),0);
});
