import type {CrescendShape} from './crescend-tabletop';
import type {CabinetSample} from './modular-cabinets';
import type {FurnitureQuote} from './cabinet-price-footer';
import {cabinetFinishPriceGroup,furnitureRetailCents} from './cabinet-pricing.mjs';

type TableTopPrice=[group1:number,group2:number,group3:number|null,group4:number];
type TablePriceRow=[sizeMm:number,prices:TableTopPrice];

// Sonorous price list, p. 68. These are complete tables, including the support.
export const oklahomaHeightMm=300;
export const oklahomaVariants=[
 {diameterMm:800,article:'CT-RN80',prices:[145,158,217,227]},
 {diameterMm:900,article:'CT-RN90',prices:[151,169,223,332]},
 {diameterMm:1000,article:'CT-RN100',prices:[176,197,283,338]},
] as const;
export const neoArticle='CT HYD LIFT';
// Sonorous price list, p. 70. The row includes the complete table.
export const mushroomTable={article:'CT-SET-CN-B',diameterMm:490,heightMm:480,prices:[118,124,137,148]} as const;

// Sonorous price list, pp. 80–81. The amounts are ex works in euros.
const rectangular:TablePriceRow[]=[
 [1600,[211,304,445,772]],
 [1800,[234,315,457,784]],
 [2000,[256,327,468,796]],
 [2200,[278,339,480,808]],
];
const rounded:TablePriceRow[]=[
 [1600,[233,326,467,794]],
 [1800,[257,339,480,808]],
 [2000,[281,353,494,821]],
 [2200,[305,366,507,835]],
];
const round:TablePriceRow[]=[
 [1100,[143,150,250,306]], // The € rate for Ø1000 also applies to Ø1100.
 [1200,[192,222,275,331]],
 [1500,[279,327,null,484]],
];

// Sonorous price list, pp. 82 and 84.
export const tableSupports={
 crescend:{name:'Crescend',article:'CR',priceEuro:311},
 monaco:{name:'Ronda',article:'RN',priceEuro:290},
};

export type TableModel=keyof typeof tableSupports|'oklahoma'|'neo'|'mushroom';

export function tableRetailPrice(model:TableModel,sizeMm:number|undefined,shape:CrescendShape,
 sample:CabinetSample|undefined,glassFinish:'gloss'|'matte'):FurnitureQuote{
 const circular=model==='monaco'||model==='oklahoma'||model==='mushroom';
 if(circular&&sizeMm!==undefined&&sizeMm>1000&&sample?.kind==='ceramic'&&sample.decor==='ANT'){
  return {reason:'Изготовление невозможно',unavailable:true};
 }
 const group=cabinetFinishPriceGroup(sample,glassFinish);
 if(group==null)return {reason:'В прайсе нет ценовой группы для выбранной отделки'};
 if(model==='neo')return {priceInCents:furnitureRetailCents((group<=2?265:280)*100)};
 if(model==='mushroom')return {priceInCents:furnitureRetailCents(mushroomTable.prices[group-1]*100)};
 if(sizeMm===undefined)return {reason:'Выберите размер столешницы'};
 if(model==='oklahoma'){
  const amount=oklahomaVariants.find(variant=>variant.diameterMm===sizeMm)?.prices[group-1];
  return amount===undefined?{reason:'В прайсе нет цены для выбранного размера и отделки'}
   :{priceInCents:furnitureRetailCents(amount*100)};
 }
 const rows=model==='monaco'?round:shape==='R'?rectangular:rounded;
 const row=rows.find(([listedSize])=>listedSize>=sizeMm);
 const topPrice=row?.[1][group-1];
 const matteGlassOnly=model==='monaco'&&row&&row[0]>=1200&&group===2&&sample?.kind!=='glass';
 if(topPrice==null||matteGlassOnly)return {reason:'В прайсе нет цены для выбранного размера и отделки'};
 return {priceInCents:furnitureRetailCents((topPrice+tableSupports[model].priceEuro)*100)};
}
