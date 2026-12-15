import {useEffect, useState} from 'react';
import {CabinetSelect} from './cabinet-select';
import {FurnitureBaseFinishPicker} from './calia-base-finish-picker';
import {FurnitureTableSize} from './furniture-table-size';
import {useFurnitureLanguage} from './furniture-language';
import type {SaloniGeometry} from './saloni-configurator-scene';
import type {NightstandFinish} from './saloni-nightstands';
import type {CabinetSample} from './modular-cabinets';
import catalog from './saloni-dining-tables.json';

export type DiningFinish = NightstandFinish & Pick<CabinetSample, 'slabWidthMm' | 'slabHeightMm'> & {cabinetDecor?: string};
export type DiningFinishes = {top: DiningFinish; feet: NightstandFinish; body?: NightstandFinish};
type DiningVariant = SaloniGeometry & {topMaterial: string; finishes: DiningFinishes; bodyLabel?: string; note?: string};
type DiningSize = {dimensions: [number, number, number]; article?: string; file: string; variantKey?: string; extensionOpen?: boolean};
type DiningOffer = {
 topMaterial: string;
 tops: string[];
 feet: string[];
 body?: string;
 bodyLabel?: string;
 note?: string;
 sizes: DiningSize[];
};
type DiningTable = {id: string; name: string; extendable?: boolean; offers: DiningOffer[]};

const finishes: Record<string, DiningFinish> = catalog.finishes;
type SharedCeramics = ReadonlyMap<string, CabinetSample>;
const noSharedCeramics: SharedCeramics = new Map();
let sharedCeramics: Promise<SharedCeramics> | undefined;

export function useSaloniDiningCeramics(enabled: boolean) {
 const [ceramics, setCeramics] = useState(noSharedCeramics);
 useEffect(() => {
  if (!enabled) return;
  sharedCeramics ??= import('./modular-cabinets').then(async ({cabinetCatalog}) => {
   const {samples} = await cabinetCatalog();
   return new Map(samples.filter(sample => sample.kind === 'ceramic')
    .map(sample => [sample.label.split(' · ')[1], sample]));
  }).catch(() => {
   sharedCeramics = undefined;
   return noSharedCeramics;
  });
  let active = true;
  void sharedCeramics.then(value => {
   if (active) setCeramics(value);
  });
  return () => {active = false;};
 }, [enabled]);
 return ceramics;
}

export function resolveSaloniDiningTop(top: DiningFinish, ceramics: SharedCeramics): DiningFinish {
 const sample = top.cabinetDecor ? ceramics.get(top.cabinetDecor) : undefined;
 return sample ? {...top, label: sample.label, image: sample.image,
  slabWidthMm: sample.slabWidthMm, slabHeightMm: sample.slabHeightMm} : top;
}

export const saloniDiningModels = (catalog.models as DiningTable[]).map(model => ({
 id: model.id, name: model.name, type: 'dining_table' as const, legs: [], upholstery: [], extendable: model.extendable,
 variants: model.offers.flatMap(offer => offer.sizes.flatMap(size => offer.tops.flatMap(top => offer.feet.map(feet => ({
  id: [top, feet, ...(size.file === model.id ? [] : [size.variantKey ?? size.dimensions[0]])].join(':'),
  file: '/saloni-configurator/models/dining/' + size.file + '.glb',
  dimensions: size.dimensions,
  module: false,
  supports: false,
  article: size.article,
  extensionOpen: size.extensionOpen,
  topMaterial: offer.topMaterial,
  bodyLabel: offer.bodyLabel,
  note: offer.note,
  finishes: {top: finishes[top], feet: finishes[feet], body: offer.body ? finishes[offer.body] : undefined},
 } satisfies DiningVariant))))),
}));
export const saloniDiningTables = new Map(saloniDiningModels.map(model => [model.id, model]));

