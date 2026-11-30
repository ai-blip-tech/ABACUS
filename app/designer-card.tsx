import Link from "next/link";
import type { DesignerCardData } from "@/lib/lumen-center-designers";

export default function DesignerCard({ designer, heading: Heading = "h3" }: {
  designer: DesignerCardData;
  heading?: "h2" | "h3";
}) {
  return (
    <Link className="rd-designer-card" href={designer.href} prefetch={false}>
      <img className={designer.image.caption ? "rd-designer-visual" : "rd-designer-portrait"}
        src={designer.image.src} alt={designer.image.caption ? designer.image.alt : ""}
        width={132} height={150} loading="lazy" />
      <div>
        <Heading>{designer.name}</Heading>
        <p>{designer.role}</p>
        <span>{designer.brand}</span>
      </div>
    </Link>
  );
}
