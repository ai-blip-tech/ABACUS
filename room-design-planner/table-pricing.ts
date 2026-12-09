import type {FixedTableShape} from './tabletop-shapes';
import type {CabinetSample} from './modular-cabinets';
import type {FurnitureQuote} from './cabinet-price-footer';
import {sonorousFurniture,type CatalogFurniture} from './sonorous-furniture';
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
// Sonorous price list, p. 70. Mushroom Ø800 has an agreed retail price and no confirmed factory article.
export const mushroomVariants={
 mushroom:{article:'CT-SET-CN-B',diameterMm:490,heightMm:480,prices:[118,124,137,148]},
 'ct-set-cn-a':{article:'CT-SET-CN-A',diameterMm:490,heightMm:580,prices:[121,127,139,148]},
 'mushroom-80':{article:undefined,diameterMm:800,heightMm:414,retailPriceInCents:150_000},
} as const;
export type MushroomVariant=keyof typeof mushroomVariants;
export const defaultMushroomVariant='mushroom';

export function isMushroomVariant(value:unknown):value is MushroomVariant{
 return typeof value==='string'&&Object.hasOwn(mushroomVariants,value);
}

// Sonorous price list, pp. 70–75. The price includes the tabletop and the support.
export const fixedCoffeeTables={
 'ct-set1-bmr-a':{name:'CT-SET1-BMR-A',article:'CT-SET1-BMR-A',widthMm:1000,depthMm:1000,heightMm:350,prices:[191,212,257,296]},
 'ct-set1-bmr-b':{name:'CT-SET1-BMR-B',article:'CT-SET1-BMR-B',widthMm:1000,depthMm:650,heightMm:300,prices:[147,161,190,216]},
 'ct-set2-bmr-b':{name:'CT-SET2-BMR-B',article:'CT-SET2-BMR-B',widthMm:650,depthMm:650,heightMm:300,prices:[113,122,141,158]},
 'ctr-120g':{name:'CTR-120G',article:'CTR-120G',widthMm:1200,depthMm:650,heightMm:360,prices:[109,130,161,189]},
 'cts-65g':{name:'CTS-65G',article:'CTS-65G',widthMm:650,depthMm:650,heightMm:360,prices:[75,87,102,115]},
 'cts-100g':{name:'CTS-100G',article:'CTS-100G',widthMm:1000,depthMm:1000,heightMm:360,prices:[132,152,189,220]},
 'kl-42':{name:'Klee KL-42',article:'KL-42',widthMm:420,depthMm:420,heightMm:420,prices:[40,43,51,58]},
 'maxi-triple-a':{name:'Triple A',article:'MAXI TRIPLE-A',widthMm:1200,depthMm:700,heightMm:450,prices:[145,163,200,233]},
 'maxi-triple-b':{name:'Triple B',article:'MAXI TRIPLE-B',widthMm:560,depthMm:680,heightMm:400,prices:[74,82,99,114]},
 'ct-drm':{name:'Drum · CT-DRM',article:'CT-DRM',widthMm:1060,depthMm:1060,heightMm:330,circular:true,prices:[249,273,350,418]},
 'ct-set4-a':{name:'CT-SET4-A',article:'CT-SET4-A',widthMm:700,depthMm:700,heightMm:420,circular:true,prices:[145,163,200,233]},
 'ct-set4-b':{name:'CT-SET4-B',article:'CT-SET4-B',widthMm:400,depthMm:400,heightMm:510,circular:true,prices:[119,129,151,169]},
 ...sonorousFurniture,
} satisfies Record<string,CatalogFurniture>;

export type FixedCoffeeModel=keyof typeof fixedCoffeeTables;

export function isFixedCoffeeModel(model:string):model is FixedCoffeeModel{
 return Object.hasOwn(fixedCoffeeTables,model);
}

export function fixedCatalogFurniture(model:string):CatalogFurniture|undefined{
 return isFixedCoffeeModel(model)?fixedCoffeeTables[model]:undefined;
}

// Sonorous price list, pp. 80–81. The amounts are ex works in euros.
const rectangular:TablePriceRow[]=[
 [1600,[211,304,445,772]],
 [1800,[234,315,457,784]],
 [2000,[256,327,468,796]],
 [2200,[278,339,480,808]],
 [2300,[289,345,486,814]],
 [2400,[300,351,492,819]],
 [2600,[323,363,504,831]],
 [2800,[345,374,515,843]],
];
const rounded:TablePriceRow[]=[
 [1600,[233,326,467,794]],
 [1800,[257,339,480,808]],
 [2000,[281,353,494,821]],
 [2200,[305,366,507,835]],
 [2300,[317,373,514,842]],
 [2400,[329,380,521,848]],
 [2600,[353,393,534,862]],
 [2800,[377,407,548,875]],
];
const round:TablePriceRow[]=[
 [800,[103,129,176,231]],
 [1100,[143,150,250,306]], // The € rate for Ø1000 also applies to Ø1100.
 [1200,[192,222,275,331]],
 [1500,[279,327,null,484]],
];

