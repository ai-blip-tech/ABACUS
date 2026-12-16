import "server-only";

const imageTypes = new Set(["image/png", "image/jpeg", "image/webp"]);
const catalogHosts = ["norrmobler.ru", "levehome.ru", "rom-divan.ru", "gomoon.ru"];

function allowed(url: URL) {
  return url.protocol === "https:" && !url.username && !url.password && (!url.port || url.port === "443")
    && catalogHosts.some(host => url.hostname === host || url.hostname.endsWith(`.${host}`));
}

export async function publicCatalogImageResponse(source: string, maxBytes = 20_000_000) {
  let url = new URL(source);
  const signal = AbortSignal.timeout(20_000);
  for (let hop = 0; hop < 4; hop++) {
    if (!allowed(url)) throw new Error("Источник фото не поддерживается.");
    const response = await fetch(url, {
      redirect: "manual", signal,
      headers: { Accept: "image/png,image/jpeg,image/webp", "User-Agent": "ROOM-design-catalog/1.0" },
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location) throw new Error("Некорректный ответ каталога.");
      url = new URL(location, url);
      continue;
    }
    const type = response.headers.get("content-type")?.split(";")[0] || "";
    if (!response.ok || !response.body || !imageTypes.has(type)) {
      await response.body?.cancel();
      throw new Error("Не удалось загрузить фото товара.");
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) {
        await reader.cancel();
        throw new Error("Фото товара превышает допустимый размер.");
      }
      chunks.push(value);
    }
    if (!size) throw new Error("Пустое фото товара.");
    const image = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      image.set(chunk, offset);
      offset += chunk.length;
    }
    return new Response(image, { headers: {
      "Content-Type": type, "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff",
    } });
  }
  throw new Error("Не удалось загрузить фото товара.");
}
