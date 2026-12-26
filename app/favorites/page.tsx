import SiteNavigation from "../site-navigation";
import FavoriteList from "./favorite-list";
import { isRoomId } from "@/public/in-my-room/project-store.mjs";
import "@/room-design-planner/furniture-in-my-room.css";
import "./favorites.css";

export const metadata = { title: "Избранные товары | Room Design", robots: { index: false } };

export default async function FavoritesPage({
  searchParams,
}: {
  searchParams: Promise<{ layoutPicker?: string | string[] }>;
}) {
  const { layoutPicker } = await searchParams;
  const pickerId = typeof layoutPicker === "string" && isRoomId(layoutPicker) ? layoutPicker : undefined;
  return <div className="favorites-shell">
    <SiteNavigation />
    <main className="favorite-page">
      <FavoriteList pickerId={pickerId} />
    </main>
  </div>;
}
