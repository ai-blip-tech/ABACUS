"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import type { PublicDesignerCard } from "@/lib/public-designers";
import DesignerCard from "./designer-card";
import HomeMagazine from "./home-magazine";
import { homeDescription } from "@/lib/public-seo";
import HomeFooter from "./home-footer";
import SiteNavigation from "./site-navigation";
import "./designers/designers.css";

function ProjectEnvironment({ onStartProject }: { onStartProject: () => void }) {
  return (
    <section className="home-project-environment" aria-labelledby="home-project-title">
      <div className="home-project-copy">
        <p>ПРОЕКТНАЯ СРЕДА</p>
        <h2 id="home-project-title">Не отдельный рендер.<br />Целый проект.</h2>
      </div>
      <span className="home-project-divider" aria-hidden="true" />
      <div className="home-project-action">
        <p>Соберите пространство в одном рабочем процессе: создавайте планограммы, редактируйте интерьер по исходному изображению, примеряйте мебель из каталога или любого референса, сравнивайте версии и возвращайтесь к истории рендеров. Проект сохраняет всё — от первой идеи до готового решения.</p>
        <button type="button" className="home-primary-cta" onClick={onStartProject}>Начать проект <span aria-hidden="true">→</span></button>
      </div>
    </section>
  );
}

export default function TemplatesHome({ accountControl, onStartProject, featuredDesigners }: {
  accountControl: ReactNode;
  onStartProject: () => void;
  featuredDesigners: PublicDesignerCard[];
}) {
  return (
    <main className="templates-home">
      <div className="home-masthead">
        <SiteNavigation homepage account={accountControl} />
        <div className="home-masthead-title">
          <Link className="home-masthead-wordmark" href="/" aria-label="Room Design — на главную">ROOM DESIGN</Link>
        </div>
      </div>

      <HomeMagazine />
      <p className="home-public-intro">{homeDescription}</p>
      <ProjectEnvironment onStartProject={onStartProject} />

      {featuredDesigners.length > 0 && (
        <section className="rd-designers-home" id="designers" aria-labelledby="home-designers-title">
          <div className="rd-designers-inner">
            <div className="rd-designers-intro">
              <div>
                <p className="rd-designers-kicker">Люди за предметами</p>
                <h2 id="home-designers-title">Дизайнеры Room Design</h2>
                <p>Познакомьтесь с авторами предметов из каталога Room Design и посмотрите их работы.</p>
              </div>
              <Link className="rd-designers-cta" href="/designers">Все дизайнеры</Link>
            </div>
            <div className="rd-designers-grid">
              {featuredDesigners.map(designer => <DesignerCard key={designer.href} designer={designer}/>)}
            </div>
          </div>
        </section>
      )}

      <HomeFooter />
    </main>
  );
}
