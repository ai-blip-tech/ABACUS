import PptxGenJS from "pptxgenjs";
import {
  CabinetSlide,
  ESCAPADE as colors,
  brandImage,
  fittedImage,
  placeProduct,
  writeSpecification,
  roomDesignProposalBrand,
} from "@/room-design-planner/cabinet-specification-pptx";
import type { ProposalFactoryProfile } from "@/lib/proposal-brand";
import { floorTextureUrl } from "@/app/measured-plan/editor/floor-tile-card";
import { report, cost, money, num, type Project, type Line } from "./report";
import { WallDrawing } from "@/app/wall-elevations/print/drawing";
import { Floor, Elevation, renderDrawing } from "./drawings";

export type Branding = { name: string; logo: string };
type Details = {
  design?: string;
  dimensions?: string;
  finish?: string;
  collection?: string;
  image?: string;
  interior?: string;
  price?: number;
};
const endpoint = "/favorites/specification/item?";
async function load<T>(path: string, signal: AbortSignal): Promise<T | undefined> {
  try {
    const r = await fetch(endpoint + path, { signal });
    if (r.ok) return await r.json();
  } catch {
    signal.throwIfAborted();
  }
}
const size = (line: Line) => num(line.product.widthMm) + " × " + num(line.product.heightMm) + " мм";
export async function build(project: Project, brand: Branding, signal: AbortSignal) {
  const { items, floorItems, floorUsage, walls } = report(project);
  const pptx = new PptxGenJS();
  const W = 11.6929,
    H = 8.2677;
  pptx.defineLayout({ name: "A4", width: W, height: H });
  pptx.layout = "A4";
  const custom = !!(brand.name || brand.logo);
  const name = custom ? brand.name : roomDesignProposalBrand.name;
  pptx.author = name;
  pptx.company = name;
  pptx.title = "Керамогранит · " + project.name;
  pptx.theme = { headFontFace: "Georgia", bodyFontFace: "Arial" };
  const slides: HTMLElement[] = [];
  const images = new Map<string, Promise<string>>();
  const picture = (src: string) => {
    if (!images.has(src)) {
      const url = new URL(src, location.href);
      if (url.origin !== location.origin) throw Error("Недоступно изображение каталога.");
      images.set(src, brandImage(url.href));
    }
    return images.get(src)!;
  };
  const image = async (src?: string) =>
    src
      ? picture(src)
          .then(fittedImage)
          .catch(() => undefined)
      : undefined;
  const logo = brand.logo ? await fittedImage(brand.logo) : undefined;
  const cover = new CabinetSlide(pptx, (s) => s, "F6F2EA", "Обложка", colors.ink);
  slides.push(cover.preview);
  if (!custom) {
    cover.addImage(await picture("/proposal/room-design-album-art.svg"), 0, 0, W, H, "Room Design");
    cover.addText("ИНСТРУМЕНТ СОЗДАНИЯ ДИЗАЙН-ПРОЕКТА", 0.44, 1.64, 6, 0.2, {
      fontSize: 7,
      charSpacing: 1.25,
    });
    cover.addText("Увидеть пространство иначе.", 8.4, 6.56, 3.01, 0.24, { fontSize: 7, charSpacing: 0.85 });
  } else {
    if (logo) placeProduct(cover, logo, 0.7, 1.4, 6.2, 4.5, name);
    cover.addText(name, 0.7, logo ? 6 : 3, 6.2, 1, { fontFace: "Georgia", fontSize: 34, align: "center" });
    cover.addRule(8.4, 2.7, 2.9, colors.olive, 1);
  }
  cover.addText("КОММЕРЧЕСКОЕ\nПРЕДЛОЖЕНИЕ", 8.4, 3.03, 3.1, 0.99, { fontFace: "Georgia", fontSize: 21 });
  cover.addText("Керамогранит", 8.4, 4.31, 2.9, 0.3, { fontSize: 13, bold: true });
  cover.addText(project.name, 8.4, 4.72, 2.95, 0.4, { fontSize: 11 });
  cover.addText(new Date().toLocaleDateString("ru-RU", { dateStyle: "long" }), 8.4, 5.18, 2.95, 0.24, {
    fontSize: 9,
    color: colors.muted,
  });
  function slide(label: string, title: string) {
    signal.throwIfAborted();
    const page = new CabinetSlide(pptx, (s) => s, colors.paper, label, colors.ink);
    slides.push(page.preview);
    if (logo) placeProduct(page, logo, 0.33, 0.08, 1.35, 0.47, name);
    page.addText(name, logo ? 1.85 : 0.33, 0.18, 4, 0.32, {
      fontFace: "Georgia",
      fontSize: 14,
      charSpacing: 1.5,
    });
    page.addText((project.name + " / " + label).toUpperCase(), 6, 0.22, 5.36, 0.22, {
      fontSize: 7,
      align: "right",
      color: colors.muted,
    });
    page.addRule(0.33, 0.65, 11.02, colors.line, 0.65);
    page.addText(title, 0.33, 0.84, 11.02, 0.65, { fontFace: "Georgia", fontSize: 29 });
    page.addText(custom ? name : roomDesignProposalBrand.domain.toUpperCase(), 0.33, 7.85, 6, 0.19, {
      fontSize: 7,
      color: colors.header,
    });
    page.addText(String(slides.length), 10.3, 7.8, 1, 0.25, { align: "right", fontSize: 9 });
    return page;
  }
  const factories = [...new Set(items.map(line => line.brand).filter(Boolean))];
  if (factories.length) {
    table("Фабрики", "Фабрики проекта", ["Фабрика"], factories.map(f => [f]), [1]);
  }
  for (const factory of factories) {
    const group = items.filter(line => line.brand === factory);
    const profile = await load<ProposalFactoryProfile>("factory=" + encodeURIComponent(factory), signal);
    const page = slide("О фабрике", profile?.name || factory);
    const [mark, hero] = await Promise.all([image(profile?.logo), image(profile?.hero?.src)]);
    if (mark) placeProduct(page, mark, 0.4, 1.83, 3.2, 1.1, factory);
    page.addText(profile?.origin.join(" · ") || "Материалы проекта", 0.4, 3.1, 4.8, 0.34, {
      fontSize: 10,
      color: colors.olive,
      bold: true,
    });
    page.addText(
      profile?.intro ||
        group
          .slice(0, 6)
          .map((l) => l.name)
          .join("\n"),
      0.4,
      3.65,
      4.85,
      3.35,
      { fontSize: 12, valign: "top", color: colors.muted },
    );
    const illustration = hero || (await image(group[0].product.image));
    if (illustration) placeProduct(page, illustration, 5.6, 1.78, 5.65, 5.31, factory);
    if (hero)
      page.addText(profile?.hero?.caption || "", 5.6, 7.18, 5.65, 0.35, {
        fontSize: 8,
        color: colors.muted,
      });
  }
  const detailsById = new Map<string, Details | undefined>();
  async function materialCard(line: Line, section: string) {
    const p = line.product;
    if (!detailsById.has(line.id)) {
      const href = "/catalog/products/" + p.partner + "/" + encodeURIComponent(p.externalId);
      detailsById.set(line.id, await load<Details>("href=" + encodeURIComponent(href), signal));
    }
    const details = detailsById.get(line.id);
    if (details?.price && details.price > 0) line.price = details.price;
    const card = slide(section, line.name);
    const [photo, interior] = await Promise.all([
      image(p.tile ? floorTextureUrl(p.tile) : p.image),
      image(details?.interior),
    ]);
    const main = photo || (await image(details?.image));
    card.addBackground(0.33, 1.78, 5.3, 5.53, colors.panel, 0.2);
    if (main) placeProduct(card, main, 0.53, 1.98, 4.9, 5.13, line.name);
    else card.addText("Фото недоступно", 0.53, 4, 4.9, 0.4, { align: "center", color: colors.muted });
    const fields = [
      ["Фабрика", line.brand],
      ["Артикул", line.article],
      ["Коллекция", details?.collection || p?.collection],
      ["Дизайн", details?.design],
      ["Поверхность", details?.finish || p.tile?.surfaceFinish],
      ["Размер", details?.dimensions || size(line)],
      ["Цена за " + line.unit, money(line.price)],
      [
        "К закупке",
        num(line.quantity) +
          " " +
          line.unit +
          (" · " + line.count + " шт."),
      ],
      ["Уложено", num(line.area) + " м²"],
      ["Стоимость", money(cost(line))],
    ].filter((row) => row[1]);
    fields.forEach(([label, value], i) => {
      const y = 1.84 + i * 0.44;
      card.addText(label!, 6, y, 1.49, 0.39, { fontSize: 9, color: colors.muted });
      card.addText(value!, 7.52, y, 3.77, 0.39, { fontSize: 11, bold: i === fields.length - 1 });
      card.addRule(6, y + 0.41, 5.29, colors.line, 0.45);
    });
    if (interior) {
      const y = 1.97 + fields.length * 0.44;
      placeProduct(card, interior, 6, y, 5.29, 7.26 - y, "Интерьер коллекции");
      card.addText("Интерьер коллекции", 6, 7.31, 5.29, 0.21, {
        fontSize: 7,
        color: colors.muted,
        align: "center",
      });
    }
  }
  const plan = slide("План проекта", "План напольных покрытий");
  placeProduct(
    plan,
    await renderDrawing(<Floor project={project} wallIds={new Set(walls.map(w => w.surface.id))} />, picture),
    0.34,
    1.59,
    11,
    5.87,
    "План с размерами",
  );
  plan.addText("Размеры в миллиметрах", 0.36, 7.48, 10, 0.22, { fontSize: 8, color: colors.muted });
  for (const line of floorItems) await materialCard(line, "Напольные покрытия");
  if (floorUsage.length) {
    table("Напольные покрытия", "Раскладка пола по участкам",
      ["Помещение и участок", "Артикул", "Раскладка", "Уложено", "Шт.", "Подрезка"],
      floorUsage.map(r => [r.location, r.product.article || r.product.externalId, r.method, num(r.area) + " м²", String(r.count), String(r.cut)]),
      [0.29, 0.16, 0.25, 0.12, 0.07, 0.11]);
    specification("Напольные покрытия", "Спецификация напольных покрытий", floorItems);
  }

  for (const wall of walls) {
    const drawings = wall.drawings.length ? wall.drawings.map(face => <WallDrawing key={face.id} wall={face} />)
      : [<Elevation key={wall.surface.id} surface={wall.surface} />];
    for (const [index, drawing] of drawings.entries()) {
      const title = wall.title + (drawings.length > 1 ? " · часть " + (index + 1) : "");
      const page = slide("Развёртка стены", title);
      placeProduct(page, await renderDrawing(drawing, picture), 0.34, 1.62, 11, 5.91, title);
    }
    for (const line of wall.items) await materialCard(line, wall.title);
    specification(wall.title, "Спецификация стены", wall.items);
  }

  function table(
    label: string,
    title: string,
    header: string[],
    rows: string[][],
    widths: number[],
    foot?: (page: CabinetSlide) => void,
  ) {
    for (let i = 0; i < rows.length; i += 9) {
      const page = slide(
        label,
        title + (rows.length > 9 ? " · " + (1 + i / 9) + " / " + Math.ceil(rows.length / 9) : ""),
      );
      const cells = [header, ...rows.slice(i, i + 9)].map((row, j) =>
        row.map((text, k) => ({
          text,
          options: {
            bold: j === 0,
            color: j === 0 ? colors.olive : colors.ink,
            align: row.length > 1 && k >= row.length - 2 ? ("right" as const) : ("left" as const),
          },
        })),
      );
      page.addTable(cells, 0.36, 1.75, 10.98, 0.46, 8.6, widths, colors.line);
      if (i + 9 >= rows.length) foot?.(page);
    }
  }
  function specification(section: string, title: string, lines: Line[]) {
    const total = lines.reduce((acc, line) => acc + cost(line), 0);
    const missing = lines.some(line => !line.price);
    table(section, title,
      ["Фабрика / артикул", "Материал", "Формат", "Шт.", "К закупке", "Цена за ед.", "Сумма"],
      lines.map((l) => [
        l.brand + "\n" + l.article,
        l.name,
        size(l),
        String(l.count),
        num(l.quantity) + " " + l.unit,
        money(l.price),
        money(cost(l)),
      ]),
      [0.16, 0.24, 0.13, 0.05, 0.12, 0.14, 0.16],
      (page) => {
        page.addText(missing ? "Сумма по позициям с ценой" : "Итого", 0.38, 6.55, 5.9, 0.48, {
          fontSize: 14,
          color: colors.olive,
        });
        page.addText(money(total), 6.35, 6.49, 4.98, 0.57, {
          fontSize: 25,
          fontFace: "Georgia",
          align: "right",
        });
        page.addText(
          (missing ? "Позиции по запросу в сумму не включены. " : "") +
            "Плитка рассчитана по полным плитам без дополнительного запаса.",
          0.38,
          7.18,
          10.88,
          0.32,
          { fontSize: 9, color: colors.muted },
        );
      },
    );
  }
  for (const line of items) {
    const price = detailsById.get(line.id)?.price;
    if (price && price > 0) line.price = price;
  }
  if (items.length) specification("Пол и стены", "Общая спецификация", items);
  else slide("Общая спецификация", "На плане пока нет керамогранита");
  return { slides, file: await writeSpecification(pptx) };
}
