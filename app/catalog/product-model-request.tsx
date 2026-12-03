"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { CATALOG_MODEL_REQUEST_INTENT } from "@/lib/cabinet-order";

export default function ProductModelRequest({ product }: {
  product: { name: string; article: string; source: string; id: string; variant?: string; finishes?: string };
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ preview: boolean } | null>(null);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || result) return;
    const fields = new FormData(event.currentTarget);
    fields.set("intent", CATALOG_MODEL_REQUEST_INTENT);
    fields.set("catalogSource", product.source);
    fields.set("catalogId", product.id);
    if (product.variant) fields.set("catalogVariant", product.variant);
    if (product.finishes) fields.set("catalogFinishes", product.finishes);
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/cabinet-order", { method: "POST", body: fields });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.ok) throw new Error(payload?.error || "Не удалось отправить запрос. Попробуйте ещё раз.");
      setResult({ preview: payload.preview === true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось отправить запрос. Попробуйте ещё раз.");
    } finally {
      setSending(false);
    }
  }

  return <>
    <button type="button" className="public-model-request-button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      Запросить
    </button>
    <dialog className="public-model-dialog" ref={dialog} aria-labelledby={titleId}
      onCancel={event => { if (sending) event.preventDefault(); }}
      onClose={() => { setResult(null); setError(""); }}>
      <button className="public-model-dialog-close" type="button" disabled={sending} aria-label="Закрыть"
        onClick={() => dialog.current?.close()}>×</button>
      <h2 id={titleId}>Запросить 3D-модель</h2>
      <p>{product.name}{product.article && ` · Арт. ${product.article}`}</p>
      {result ? <p role="status">{result.preview
        ? "Тестовый запрос сохранён в превью."
        : "Запрос отправлен. Ответим на указанную почту."}</p> :
        <form onSubmit={submit}>
          <label>Имя<input type="text" name="name" autoComplete="name" maxLength={80} required autoFocus/></label>
          <label>Электронная почта<input type="email" name="email" autoComplete="email" maxLength={120} required/></label>
          <label>Телефон<input type="tel" name="phone" autoComplete="tel" maxLength={35} required/></label>
          <label>Комментарий <small>(необязательно)</small><textarea name="note" rows={3} maxLength={500}/></label>
          {error && <p className="public-model-dialog-error" role="alert">{error}</p>}
          <button className="public-catalog-add" type="submit" disabled={sending}>{sending ? "Отправляем…" : "Отправить запрос"}</button>
        </form>}
    </dialog>
  </>;
}