export function SaloniDiningPanel({model, variant, ceramics, onSelect}: {
 model: (typeof saloniDiningModels)[number];
 variant: DiningVariant;
 ceramics: SharedCeramics;
 onSelect: (id: string) => void;
}) {
 const {t} = useFurnitureLanguage();
 const [width, height, depth] = variant.dimensions;
 const materials = [...new Set(model.variants.map(item => item.topMaterial))];
 const materialChoices = model.variants.filter(item => item.topMaterial === variant.topMaterial);
 const heights = [...new Set(materialChoices.map(item => item.dimensions[1]))].sort((a, b) => a - b);
 const sizes = materialChoices.filter(item => item.dimensions[1] === height);
 const widths = [...new Set(sizes.map(item => item.dimensions[0]))].sort((a, b) => a - b);
 const choices = sizes.filter(item => item.dimensions[0] === width);
 const topOptions = [...new Map(choices.map(item => [item.finishes.top.id, item.finishes.top])).values()]
  .map(top => resolveSaloniDiningTop(top, ceramics));
 const top = topOptions.find(item => item.id === variant.finishes.top.id) ?? variant.finishes.top;
 const supportOptions = [...new Map(choices.filter(item => item.finishes.top.id === variant.finishes.top.id)
  .map(item => [item.finishes.feet.id, item.finishes.feet])).values()];
 const feetLabel = variant.finishes.body && !variant.bodyLabel ? variant.finishes.feet.label + ' + ' + variant.finishes.body.label : variant.finishes.feet.label;

 function choose(candidates: DiningVariant[]) {
  const next = candidates.find(item => item.dimensions[0] === width && item.finishes.top.id === variant.finishes.top.id &&
    item.finishes.feet.id === variant.finishes.feet.id)
   ?? candidates.find(item => item.dimensions[0] === width && item.finishes.feet.id === variant.finishes.feet.id)
   ?? candidates.find(item => item.finishes.top.id === variant.finishes.top.id && item.finishes.feet.id === variant.finishes.feet.id)
   ?? candidates.find(item => item.dimensions[0] === width)
   ?? candidates[0];
  if (next) onSelect(next.id);
 }

 return <section>
  <p className="rd-cabinet-model-code">{model.name}</p>
  <h3>{t('Комплектация')}</h3>
  {heights.length > 1 && <div className="rd-cabinet-finish-field rd-calia-field">
   <span>{t('Высота')}</span>
   <CabinetSelect label={t('Высота')} value={String(height)}
    options={heights.map(value => ({value: String(value), label: `${value} ${t('мм')}`}))}
    onChange={value => choose(materialChoices.filter(item => item.dimensions[1] === Number(value)))}/>
  </div>}
  {widths.length > 1 && !model.extendable && <FurnitureTableSize label={width === depth ? 'Диаметр столешницы' : 'Ширина столешницы'}
   sizes={widths} value={width} onChange={nextWidth => choose(sizes.filter(item => item.dimensions[0] === nextWidth))}/>}
  <p>{width} × {depth} × {height} {t('мм')}{materials.length === 1 ? ' · ' + t(variant.topMaterial) : ''}</p>
  {materials.length > 1 && <div className="rd-cabinet-finish-field rd-calia-field">
   <span>{t('Материал столешницы')}</span>
   <CabinetSelect label={t('Материал столешницы')} value={variant.topMaterial}
    options={materials.map(value => ({value, label: value}))}
    onChange={value => choose(model.variants.filter(item => item.topMaterial === value))}/>
  </div>}
  {topOptions.length > 1 ? <FurnitureBaseFinishPicker label="Столешница" current={top}
   options={topOptions} initiallyOpen onSelect={id => choose(choices.filter(item => item.finishes.top.id === id))}/>
   : <p>{t('Столешница')} · {t(top.label)}</p>}
  {supportOptions.length > 1 ? <FurnitureBaseFinishPicker label="Опора" current={variant.finishes.feet}
   options={supportOptions} onSelect={id => choose(choices.filter(item =>
    item.finishes.top.id === variant.finishes.top.id && item.finishes.feet.id === id))}/>
   : <p>{t('Опора')} · {t(feetLabel)}</p>}
  {variant.bodyLabel && variant.finishes.body && <p>{t(variant.bodyLabel)} · {variant.finishes.body.label}</p>}
  {variant.note && <p>{t(variant.note)}</p>}
  {variant.article && <p>{t('Артикул')} {variant.article}</p>}
  <a className="rd-calia-link" href={`/catalog/products/saloni/${model.id}`} target="_top">{t('Карточка товара')}</a>
 </section>;
}
