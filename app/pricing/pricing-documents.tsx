import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { accountInter } from "@/app/account/inter";

function renderInline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/u).map((part, index) =>
    part.startsWith("**") ? <strong key={index}>{part.slice(2, -2)}</strong> : part
  );
}

function LegalDocument({ source, titleId }: { source: string; titleId: string }) {
  return (
    <article className={`rd-pricing-document ${accountInter.className}`} aria-labelledby={titleId}>
      {source.trim().split(/\n[ \t]*\n/u).map((block, index) => {
        if (block.startsWith("### ")) return <h4 key={index}>{renderInline(block.slice(4))}</h4>;
        if (block.startsWith("## ")) return <h3 key={index}>{renderInline(block.slice(3))}</h3>;
        if (block.startsWith("# ")) return <h2 key={index} id={titleId}>{renderInline(block.slice(2))}</h2>;
        if (block === "---") return <hr key={index} />;
        if (block.startsWith("- ")) return (
          <ul key={index}>{block.split("\n").map((item, row) => <li key={row}>{renderInline(item.slice(2))}</li>)}</ul>
        );
        return <p key={index}>{renderInline(block)}</p>;
      })}
    </article>
  );
}

export default async function PricingDocuments({ selected }: { selected?: string | string[] }) {
  const documents = join(process.cwd(), "app", "pricing");
  const [policy, offer] = await Promise.all([
    readFile(join(documents, "privacy-policy.md"), "utf8"),
    readFile(join(documents, "public-offer.md"), "utf8"),
  ]);

  return (
    <section className="rd-pricing-legal" aria-label="Документы Room Design">
      <div className="rd-pricing-documents">
        <details name="rd-legal" open={selected === "privacy"}>
          <summary id="privacy">Конфиденциальность</summary>
          <LegalDocument source={policy} titleId="rd-privacy-title" />
        </details>
        <details name="rd-legal" open={selected === "offer"}>
          <summary id="offer">Публичная оферта</summary>
          <LegalDocument source={offer} titleId="rd-offer-title" />
        </details>
      </div>
    </section>
  );
}
