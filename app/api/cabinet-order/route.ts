import { lightingCard, lightingModel, isLightingBrand } from "@/lib/lighting-source";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import nodemailer from "nodemailer";
import { CABINET_ORDER_RECIPIENT, CATALOG_MODEL_REQUEST_INTENT, cabinetOrderTopics, isCabinetOrderPhone } from "@/lib/cabinet-order";
import { catalogFactoryPriceEur, fugaRetailQuote } from "@/lib/fuga-catalog-price";
import { fugaCatalogGroup, fugaCatalogMember } from "@/lib/fuga-catalog-groups";
import { loadFurnitureCatalog, type FurnitureCatalogProduct } from "@/lib/furniture-catalog";
import { lumenProduct, lumenRetailQuote } from "@/lib/lumen-center-source";
import { laudarteProduct, laudarteRetailQuote, loadLaudarteCatalogProduct } from "@/lib/laudarte-source";
import { caliaItaliaPreviewEnabled } from "@/lib/calia-italia";
import { loadCaliaItaliaSelection } from "@/lib/calia-italia-source";
import { loadGiovannettiSelection } from "@/lib/giovannetti-source";
import { loadCattelanSelection } from "@/lib/cattelan-italia-source";
import { loadWendelboSelection } from "@/lib/wendelbo-source";
import { loadNaturedesignSelection } from "@/lib/naturedesign-source";
import { loadSaloniSelection } from "@/lib/saloni-source";
import { loadUnitedAlabasterCatalogProduct, unitedAlabasterProduct, unitedAlabasterRetailQuote } from "@/lib/united-alabaster-source";
import { laudarteFinishes } from "@/lib/laudarte-catalog";
import { ceramicProductDetails, findPublicCeramicProduct } from "@/lib/public-ceramic-catalog";
import { publicProductByRoute, publicProductHref } from "@/lib/public-catalog";
import { catalogFactoryBaseSelection, catalogFactoryVariant } from "@/lib/public-product-variants";

export const runtime = "nodejs";

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_PHOTO_BYTES + 64 * 1024;
const emailPattern = /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/u;

function getMailSettings() {
  const smtpUrl = process.env.ROOM_DESIGN_ORDER_SMTP_URL;
  const from = process.env.ROOM_DESIGN_ORDER_FROM;
  return { smtpUrl, from, preview: !smtpUrl && process.env.NODE_ENV === "development" };
}

