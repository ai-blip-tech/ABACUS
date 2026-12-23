import { noIndex, publicPageMetadata, shortDescription } from "@/lib/public-seo";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getTemplateBySlug, isTemplatePubliclyAvailable, templateRegistry } from "@/lib/templates/registry";
import TemplateWorkspace from "./template-workspace";
import SiteNavigation from "../../site-navigation";

export function generateStaticParams() {
  return templateRegistry.map((template) => ({ slug: template.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const template = getTemplateBySlug((await params).slug);
  if (!template) return {};
  return publicPageMetadata({
    path: "/templates/" + template.slug,
    title: template.title + " — ИИ-шаблон | Room Design",
    description: shortDescription(template.hook + ". " + template.description),
    image: template.preview.type === "placeholder" ? undefined : template.preview.src,
    imageAlt: template.preview.alt,
    robots: isTemplatePubliclyAvailable(template) ? undefined : noIndex,
  });
}

export default async function TemplateDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const template = getTemplateBySlug((await params).slug);
  if (!template) notFound();
  return (
    <main className="template-detail-page">
      <SiteNavigation section="tools" />
      <div className="template-detail-back"><Link href="/templates">← Все шаблоны</Link><span>{template.id} / {templateRegistry.length}</span></div>
      <section className="template-editorial-heading">
        <p><b>{template.id} / {templateRegistry.length}</b><i aria-hidden="true" /></p>
        <div><h1>{template.title}</h1><h2>{template.hook}.</h2></div>
        <p>{template.description}</p>
        <aside>БОЛЬШЕ, ЧЕМ<br />ИНТЕРЬЕР<i aria-hidden="true" /></aside>
      </section>
      <TemplateWorkspace template={template} />
    </main>
  );
}
