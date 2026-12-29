"use client";
import { useEffect, useRef, useState } from "react";
import { build } from "./presentation";
import type { Project } from "./report";

export default function Preview() {
  const [download, setDownload] = useState("");
  const [error, setError] = useState("");
  const slides = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    let url = "";
    const container = slides.current!;
    container.replaceChildren();
    setDownload("");
    setError("");
    async function run() {
      const saved = sessionStorage.getItem("porcelain:proposal");
      if (!saved) throw Error("Откройте печать из конфигуратора керамогранита.");
      const project: Project = JSON.parse(saved);
      const result = await build(project, { name: "", logo: "" }, ctrl.signal);
      if (ctrl.signal.aborted) return;
      container.replaceChildren(...result.slides);
      url = URL.createObjectURL(result.file);
      setDownload(url);
    }
    run().catch((e) => {
      if (!ctrl.signal.aborted) setError(e.message || "Не удалось создать презентацию.");
    });
    return () => {
      ctrl.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, []);
  return (
    <main className="favorite-proposal" data-proposal-template="room-design">
      <header className="proposal-toolbar">
        <h1>Коммерческое предложение</h1>
        {download && (
          <div className="proposal-actions">
            <a className="proposal-download" href={download} download="Room_Design_Керамогранит.pptx">
              Скачать PowerPoint
            </a>
          </div>
        )}
      </header>
      {!download && (
        <p className="proposal-status" role={error ? "alert" : "status"}>
          {error || "Готовим чертежи и PowerPoint…"}
        </p>
      )}
      <div className="proposal-slides" ref={slides} aria-label="Слайды коммерческого предложения" />
    </main>
  );
}
