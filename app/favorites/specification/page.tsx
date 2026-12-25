import Preview from "./preview";
import "@/room-design-planner/cabinet-proposal.css";
import "./print.css";

export const metadata = {title:"Спецификация | Room Design", robots:{index:false}};

export default async function Specification({ searchParams }: PageProps<"/favorites/specification">) {
  const { source } = await searchParams;
  return <Preview source={source === "catalog" || source === "configurator" ? source : "all"} />;
}
