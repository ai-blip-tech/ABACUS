import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cabinetConfiguratorKinds, isCabinetConfiguratorKind } from "@/lib/planning-plan/cabinet-configurator-kinds";
import { isTableConfiguratorKind, tableConfiguratorKinds } from "@/lib/planning-plan/table-configurator-kinds";
import { headers } from "next/headers";
import { caliaConfiguratorEnabled } from "@/lib/calia-configurator";

export const metadata: Metadata = { title: "Конфигуратор мебели | Room Design" };

export default async function CabinetConfiguratorPage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const title = isTableConfiguratorKind(kind) ? tableConfiguratorKinds[kind]
    : kind === "dresser" ? "Конфигуратор комодов"
    : kind === "tv_stand" ? "Конфигуратор ТВ-тумб"
    : isCabinetConfiguratorKind(kind) ? cabinetConfiguratorKinds[kind].label : notFound();

  return <iframe
    src={`/room-design-planner/view?cabinet=${kind}${caliaConfiguratorEnabled((await headers()).get('host')) ? '&calia=1' : ''}`}
    title={title}
    suppressHydrationWarning
    style={{ display: "block", width: "100%", height: "100dvh", border: 0 }}
  />;
}
