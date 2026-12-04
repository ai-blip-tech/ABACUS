"use client";

import type { MouseEvent } from "react";

export default function CollectionBackLink({ href }: { href: string }) {
  function returnToList(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!document.referrer || history.length < 2) return;

    const previous = new URL(document.referrer);
    const target = new URL(event.currentTarget.href);
    if (previous.origin !== target.origin || previous.pathname !== target.pathname) return;

    event.preventDefault();
    history.back();
  }

  return <a className="editorial-product-return" href={href} onClick={returnToList}><span aria-hidden="true">← </span>Назад к подборке</a>;
}
