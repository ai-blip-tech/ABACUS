import {glassCabinetArticle} from './cabinet-front-finishes.mjs';
import type {CabinetSpecification} from './cabinet-specification';
import {fixedTableShapes,type FixedTableShape} from './tabletop-shapes';
import type {CabinetSample} from './modular-cabinets';
import {eklipseArticle} from './sonorous-furniture';
import {defaultMushroomVariant,fixedCatalogFurniture,isFixedCoffeeModel,mushroomVariants,neoArticle,oklahomaVariants,fixedDiningTable,roundDiningTable,type MushroomVariant,type TableFinish,type TableModel} from './table-pricing';

export function hasFixedBlackTube(model: TableModel) {
 return model==='neo';
}

function specificationFinish(surface:string,sample:CabinetSample,finish:TableFinish['glassFinish']){
 const [name,ceramicArticle]=sample.label.split(' · ');
 const glass=sample.kind==='glass';
 return {
  surface,
  material:(glass?(finish==='matte'?'Матовое стекло':'Глянцевое стекло'):'Керамогранит')+' · '+name,
  article:glass?glassCabinetArticle(sample.id,finish):ceramicArticle,
 };
}

export function tableSpecificationDetails(model:TableModel,size:CabinetSpecification['size'],selectedShape:FixedTableShape,
 top:CabinetSample|undefined,glassFinish:'gloss'|'matte',metal:CabinetSample|undefined,hasPrice:boolean,
 mushroomVariant:MushroomVariant=defaultMushroomVariant,frontFinish?:TableFinish,shelfFinish?:TableFinish):NonNullable<CabinetSpecification['table']>{
 const furniture=fixedCatalogFurniture(model);
 const decor=(top?.kind==='glass'?glassCabinetArticle(top.id,glassFinish):undefined)||top?.decor;
 const finishes:NonNullable<CabinetSpecification['table']>['finishes']=[];
 if(top){
  const surface=furniture?.frontSurcharge?'Корпус':furniture?.surfaces==='cladding'?'Корпус и фасады':
   furniture?.surfaces==='frame'?'Рама':'Столешница';
  finishes.push(specificationFinish(surface,top,glassFinish));
 }
 if(frontFinish)finishes.push(specificationFinish('Фасад',frontFinish.sample,frontFinish.glassFinish));
 if(shelfFinish)finishes.push(specificationFinish('Полка',shelfFinish.sample,shelfFinish.glassFinish));
 const fixedTube=hasFixedBlackTube(model);
 if(metal)finishes.push({surface:fixedTube?'Пятка опоры':furniture?.category==='shelving'?'Каркас':'Опора',
  material:metal.label,article:metal.id});
 if(fixedTube)finishes.push({surface:'Труба',material:'Чёрный металл'});
 if(model==='neo')return {article:neoArticle,finishes};
 if(model==='oklahoma'||model==='mushroom'){
  const article=model==='mushroom'?mushroomVariants[mushroomVariant].article:oklahomaVariants.find(variant=>variant.diameterMm===size.width)?.article;
  const factoryCode=article&&decor&&metal?`${article}-${decor}-${metal.id}`:undefined;
  return {article,shape:{code:'C',label:'Круглая'},factoryCode,finishes};
 }
 if(isFixedCoffeeModel(model)&&furniture){
  const {article,widthMm,depthMm,category}=furniture;
  if(category&&category!=='dining_table'&&category!=='coffee_table')return {article,finishes};
  const shape=furniture.circular?{code:'C',label:'Круглая'}:
   widthMm===depthMm?{code:'S',label:'Квадратная'}:{code:'R',label:'Прямоугольная'};
  if(article===eklipseArticle){
   const factoryCode=decor&&metal?`${article}-${decor}-${metal.id}`:undefined;
   finishes.push({surface:'Ящик и механизм',material:'Чёрный металл'});
   return {article,shape,factoryCode,finishes};
  }
  return {article,shape,finishes};
 }
 const roundDining=roundDiningTable(model);
 const support=roundDining??fixedDiningTable(model);
 if(!support)return {finishes};
 const {name:supportName,article}=support;
 const shape=roundDining?{code:'C',label:'Круглая'}:{
  code:selectedShape,label:fixedTableShapes.find(([code])=>code===selectedShape)![1],
 };
 // Sonorous fixed-table code (pp. 87–89), using the flat edge shown in the configurator.
 const sizeCode=`${size.width/100}${roundDining?'':size.depth/100}`;
 // The Ronda support starts at Ø1100 in the factory list. Keep its Ø1000 selection explicit.
 const factoryCode=hasPrice&&decor&&metal&&(model!=='monaco'||size.width>=1100)
  ?`TF-${shape.code}${sizeCode}F-${decor}-${article}${metal.id}`
  :undefined;
 return {shape,support:{name:supportName,article},factoryCode,finishes};
}
