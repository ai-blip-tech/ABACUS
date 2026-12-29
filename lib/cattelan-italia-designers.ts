import { cattelanEnabled, cattelanName, cattelanPreview, cattelanSlug } from "./cattelan-italia";
import type { PublicDesignerProfile } from "./public-designers";
import catalog from "./cattelan-italia-designers.json" with { type: "json" };

type CattelanDesigner = Pick<PublicDesignerProfile, "name" | "originalName" | "role" | "bio" | "image" | "more"> & {
  slug: string;
  source: string;
  existingHref?: string;
};

const designers: readonly CattelanDesigner[] = catalog.designers;
const credits: Readonly<Record<string, readonly string[]>> = catalog.credits;
const bySlug = new Map(designers.map(designer => [designer.slug, designer]));
const byExistingHref = new Map(designers.flatMap(designer => designer.existingHref
  ? [[designer.existingHref, designer] as const] : []));

export const cattelanDesigners = () => cattelanEnabled() ? designers : [];
export const cattelanDesigner = (slug: string) => cattelanEnabled() ? bySlug.get(slug) : undefined;
export const cattelanDesignerAt = (href: string) => cattelanEnabled() ? byExistingHref.get(href) : undefined;
export const cattelanDesignerCredits = (id: string) => cattelanEnabled() ? credits[id] ?? [] : [];

export function cattelanDesignerProfile(designer: CattelanDesigner, existing?: PublicDesignerProfile): PublicDesignerProfile {
  const { slug, source, existingHref: _existingHref, ...details } = designer;
  const factory = { name: cattelanName, source };
  const searchAliases = [...(existing?.searchAliases ?? []), "Кателан Италия", "Кателлан Италия"];
  if (!existing) {
    return {
      ...details,
      brand: cattelanName,
      href: `/catalog/brands/${cattelanSlug}/designers/${slug}`,
      factories: [factory],
      previewOnly: cattelanPreview(),
      searchAliases,
    };
  }
  return {
    ...existing,
    name: details.name,
    originalName: details.originalName ?? existing.originalName,
    brand: `${existing.brand}, ${cattelanName}`,
    factories: [...existing.factories, factory],
    bio: `${existing.bio} ${details.bio}`,
    image: existing.image ?? details.image,
    more: existing.more ?? details.more,
    searchAliases,
  };
}
