import block from "./lighting-block-designers.json" with { type: "json" };
import data from "./lighting-designers.json" with { type: "json" };
import { isLightingBrand, lightingLabels } from "./lighting-brands.ts";
import type { PublicDesignerProfile } from "./public-designers";

const profiles = new Map<string, PublicDesignerProfile>();
const credits: Record<string, string[][]> = { ...data.credits, ...block.credits };

type LightingDesigner = { slug: string; name: string; originalName?: string; role: string; bio: string; portrait?: string; alt?: string; sources: Record<string, string | undefined> };
const designers = new Map<string, LightingDesigner>(data.designers.map(person => [person.slug, person]));
for (const person of block.designers) {
  const existing = designers.get(person.slug);
  designers.set(person.slug, existing ? { ...existing, sources: { ...existing.sources, ...person.sources } } : person);
}
for (const designer of designers.values()) {
  const { slug, name, originalName, role, bio, portrait, alt, sources } = designer;
  const factories = Object.entries(sources).flatMap(([brand, source]) =>
    source && isLightingBrand(brand) ? [{ name: lightingLabels[brand], source }] : []);
  profiles.set(slug, {
    name, originalName, role, bio, factories,
    brand: factories.map(factory => factory.name).join(", "),
    href: `/catalog/brands/${Object.keys(sources)[0]}/designers/${slug}`,
    image: portrait ? { src: portrait, alt: alt ?? name, monochrome: true } : undefined,
  });
}

export const lightingDesigners = Array.from(profiles.values());

export function lightingBrandDesigners(brand: keyof typeof lightingLabels) {
  return lightingDesigners.filter(person => person.factories.some(factory => factory.name === lightingLabels[brand]))
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));
}

export function lightingDesignerProfile(brand: keyof typeof lightingLabels, slug: string) {
  const profile = profiles.get(slug);
  return profile?.factories.some(factory => factory.name === lightingLabels[brand]) ? profile : undefined;
}

export function lightingCredits(productId: string) {
  return (credits[productId] ?? []).flatMap(([slug, role]) => {
    const profile = profiles.get(slug);
    return profile ? [{ name: profile.name, href: profile.href, role: role || "Дизайнер" }] : [];
  });
}
