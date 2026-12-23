import { publicPageMetadata } from "@/lib/public-seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cabinetConfiguratorKinds, isCabinetConfiguratorKind } from "@/lib/planning-plan/cabinet-configurator-kinds";
import { isTableConfiguratorKind, tableConfiguratorKinds } from "@/lib/planning-plan/table-configurator-kinds";
import { headers } from "next/headers";
import { caliaConfiguratorEnabled } from "@/lib/calia-configurator";
import { AccountEntryPresent } from "../../../account-placement";

type Props = { params: Promise<{ kind: string }> };

function configuratorTitle(kind: string) {
  return isTableConfiguratorKind(kind) ? tableConfiguratorKinds[kind]
    : kind === "dresser" ? "Конфигуратор комодов"
    : kind === "tv_stand" ? "Конфигуратор ТВ-тумб"
    : isCabinetConfiguratorKind(kind) ? cabinetConfiguratorKinds[kind].label : notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kind } = await params;
  const title = configuratorTitle(kind);
  return publicPageMetadata({
    path: "/catalog/configurator/" + kind,
    title: title + " | Room Design",
    description: title + " в Room Design. Подберите размеры и отделку и посмотрите выбранный вариант в 3D.",
    image: "/images/room-design/magazine/modules.webp",
  });
}

export default async function CabinetConfiguratorPage({ params }: Props) {
  const { kind } = await params;
  const title = configuratorTitle(kind);

  return <>
    <AccountEntryPresent />
    <iframe data-site-language-in-frame="true"
      src={`/room-design-planner/view?cabinet=${kind}${caliaConfiguratorEnabled((await headers()).get('host')) ? '&calia=1' : ''}`}
      title={title}
      suppressHydrationWarning
      style={{ display: "block", width: "100%", height: "100dvh", border: 0 }}
    />
  </>;
}
