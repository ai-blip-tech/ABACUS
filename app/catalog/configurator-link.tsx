import Link from "next/link";
import "./configurator-link.css";

export default function ConfiguratorLink({
  href = "/catalog/configurator/porcelain",
  children = "Конфигуратор керамогранита",
  className = "",
}: { href?: string; children?: string; className?: string }) {
  return <Link href={href} prefetch={false} className={`rd-gradient-button catalog-configurator-link ${className}`.trim()}>{children}</Link>;
}
