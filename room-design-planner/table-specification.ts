import {glassCabinetArticle} from './cabinet-front-finishes.mjs';
import type {CabinetSpecification} from './cabinet-specification';
import {fixedTableShapes,type FixedTableShape} from './tabletop-shapes';
import type {CabinetSample} from './modular-cabinets';
import {fixedCoffeeTables,isFixedCoffeeModel,mushroomTable,neoArticle,oklahomaVariants,tableSupports,type TableModel} from './table-pricing';

export function tableSpecificationDetails(model:TableModel,size:CabinetSpecification['size'],selectedShape:FixedTableShape,
 top:CabinetSample,glassFinish:'gloss'|'matte',metal:CabinetSample,hasPrice:boolean):NonNullable<CabinetSpecification['table']>{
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
  const article=model==='mushroom'?mushroomTable.article:oklahomaVariants.find(variant=>variant.diameterMm===size.width)?.article;
  const factoryCode=article&&decor?`${article}-${decor}-${metal.id}`:undefined;
  return {article,shape:{code:'C',label:'Circular'},factoryCode,finishes};
 }
 if(isFixedCoffeeModel(model)){
  const {article,widthMm,depthMm}=fixedCoffeeTables[model];
  const shape=widthMm===depthMm?{code:'S',label:'Square'}:{code:'R',label:'Rectangular'};
  return {article,shape,finishes};
 }
 const {name:supportName,article}=tableSupports[model];
 const shape=model==='monaco'?{code:'C',label:'Circular'}:{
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