type FixedDiningTable={
 name:string;
 article:string;
 priceEuro:number;
 width:{min:number;max:number;step:number;original:number};
 shapes:readonly FixedTableShape[];
 onlySixMmCeramic?:boolean;
 perimeterFrame?:boolean;
};

const rectangularOnly=['R'] as const;
const roundedAndRectangular=['R','BR','SR'] as const;
const allShapes=['R','BR','SR','E'] as const;

// Sonorous price list, pp. 82–84. Crescend keeps the 2200 mm maximum selected for the configurator.
export const fixedDiningTables={
 crescend:{name:'Crescend',article:'CR',priceEuro:311,width:{min:1600,max:2200,step:100,original:1800},shapes:allShapes},
 arcus:{name:'Arcus',article:'ARC',priceEuro:472,width:{min:1800,max:2800,step:100,original:1800},shapes:roundedAndRectangular},
 boomerang:{name:'Boomerang',article:'BM',priceEuro:250,width:{min:1600,max:2400,step:100,original:1800},shapes:allShapes},
 'cover-gate':{name:'Cover Gate',article:'CVR-GT',priceEuro:435,width:{min:2000,max:2400,step:100,original:2000},
  shapes:rectangularOnly,onlySixMmCeramic:true,perimeterFrame:true},
 lama:{name:'Lama',article:'LM',priceEuro:400,width:{min:2000,max:2800,step:100,original:2000},shapes:roundedAndRectangular},
 pillar:{name:'Pillar Aluminium',article:'PLAL',priceEuro:250,width:{min:1600,max:2400,step:100,original:1800},
  shapes:rectangularOnly,perimeterFrame:true},
 portal:{name:'Portal Aluminium',article:'PTAL',priceEuro:281,width:{min:1600,max:2800,step:100,original:1800},
  shapes:rectangularOnly,perimeterFrame:true},
 pose:{name:'Pose',article:'PS',priceEuro:181,width:{min:1800,max:2800,step:100,original:1800},shapes:roundedAndRectangular},
 stripe:{name:'Stripe Aluminium',article:'ST',priceEuro:218,width:{min:1600,max:2400,step:100,original:1800},shapes:roundedAndRectangular},
 vectra:{name:'Vectra',article:'VCT',priceEuro:385,width:{min:1800,max:2800,step:100,original:1800},shapes:roundedAndRectangular},
} satisfies Record<string,FixedDiningTable>;

export type FixedDiningModel=keyof typeof fixedDiningTables;
export function fixedDiningTable(model:string):FixedDiningTable|undefined{
 return Object.hasOwn(fixedDiningTables,model)?fixedDiningTables[model as FixedDiningModel]:undefined;
}

type RoundDiningTable = {
 name: string;
 article: string;
 priceEuro: number;
 diameter: { min: number; max: number; step: number; original: number };
 heightMm?: number;
};

// Sonorous price list, pp. 80 and 84. The showroom caps Jetty at Ø1200.
export const roundDiningTables = {
 monaco: {name:'Ronda',article:'RN',priceEuro:290,diameter:{min:1000,max:1500,step:100,original:1200}},
 'bistro-lift': {name:'Bistro Lift',article:'BL',priceEuro:399,diameter:{min:800,max:1200,step:100,original:800},heightMm:800},
 'cone-1': {name:'Cone 1',article:'CN1',priceEuro:151,diameter:{min:1100,max:1500,step:100,original:1200},heightMm:746},
 'cone-2': {name:'Cone 2',article:'CN2',priceEuro:137,diameter:{min:800,max:1000,step:100,original:1000},heightMm:746},
 jetty: {name:'Jetty',article:'JT',priceEuro:168,diameter:{min:800,max:1200,step:100,original:1000},heightMm:739},
} satisfies Record<string,RoundDiningTable>;

export type RoundDiningModel = keyof typeof roundDiningTables;
export function isRoundDiningModel(model: string): model is RoundDiningModel {
 return Object.hasOwn(roundDiningTables, model);
}
export function roundDiningTable(model: string): RoundDiningTable | undefined {
 return isRoundDiningModel(model) ? roundDiningTables[model] : undefined;
}

