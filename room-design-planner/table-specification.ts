import {glassCabinetArticle} from './cabinet-front-finishes.mjs';
import type {CabinetSpecification} from './cabinet-specification';
import {fixedTableShapes,type FixedTableShape} from './tabletop-shapes';
import type {CabinetSample} from './modular-cabinets';
import {defaultMushroomVariant,fixedCoffeeTables,isFixedCoffeeModel,mushroomVariants,neoArticle,oklahomaVariants,tableSupports,type MushroomVariant,type TableModel} from './table-pricing';

export function tableSpecificationDetails(model:TableModel,size:CabinetSpecification['size'],selectedShape:FixedTableShape,
 top:CabinetSample,glassFinish:'gloss'|'matte',metal:CabinetSample,hasPrice:boolean,
 mushroomVariant:MushroomVariant=defaultMushroomVariant):NonNullable<CabinetSpecification['table']>{
 const [name,ceramicArticle]=top.label.split(' · ');
 const glass=top.kind==='glass';
 const glassCode=glass?glassCabinetArticle(top.id,glassFinish):undefined;
 const decor=glassCode||top.decor;
 const finishes=[
  {surface:'Столешница',material:(glass?(glassFinish==='matte'?'Матовое стекло':'Глянцевое стекло'):'Керамогранит')+' · '+name,
   article:glassCode||ceramicArticle},
  {surface:model==='neo'?'Пятка опоры':'Опора',material:metal.label,article:metal.id},
 ];
 if(model==='neo')return {article:neoArticle,finishes:[...finishes,{surface:'Труба',material:'Чёрный металл'}]};
 if(model==='oklahoma'||model==='mushroom'){
  const article=model==='mushroom'?mushroomVariants[mushroomVariant].article:oklahomaVariants.find(variant=>variant.diameterMm===size.width)?.article;
  const factoryCode=article&&decor?`${article}-${decor}-${metal.id}`:undefined;
  return {article,shape:{code:'C',label:'Круглая'},factoryCode,finishes};
 }
 if(isFixedCoffeeModel(model)){
  const table=fixedCoffeeTables[model];
  const {article,widthMm,depthMm}=table;
  const shape='circular' in table?{code:'C',label:'Круглая'}:
   widthMm===depthMm?{code:'S',label:'Квадратная'}:{code:'R',label:'Прямоугольная'};
  return {article,shape,finishes};
 }
 const {name:supportName,article}=tableSupports[model];
 const shape=model==='monaco'?{code:'C',label:'Круглая'}:{
  code:selectedShape,label:fixedTableShapes.find(([code])=>code===selectedShape)![1],
 };
 // Sonorous fixed-table code (pp. 87–89), using the flat edge shown in the configurator.
 const sizeCode=`${size.width/100}${model==='monaco'?'':size.depth/100}`;
 // The Ronda support starts at Ø1100 in the factory list. Keep its Ø1000 selection explicit.
 const factoryCode=hasPrice&&decor&&(model!=='monaco'||size.width>=1100)
  ?`TF-${shape.code}${sizeCode}F-${decor}-${article}${metal.id}`
  :undefined;
 return {shape,support:{name:supportName,article},factoryCode,finishes};
}
