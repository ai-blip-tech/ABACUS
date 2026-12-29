"use client";
import { useEffect, useRef, useState } from "react";
import { layoutNoticeDuration } from "./use-layout-notice";
import { deleteLayout, layoutTitles, readLayout, type LayoutTitle, type NamedLayout } from "./layout-library";

export function SaveLayoutButton({ id, save, notify, disabled }: {
  id: string; save: (name:string)=>Promise<void>; notify:(text:string, duration?:number)=>void; disabled?:boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  async function commit(title:string) {
    setBusy(true);
    setError("");
    try {
      await save(title);
      dialog.current?.close();
      notify(`Планировка «${title}» сохранена.`, layoutNoticeDuration);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Не удалось сохранить планировку.";
      if (dialog.current?.open) setError(message); else notify(message);
    } finally { setBusy(false); }
  }
  async function start() {
    setBusy(true);
    try {
      const existing = (await layoutTitles()).find(item=>item.id===id);
      if (existing) { await commit(existing.name); return; }
      setName(""); setError("");
      dialog.current?.showModal();
    } catch { notify("Не удалось открыть список планировок. Повторите сохранение."); }
    finally { setBusy(false); }
  }
  return <>
    <button type="button" disabled={disabled || busy} onClick={start}>Сохранить</button>
    <dialog className="pc-name-layout" ref={dialog} aria-label="Сохранить планировку" onCancel={e=>{if(busy)e.preventDefault();}} onKeyDown={e=>e.stopPropagation()}>
      <form onSubmit={e=>{e.preventDefault();if(name.trim() && !busy) void commit(name.trim());}}>
        <label>Название планировки<input autoFocus required maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="Например, Квартира у моря" /></label>
        {error && <p role="alert">{error}</p>}
        <div><button type="button" disabled={busy} onClick={()=>dialog.current?.close()}>Отмена</button><button type="submit" disabled={busy || !name.trim()}>Сохранить</button></div>
      </form>
    </dialog>
  </>;
}

export function SavedLayouts({ openLayout }: {openLayout:(layout:NamedLayout)=>void}) {
  const [open, setOpen] = useState(false);
  const [items,setItems] = useState<LayoutTitle[]>();
  const [loading,setLoading] = useState(false);
  const [revision,refresh] = useState(0);
  const [error,setError] = useState("");
  useEffect(()=>{
    if(!open)return;
    let current=true;
    setItems(undefined);setError("");
    layoutTitles().then(rows=>{if(current)setItems(rows);},()=>{if(current)setError("Не удалось загрузить список планировок.");});
    return ()=>{current=false;};
  },[open,revision]);
  async function select(id:string) {
    setLoading(true);setError("");
    try { openLayout(await readLayout(id)); }
    catch { setError("Не удалось открыть планировку."); }
    finally { setLoading(false); }
  }
  async function remove(item:LayoutTitle) {
    setLoading(true);setError("");
    try {
      await deleteLayout(item);
      setItems(previous => previous?.filter(row => row.id !== item.id));
      refresh(n=>n+1);
    } catch { setError("Не удалось удалить планировку. Попробуйте ещё раз."); }
    finally { setLoading(false); }
  }
  return <details className="pc-gallery pc-saved-layouts" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>Сохраненные планировки</summary>
    {open && <div className="pc-saved-list">
      {error && <p role="alert">{error}</p>}
      {!error && !items && <p>Загрузка…</p>}
      {items?.length===0 && <p>Пока нет сохранённых планировок.</p>}
      {!!items?.length && <ul aria-label="Сохраненные планировки">{items.map(item=><li key={item.id}>
        <button className="pc-saved-name" type="button" disabled={loading} onClick={()=>void select(item.id)}>{item.name}</button>
        <button className="pc-saved-remove" type="button" disabled={loading} onClick={()=>void remove(item)}
          title="Удалить планировку" aria-label={`Удалить планировку «${item.name}»`}>
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>
          </svg>
        </button>
      </li>)}</ul>}
    </div>}
  </details>;
}
