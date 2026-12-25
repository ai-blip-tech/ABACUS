import SiteNavigation from "../site-navigation";
import FavoriteList from "./favorite-list";
import "@/room-design-planner/furniture-in-my-room.css";
import "./favorites.css";

export const metadata = { title: "Избранные товары | Room Design", robots: { index: false } };

export default function FavoritesPage() {
  return <div className="favorites-shell">
    <SiteNavigation />
    <main className="favorite-page">
      <FavoriteList />
    </main>
  </div>;
}