export function isSixMmTableCeramic(sample:CabinetSample|undefined){
 return sample?.kind==='ceramic'&&/^SP[A-Z]6-/i.test(sample.label.split(' · ')[1]||'');
}

export type TableModel=FixedDiningModel|RoundDiningModel|FixedCoffeeModel|'oklahoma'|'neo'|'mushroom';

export type TableFinish={sample:CabinetSample;glassFinish:'gloss'|'matte'};

export function tableRetailPrice(model:TableModel,sizeMm:number|undefined,shape:FixedTableShape,
 sample:CabinetSample|undefined,glassFinish:'gloss'|'matte',mushroomVariant:MushroomVariant=defaultMushroomVariant,
 frontFinish?:TableFinish):FurnitureQuote{
 const dining=fixedDiningTable(model);
 const roundDining=roundDiningTable(model);
 if(dining&&(!dining.shapes.includes(shape)||sizeMm!==undefined&&(sizeMm<dining.width.min||sizeMm>dining.width.max))){
  return {reason:'Изготовление невозможно',unavailable:true};
 }
 if(roundDining&&sizeMm!==undefined&&(sizeMm<roundDining.diameter.min||sizeMm>roundDining.diameter.max||
    (sizeMm-roundDining.diameter.min)%roundDining.diameter.step!==0)){
  return {reason:'Изготовление невозможно',unavailable:true};
 }
 if(dining?.onlySixMmCeramic&&sample&&!isSixMmTableCeramic(sample)){
  return {reason:'Для этой модели доступен только керамогранит 6 мм',unavailable:true};
 }
 const fixed=fixedCatalogFurniture(model);
 if(fixed?.priceEuro!==undefined)return {priceInCents:furnitureRetailCents(fixed.priceEuro*100)};
 if(fixed&&!fixed.prices)return {reason:'Цена уточняется по комплектации'};
 const group=cabinetFinishPriceGroup(sample,glassFinish);
 if(group==null)return {reason:'В прайсе нет ценовой группы для выбранной отделки'};
 if(fixed?.category==='nightstand'&&sample?.kind==='ceramic'&&group===2){
  return {reason:'Изготовление невозможно',unavailable:true};
 }
 const circularSize=fixed?.circular?fixed.widthMm:model==='mushroom'?mushroomVariants[mushroomVariant].diameterMm:
  roundDining||model==='oklahoma'?sizeMm:undefined;
 // Sonorous lists PG2 prices above Ø1000 for matte glass (p. 80).
 if(sample?.kind==='ceramic'&&circularSize!==undefined){
  if(group===2&&circularSize>1000){
   return {reason:'Изготовление невозможно, выберите столешницу ценовой группы 3 или 4',unavailable:true};
  }
  if(group===3&&circularSize>1200){
   return {reason:'Изготовление невозможно, выберите столешницу ценовой группы 4',unavailable:true};
  }
 }
 if(model==='neo')return {priceInCents:furnitureRetailCents((group<=2?265:280)*100)};
 if(model==='mushroom'){
  const variant=mushroomVariants[mushroomVariant];
  if('retailPriceInCents' in variant)return {priceInCents:variant.retailPriceInCents};
  return {priceInCents:furnitureRetailCents(variant.prices[group-1]*100)};
 }
 if(isFixedCoffeeModel(model)){
  const amount=fixed?.prices?.[group-1];
  const frontGroup=frontFinish?cabinetFinishPriceGroup(frontFinish.sample,frontFinish.glassFinish):1;
  const surcharge=fixed?.frontSurcharge?(frontGroup==null?undefined:fixed.frontSurcharge[frontGroup-1]):0;
  return amount==null||surcharge===undefined
   ?{reason:'В прайсе нет цены для выбранной отделки'}
   :{priceInCents:furnitureRetailCents((amount+surcharge)*100)};
 }
 if(sizeMm===undefined)return {reason:'Выберите размер столешницы'};
 if(model==='oklahoma'){
  const amount=oklahomaVariants.find(variant=>variant.diameterMm===sizeMm)?.prices[group-1];
  return amount===undefined?{reason:'В прайсе нет цены для выбранного размера и отделки'}
   :{priceInCents:furnitureRetailCents(amount*100)};
 }
 const support=roundDining??dining;
 if(!support)return {reason:'В прайсе нет цены для выбранного размера и отделки'};
 const rows=roundDining?round:shape==='R'?rectangular:rounded;
 const row=rows.find(([listedSize])=>listedSize>=sizeMm);
 const topPrice=row?.[1][group-1];
 if(topPrice==null)return {reason:'В прайсе нет цены для выбранного размера и отделки'};
 return {priceInCents:furnitureRetailCents((topPrice+support.priceEuro)*100)};
}
