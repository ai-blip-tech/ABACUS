import data from "./lighting-designers.json" with { type: "json" };
import { isLightingBrand, lightingLabels } from "./lighting-brands.ts";
import type { PublicDesignerProfile } from "./public-designers";

const profiles = new Map<string, PublicDesignerProfile>();
const credits: Record<string, string[][]> = data.credits;

for (const designer of data.designers) {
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
