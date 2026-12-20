import SiteNavigation from "../site-navigation";
import FavoriteList from "./favorite-list";
import "./favorites.css";

export const metadata = { title: "Избранные товары | Room Design", robots: { index: false } };

export default function FavoritesPage() {
  return <>
    <SiteNavigation />
    <main className="favorite-page">
      <h1>Избранные товары</h1>
      <FavoriteList />
    </main>
  </>;
}
