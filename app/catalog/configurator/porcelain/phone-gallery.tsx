import { useEffect, useState } from "react";
import { FavoriteHeart } from "@/app/catalog/product-favorite";
import {
  readFavoriteRenderIds,
  saveFavoriteRender,
  removeFavoriteRender,
  watchRenderFavorites,
} from "@/public/in-my-room/render-favorites.mjs";

export type Shot = {
  id: string;
  image: string | null;
  source: string;
  status: string;
  created_at: string;
};
export async function listShots(project: string): Promise<Shot[]> {
  const res = await fetch(
    "/api/projects/" + encodeURIComponent(project) + "/visualizations",
    { cache: "no-store" },
  );
  if (!res.ok) throw Error("Не удалось открыть снимки этого проекта.");
  return (await res.json()).items;
}

export default function PhoneGallery({
  shots,
  open,
  notify,
}: {
  shots: Shot[];
  open: (url: string) => void;
  notify: (message: string) => void;
}) {
  const [favorites, setFavorites] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  useEffect(() => {
    let active = true;
    const refresh = () => {
      void readFavoriteRenderIds()
        .then((ids) => {
          if (active) setFavorites(ids);
        })
        .catch(() => notify("Не удалось прочитать избранное."));
    };
    const stop = watchRenderFavorites(refresh);
    refresh();
    return () => {
      active = false;
      stop();
    };
  }, [notify]);
  async function toggle(shot: Shot) {
    setBusy(shot.id);
    try {
      if (favorites.includes(shot.id)) await removeFavoriteRender(shot.id);
      else
        await saveFavoriteRender({
          id: shot.id,
          source: shot.image || shot.source,
          created: shot.created_at,
          label: "Раскладка керамогранита",
          mode: "layout",
        });
      setFavorites(await readFavoriteRenderIds());
    } catch {
      notify("Не удалось изменить избранное.");
    } finally {
      setBusy("");
    }
  }
  return (
    <div
      id="pc-shot-list"
      className="pc-phone-gallery"
      aria-label="Снимки помещения"
    >
      {!shots.length && <p>Здесь появятся снимки помещения.</p>}
      {shots.map((shot, i) => (
        <div className="pc-phone-shot" key={shot.id}>
          <button
            className="pc-phone-thumbnail"
            disabled={shot.status === "rendering"}
            aria-busy={shot.status === "rendering"}
            onClick={() => open(shot.image || shot.source)}
            aria-label={"Открыть снимок " + (shots.length - i)}
          >
            <img key={shot.image || "source"} src={shot.image || shot.source} alt="Снимок помещения" />
          </button>
          {shot.status !== "rendering" && shot.status !== "unsaved" && (
            <button
              className="product-favorite"
              disabled={!!busy}
              aria-pressed={favorites.includes(shot.id)}
              aria-label={
                favorites.includes(shot.id)
                  ? "Убрать из избранного"
                  : "Добавить в избранное"
              }
              onClick={() => void toggle(shot)}
            >
              <FavoriteHeart filled={favorites.includes(shot.id)} />
            </button>
          )}
          <small role="status">
            {shot.image
              ? "Рендер готов"
              : shot.status === "rendering"
                ? "Создаём рендер…"
                : shot.status === "unsaved"
                  ? "Не удалось сохранить снимок"
                  : "Исходный снимок · генерация не удалась"}
          </small>
        </div>
      ))}
    </div>
  );
}
