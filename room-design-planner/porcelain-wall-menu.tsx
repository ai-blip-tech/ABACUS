import "../app/catalog/configurator/porcelain/add-action.css";
import ProfileWidth from "../app/catalog/configurator/porcelain/profile-width";
import { useEffect, useMemo, useState } from 'react';
import type {CoverProduct} from '../lib/floor-2/model';
import TileChoices from '../app/catalog/configurator/porcelain/tile-choices';
import { registerTileProduct, tileProduct } from './tile-products.mjs';
import { normalizeWallProduct, visibleWallTile } from '../lib/wall-elevations/model.mjs';
import { areaColors } from './porcelain-wall-areas';

export function PorcelainWallMenu({ samples, onTileSample, selection, send }: { samples: CoverProduct[]; onTileSample?: (p:CoverProduct)=>void; selection: any; send: (data: any) => void }) {
  const areas = selection.areas || [];
  const current = areas.find((r: any) => r.id === selection.areaId);
  const product = current?.productId && tileProduct(current.productId);
  const sheetCount = useMemo(() => {
    if (!product) return 0;
    const bounds = selection.wallBounds ?? [0,0,selection.wallLength,selection.wallHeight];
    const holes = selection.openingsMm.map((opening:number[]) => opening.map(mm => mm/1000));
    const material = normalizeWallProduct(product);
    return selection.tiles.filter((tile:any) => tile.side === current.side && tile.grid?.groupId === current.id
      && tile.productId === current.productId && visibleWallTile(tile, material, bounds, holes)).length;
  }, [selection, current, product]);
  const catalog = () => window.dispatchEvent(new CustomEvent('roomdesign:wall-tile-catalog-request'));
  return <section className="rd-wall-areas">
    <div className="rd-area-heading"><strong>Участки</strong><button className="pc-add-action" onClick={() => send({action:'area-add'})}>+ Добавить участок</button></div>
    <ul aria-label="Участки">{areas.map((r:any,i:number) => <li key={r.id}>
      <button aria-label={'Участок '+(i+1)} aria-pressed={current?.id===r.id} onClick={() => send({action:'area-select',id:r.id})}>
        {r.productId ? <img src={tileProduct(r.productId).image} alt=""/> : <i style={{background:areaColors[(r.swatch??i)%areaColors.length]}}/>}Участок {i+1}
      </button>
      <button aria-label={'Удалить участок '+(i+1)} title="Удалить участок" onClick={() => send({action:'area-remove',id:r.id})}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg></button>
    </li>)}</ul>
    {current ? <>
      {product && <div className="rd-area-material"><img src={product.image} alt=""/><div><small>{product.brand}</small><b>{product.name}</b><small>{product.widthMm} × {product.heightMm} мм</small><span className="rd-area-count">Листов на участке: {sheetCount}</span></div></div>}
      <button className={product ? "rd-wall-open-catalog active" : "rd-wall-open-catalog rd-gradient-button"} onClick={catalog}>{product?'Заменить плитку':'Выбрать плитку из каталога'}</button>
      {!product && <TileChoices samples={samples} key={current.id} onChoose={p => {
        const registered = registerTileProduct({...p,...p.tile,catalogImported:true});
        send({action:'area-material',productId:registered.id});
        onTileSample?.(p);
      }}/>}
    </> : <p>{areas.length?'Выберите участок.':'Добавьте участок, чтобы выбрать плитку.'}</p>}
  </section>;
}

export function WallProfileLine({selection, send}: {selection: any; send: (data: any) => void}) {
  const [color, setColor] = useState("#545454");
  const [width, setWidth] = useState(8);
  const [drawing, setDrawing] = useState(false);
  const [error, setError] = useState("");
  const record = selection.profiles?.find((p: any) => p.id === selection.profileId);
  useEffect(() => {
    const status = (e: Event) => setDrawing(!!(e as CustomEvent).detail);
    const failed = (e: Event) => setError((e as CustomEvent).detail || "");
    window.addEventListener("roomdesign:profile-draw-status", status);
    window.addEventListener("roomdesign:profile-error", failed);
    return () => {
      window.removeEventListener("roomdesign:profile-draw-status", status);
      window.removeEventListener("roomdesign:profile-error", failed);
      window.dispatchEvent(new CustomEvent("roomdesign:profile-stop-draw"));
    };
  }, [selection.wallId, selection.side]);
  const visibleColor = record?.sitePaint?.hex ?? record?.variant?.hex ?? color;
  return <section className="rd-wall-areas">
    <button className="pc-add-action" aria-pressed={drawing} onClick={() => {
      setError("");
      if (drawing) window.dispatchEvent(new CustomEvent("roomdesign:profile-stop-draw"));
      else send({action:"profile-draw",shape:"line",variant:{id:"line",model:"line",visibleMm:[width],sides:["Линия"],hex:color},face:0,allowJoints:true});
    }}>{drawing ? "Отменить рисование" : "+ Добавить профиль"}</button>
    {drawing && <small>Укажите начало и конец линии на стене.</small>}
    {(drawing || record) && <label>Цвет профиля <input type="color" value={visibleColor} onChange={e=>{
      setColor(e.target.value);
      if (record) send({action:"profile-update",sitePaint:{mode:"custom",hex:e.target.value}});
      else window.dispatchEvent(new CustomEvent("roomdesign:profile-draw-color",{detail:e.target.value}));
    }}/></label>}
    {(record||drawing) && <ProfileWidth value={record?.variant.visibleMm[record.face] ?? width} change={mm=>{
      setWidth(mm);
      if(record) send({action:"profile-update",variant:{id:"line",model:"line",sides:["Линия"],visibleMm:[mm],hex:visibleColor},face:0,allowJoints:true,led:{enabled:false}});
      else window.dispatchEvent(new CustomEvent("roomdesign:profile-draw-width",{detail:mm}));
    }}/>}
    {record && <button onClick={()=>send({action:"profile-delete"})}>Удалить профиль</button>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