export async function HEAD() {
  const { smtpUrl, from, preview } = getMailSettings();
  return new Response(null, {
    status: preview || (smtpUrl && from) ? 204 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const protocol = forwardedProtocol === "https" || forwardedProtocol === "http" ? forwardedProtocol + ":" : url.protocol;
  if (origin !== url.origin && (!host || origin !== protocol + "//" + host)) {
    return Response.json({ error: "Откройте форму в Room Design и попробуйте ещё раз." }, { status: 403 });
  }

  const type = request.headers.get("content-type") || "";
  if (!type.startsWith("multipart/form-data;")) {
    return Response.json({ error: "Не удалось прочитать данные заказа." }, { status: 400 });
  }

  let form: FormData;
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error("Empty order");
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_REQUEST_BYTES) {
        await reader.cancel();
        return Response.json({ error: "Заявка слишком большая." }, { status: 413 });
      }
      chunks.push(value);
    }
    form = await new Response(Buffer.concat(chunks), { headers: { "Content-Type": type } }).formData();
  } catch {
    return Response.json({ error: "Не удалось прочитать данные заказа." }, { status: 400 });
  }

  const field = (key: string, max: number) => {
    const value = form.get(key);
    return typeof value === "string" ? value.trim().slice(0, max) : "";
  };
  const name = field("name", 80);
  const phone = field("phone", 35);
  const email = field("email", 120);
  const product = field("productName", 150);
  const catalogSource = field("catalogSource", 24);
  const catalogId = field("catalogId", 128);
  const catalogVariant = field("catalogVariant", 96);
  const catalogFinishes = field("catalogFinishes", 2000);
  const isModelRequest = field("intent", 24) === CATALOG_MODEL_REQUEST_INTENT;
  if (!name || !isCabinetOrderPhone(phone)) {
    return Response.json({ error: "Укажите имя и корректный номер телефона." }, { status: 400 });
  }
  if ((isModelRequest || email) && !emailPattern.test(email)) {
    return Response.json({ error: "Проверьте адрес электронной почты." }, { status: 400 });
  }
  let matrixProduct: Awaited<ReturnType<typeof loadNaturedesignSelection | typeof loadCaliaItaliaSelection | typeof loadGiovannettiSelection | typeof loadWendelboSelection | typeof loadCattelanSelection>> = null;
  let saloni: Awaited<ReturnType<typeof loadSaloniSelection>> = null;
  let catalogProduct: FurnitureCatalogProduct | null = null;
  let ceramic: ReturnType<typeof ceramicProductDetails> | undefined;
  if (isModelRequest || catalogSource || catalogId) {
    if ((!isLightingBrand(catalogSource) && catalogSource !== "norrmobler" && catalogSource !== "leve-home" && catalogSource !== "lumen-center" && catalogSource !== "laudarte" && catalogSource !== "united-alabaster" && catalogSource !== "naturedesign" && catalogSource !== "calia-italia" && catalogSource !== "giovannetti" && catalogSource !== "wendelbo" && catalogSource !== "cattelan-italia" && catalogSource !== "saloni") || !catalogId) {
      return Response.json({ error: "Выберите товар из каталога." }, { status: 400 });
    }
    try {
      if (catalogSource === "saloni") {
        const requestedFinishes = new URLSearchParams(catalogFinishes);
        const fabric = requestedFinishes.get("fabric");
        if (catalogFinishes && (!fabric || requestedFinishes.size !== 1)) {
          return Response.json({ error: "Проверьте выбранную ткань." }, { status: 400 });
        }
        saloni = await loadSaloniSelection(catalogId, catalogVariant || undefined, fabric ?? undefined);
        if (!saloni && (catalogVariant || fabric)) return Response.json({ error: "Эта комплектация недоступна. Выберите вариант снова." }, { status: 400 });
        catalogProduct = saloni?.product ?? null;
      } else if (isLightingBrand(catalogSource)) {
        catalogProduct = await lightingCard(catalogSource, catalogId, catalogVariant);
      } else if (catalogSource === "laudarte") {
        catalogProduct = await loadLaudarteCatalogProduct(catalogId);
      } else if (catalogSource === "united-alabaster") {
        catalogProduct = await loadUnitedAlabasterCatalogProduct(catalogId);
      } else if (catalogSource === "naturedesign" || catalogSource === "calia-italia" || catalogSource === "giovannetti" || catalogSource === "wendelbo" || catalogSource === "cattelan-italia") {
        const loadSelection = {
          naturedesign: loadNaturedesignSelection,
          "calia-italia": loadCaliaItaliaSelection,
          giovannetti: loadGiovannettiSelection,
          wendelbo: loadWendelboSelection,
          "cattelan-italia": loadCattelanSelection,
        }[catalogSource];
        matrixProduct = await loadSelection(catalogId, catalogVariant || undefined);
        if (!matrixProduct && catalogVariant) return Response.json({ error: "Эта комплектация недоступна. Выберите вариант снова." }, { status: 400 });
        catalogProduct = matrixProduct?.product ?? null;
      } else {
        const { products, unavailableSources } = await loadFurnitureCatalog();
        catalogProduct = publicProductByRoute(products, catalogSource, catalogId);
        if (!catalogProduct && catalogSource === "norrmobler" && !isModelRequest && !catalogVariant && !catalogFinishes && /^\d{1,20}$/.test(catalogId)) {
          const tile = await findPublicCeramicProduct(catalogId);
          if (tile) {
            catalogProduct = tile;
            ceramic = ceramicProductDetails(tile);
          }
        }
        if (!ceramic && unavailableSources.includes(catalogSource)) throw new Error("Source unavailable");
        if (catalogProduct && catalogVariant) catalogProduct = fugaCatalogMember(products, catalogProduct, catalogVariant) ?? catalogProduct;
      }
    } catch {
      return Response.json({ error: "Каталог временно недоступен. Попробуйте позже." }, { status: 503 });
    }
    if (!catalogProduct) return Response.json({ error: "Товар больше не доступен в каталоге." }, { status: 404 });
  } else if (!product || !field("construction", 400)) {
    return Response.json({ error: "Вернитесь в конфигуратор и выберите товар." }, { status: 400 });
  }
  const laudarte = catalogProduct?.source === "laudarte" ? laudarteProduct(catalogProduct.sourceId) : undefined;
  const unitedAlabaster = catalogProduct?.source === "united-alabaster" ? unitedAlabasterProduct(catalogProduct.sourceId) : undefined;
  const configurable = laudarte ?? unitedAlabaster;
  const local = catalogProduct?.source === "lumen-center" ? lumenProduct(catalogProduct.sourceId) : configurable ?? (catalogProduct && lightingModel(catalogProduct.source, catalogProduct.sourceId));
  const finishes = configurable ? laudarteFinishes(configurable, catalogFinishes) : undefined;
  if (!saloni && catalogFinishes && (!finishes?.query || [...new URLSearchParams(catalogFinishes)].length !== finishes.selected.length)) {
    return Response.json({ error: "Обновите карточку и выберите отделки снова." }, { status: 400 });
  }
  const selection = local?.variants.find(option => option.sku === (catalogVariant || (catalogSource === "and-costa" && catalogProduct?.article) || local.variants[0].sku));
  const variant = !local && catalogVariant && catalogProduct
    ? catalogFactoryVariant(catalogProduct, catalogVariant) : undefined;
  if (catalogVariant && !variant && !selection && !matrixProduct && !saloni?.variant) {
    return Response.json({ error: "Эта комплектация недоступна. Обновите карточку и выберите вариант снова." }, { status: 400 });
  }

  const photo = form.get("photo");
  let attachment: Buffer | undefined;
  if (!catalogProduct && photo instanceof File) {
    if (photo.type !== "image/jpeg" || photo.size < 4 || photo.size > MAX_PHOTO_BYTES) {
      return Response.json({ error: "Не удалось приложить изображение товара." }, { status: 400 });
    }
    attachment = Buffer.from(await photo.arrayBuffer());
    if (attachment[0] !== 0xff || attachment[1] !== 0xd8) {
      return Response.json({ error: "Не удалось прочитать изображение товара." }, { status: 400 });
    }
  }

  const questions = cabinetOrderTopics.filter(topic => form.getAll("topics").includes(topic));
  const dimensions = !selection && catalogProduct
    ? [catalogProduct.widthMm, catalogProduct.depthMm, catalogProduct.heightMm]
    : undefined;
  const priceEur = isModelRequest || !catalogProduct ? undefined
    : catalogFactoryPriceEur(variant?.id ?? catalogFactoryBaseSelection(catalogProduct));
  const lightingQuote = unitedAlabaster ? unitedAlabasterRetailQuote : laudarte ? laudarteRetailQuote : lumenRetailQuote;
  const quote = catalogProduct && isLightingBrand(catalogProduct.source) ? null : selection && !isModelRequest && !finishes?.query ? await lightingQuote(selection.sku)
    : priceEur === undefined ? null : await fugaRetailQuote(priceEur);
  const catalogPrice = isModelRequest || finishes?.query ? undefined
    : catalogSource === "101-copenhagen" ? catalogProduct?.price
    : variant || selection || priceEur !== undefined ? quote?.rubles : catalogProduct?.price;
  const selectedId = matrixProduct?.variant?.id ?? saloni?.variant?.id ?? selection?.sku ?? variant?.id;
  const grouped = catalogProduct && fugaCatalogGroup(catalogProduct);
  const published = grouped?.find(member => member.article === catalogProduct?.article && member.variant === selectedId);
  const customFinish = Boolean(grouped && selectedId && !published);
  const card = grouped && catalogProduct ? { source: catalogProduct.source, sourceId: grouped[0].sourceId } : catalogProduct;
  const cardParams = new URLSearchParams();
  if (selectedId) cardParams.set("variant", selectedId);
  if (finishes?.query) cardParams.set("finishes", finishes.query);
  if (saloni?.selectedFabric) cardParams.set("fabric", saloni.selectedFabric);
  const productRows = catalogProduct ? [
    ["Товар", catalogProduct.name], ["Бренд", catalogProduct.brand], [catalogSource === "vibia" ? "Базовый код" : customFinish || (unitedAlabaster && finishes?.query) ? "Артикул базовой модели" : "Артикул", selection?.article ?? selection?.sku ?? catalogProduct.article],
    ["Код фабрики", variant?.code],
    ["Комплектация Saloni", saloni?.variant?.entry.label],
    ["Категория ткани", saloni?.variant?.finish],
    ["Ткань", saloni?.selectedFabric],
    ...(matrixProduct?.variant ? [
      ["Коллекция", matrixProduct.item.collection],
      ["Комплектация Room Design", matrixProduct.variant.id],
      ["Размеры / схема", matrixProduct.variant.size],
      ["Отделка", matrixProduct.variant.finish],
      ...matrixProduct.variant.specs.map(({ name, value }) => [name, value]),
      ["Статус", matrixProduct.product.price ? "Наличие уточняется" : "Запрос на уточнение"],
      ["Единица цены", matrixProduct.product.priceUnit],
    ] : []),
    [ceramic ? "Формат" : "Ш × Г × В", ceramic?.dimensions ?? (matrixProduct ? "" : variant?.dimensions || (dimensions?.some(Boolean) ? dimensions.map(value => value || "—").join(" × ") + " мм" : ""))],
    ["Поверхность", ceramic?.finish],
    ["Отделка по прайсу", variant?.finish],
    ["Размер", isLightingBrand(catalogSource) ? selection?.specs.find(spec => spec.name === "Размеры")?.value : selection?.size], [configurable || isLightingBrand(catalogSource) ? "Исполнение" : "Отделка", selection?.finish], ["Фабричные отделки", finishes?.label], ["Свет", selection?.light],
    ["Материал", variant || selection || matrixProduct ? "" : catalogProduct.material], ["Цвет", variant || selection ? "" : catalogProduct.color],
    ["Стоимость", ceramic?.priceLabel ?? (catalogPrice ? `${catalogPrice.toLocaleString("ru-RU")} ₽` : !isModelRequest && (selection || variant || priceEur !== undefined) ? "По запросу" : "")],
    ["Прайс", catalogProduct.priceNotice],
    ["Курс ЦБ от", matrixProduct?.effectiveDate ?? quote?.effectiveDate],
    ["Карточка Room Design", `https://roomdesign.com.ru${publicProductHref(card ?? catalogProduct)}${cardParams.size ? `?${cardParams}` : ""}`],
    ["Карточка партнёра", catalogProduct.url], ["Фото", finishes?.image ?? selection?.image ?? catalogProduct.image],
  ] : [
    ["Товар", product],
    ["Ш × Г × В", field("dimensions", 100)], ["Отделка", field("finish", 2500)],
    ["Конструкция", field("construction", 400)], ["Стоимость", field("price", 120)],
  ];
  const rows = isModelRequest ? [
    ["Имя", name], ["Телефон", phone], ["Почта для ответа", email], ...productRows, ["Комментарий", field("note", 500)],
  ] : [
    ["Имя", name], ["Телефон", phone], ["Почта", email], ...productRows,
    ["Желаемый срок", field("deadline", 80)], ["Ориентировочный бюджет", field("budget", 100)],
    ["Город доставки", field("city", 100)], ["Комментарий", field("note", 800)],
    ["Вопросы к фабрике", questions.join(", ")], ["Свой вопрос", field("extra", 500)],
  ];
  const { smtpUrl, from, preview: configuredPreview } = getMailSettings();
  const preview = configuredPreview || (catalogProduct?.source === "calia-italia" && caliaItaliaPreviewEnabled())
    || (process.env.NODE_ENV === "development" && Boolean(unitedAlabaster || matrixProduct));
  if (!preview && (!smtpUrl || !from)) {
    return Response.json({ error: "Отправка заявок пока недоступна. Попробуйте позже." }, { status: 503 });
  }

  const message = {
    from: from || "preview@roomdesign.com.ru",
    to: CABINET_ORDER_RECIPIENT,
    replyTo: email || undefined,
    subject: isModelRequest ? "Запрос 3D-модели · Room Design" : catalogProduct ? "Заказ из каталога · Room Design" : "Заказ товара · Room Design",
    text: rows.filter(([, value]) => value).map(([label, value]) => label + ": " + value).join("\n"),
    attachments: attachment ? [{ filename: "room-design-cabinet.jpg", content: attachment, contentType: "image/jpeg" }] : [],
  };
  try {
    if (preview) {
      const mail = await nodemailer.createTransport({ streamTransport: true, buffer: true }).sendMail(message);
      const outbox = resolve(process.env.ROOM_DESIGN_DATA_DIR || process.env.DATA_DIR || "data", "storage", "order-preview");
      await mkdir(outbox, { recursive: true, mode: 0o700 });
      await writeFile(resolve(outbox, randomUUID() + ".eml"), mail.message, { mode: 0o600 });
    } else {
      await nodemailer.createTransport({ url: smtpUrl, requireTLS: true, connectionTimeout: 8000, socketTimeout: 12000 }).sendMail(message);
    }
    return Response.json({ ok: true, preview });
  } catch {
    return Response.json({ error: "Не удалось отправить заявку. Проверьте данные и попробуйте ещё раз." }, { status: 502 });
  }
}
