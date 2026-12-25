"use client";

import {useEffect, useRef, useState} from "react";
import {readCatalogFavorites} from "../../catalog/product-favorite";
import {readConfigurations, photoBlob} from "../configurations";
import {isCaliaSpecification, type CabinetSpecification} from "@/lib/specification-item";
import type {ProposalFactoryProfile} from "@/lib/proposal-brand";
import {fetchCabinetEuroRate} from "@/room-design-planner/cabinet-currency";
import {createCabinetSpecification} from "@/room-design-planner/cabinet-specification-pptx";

async function catalogItem(href:string, signal:AbortSignal): Promise<CabinetSpecification> {
  const response = await fetch("/favorites/specification/item?href="+encodeURIComponent(href), {signal});
  if (!response.ok) throw Error("Товар недоступен");
  const {name, brand, image, price, dimensions, finish, article, unit, version} = await response.json();
  const picture = await fetch(image, {signal});
  if (!picture.ok) throw Error("Фотография недоступна");
  const bitmap = await createImageBitmap(await picture.blob());
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  const photo = await new Promise<Blob>((resolve,reject) =>
    canvas.toBlob(blob=>blob ? resolve(blob) : reject(Error("Фото")), "image/jpeg", .92));
  const size = {width:0,depth:0,height:0};
  return {
    scope:"favorites-preview", fingerprint:href, createdAt:Date.now(), name,
    factoryName:brand, factory:"catalog", size, modules:[{article:article || "",type:version || "",size}],
    catalogDetail:{dimensions:dimensions || "", finish:finish || "", unit},
    photos:{front:photo,view:photo},
    price:price > 0 ? Math.round(price).toLocaleString("ru-RU")+" ₽" : "По запросу",
  };
}

type SpecificationSource = "all" | "catalog" | "configurator";

async function build(signal:AbortSignal, source: SpecificationSource) {
  const saved = source === "configurator" ? [] : readCatalogFavorites();
  const configurations = source === "catalog" ? [] : await readConfigurations();
  const items:CabinetSpecification[] = [];
  for (let i=0;i<saved.length;i+=4) {
    items.push(...await Promise.all(saved.slice(i,i+4).map(async product=>{
      try { return await catalogItem(product.href,signal); }
      catch { throw Error("Не удалось загрузить товар «"+product.name+"». Обновите страницу, чтобы повторить попытку."); }
    })));
  }
  for (const item of configurations) {
    items.push({...item,photos:{front:photoBlob(item.photos.front),view:photoBlob(item.photos.view)}});
  }
  if (!items.length) throw Error("Сначала добавьте товары в избранное.");
  const brandOf = (item:CabinetSpecification) => item.factoryName ||
    (isCaliaSpecification(item) ? "Calia Italia" : item.factory === "saloni" ? "Saloni" : "NORR Møbler");
  const brands = new Set(items.map(brandOf));
  const profiles = await Promise.all([...brands].map(async name=>{
    const response = await fetch("/favorites/specification/item?factory="+encodeURIComponent(name),{signal});
    if (!response.ok) throw Error("Не удалось загрузить информацию о фабрике "+name);
    const profile = await response.json() as ProposalFactoryProfile;
    if (!profile.intro) {
      const group = items.filter(item=>brandOf(item)===name);
      profile.intro = group.slice(0,6).map(item=>item.name).join("\n");
      profile.origin = ["В вашей подборке"];
      profile.selection = {image:group[0].photos.view, caption:group[0].name};
    }
    return profile;
  }));
  const rate = configurations.length ? await fetchCabinetEuroRate().catch(()=>null) : null;
  signal.throwIfAborted();
  return createCabinetSpecification(items,rate,"ru",true,null,profiles);
}

export default function Preview({source}: {source: SpecificationSource}) {
  const slides = useRef<HTMLDivElement>(null);
  const [download,setDownload] = useState("");
  const [error,setError] = useState("");
  useEffect(()=>{
    const controller = new AbortController();
    let url = "";
    const container = slides.current!;
    build(controller.signal, source).then(async proposal=>{
      if (controller.signal.aborted) return;
      container.replaceChildren(...proposal.slides);
      const file = await proposal.write();
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(file);
      setDownload(url);
    }).catch(err=>{
      if (!controller.signal.aborted) setError(err.message || "Не удалось собрать спецификацию.");
    });
    return ()=>{controller.abort(); if (url) URL.revokeObjectURL(url);};
  },[source]);
  return <main className="favorite-proposal" data-proposal-template="room-design">
    <header className="proposal-toolbar">
      <h1>Коммерческое предложение</h1>
      {download && <div className="proposal-actions">
        <a className="proposal-download" href={download} download="Room_Design_Спецификация.pptx">Скачать PowerPoint</a>
      </div>}
    </header>
    {!download && <p className="proposal-status" role={error?"alert":"status"}>{error || "Готовим спецификацию…"}</p>}
    <div className="proposal-slides" ref={slides} aria-label="Слайды коммерческого предложения" />
  </main>;
}
