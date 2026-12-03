import Link from "next/link";
import type { PublicDesignerCard } from "@/lib/public-designers";

export default function DesignerCard({ designer, heading: Heading = "h3" }: {
  designer: PublicDesignerCard;
  heading?: "h2" | "h3";
}) {
  return (
    <Link className="rd-designer-card" href={designer.href} prefetch={false}>
      {designer.image ? <img className={designer.image.caption ? "rd-designer-visual" : "rd-designer-portrait"}
        data-monochrome={designer.image.monochrome ? "" : undefined}
        src={designer.image.src} alt={designer.image.caption ? designer.image.alt : ""}
        width={132} height={150} loading="lazy" /> : <div className="rd-designer-placeholder" aria-hidden="true" />}
      <div>
        <Heading>{designer.name}</Heading>
        <p>{designer.role}</p>
        <span>{designer.brand}</span>
      </div>
    </Link>
  );
}
