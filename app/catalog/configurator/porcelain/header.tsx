import { SiteAccountControl } from "@/app/site-account";
import SiteLanguageControl from "@/app/site-language-control";
import "@/room-design-planner/cabinet-configurator.css";
import "./header.css";

export default function Header() {
  return (
    <header className="rd-cabinet-header pc-masthead">
      <div className="rd-cabinet-bar">
        <a href="/" className="rd-cabinet-wordmark">
          ROOM DESIGN
        </a>
        <div className="rd-cabinet-actions">
          <a className="pc-return" href="/catalog?type=porcelain">
            Назад в каталог
          </a>
          <a className="pc-return" href="/favorites" target="_blank" rel="noopener noreferrer">
            Избранное
          </a>
          <SiteLanguageControl />
          <SiteAccountControl />
        </div>
      </div>
    </header>
  );
}
