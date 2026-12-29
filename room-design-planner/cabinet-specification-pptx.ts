import PptxGenJS from 'pptxgenjs';
import {PROPOSAL_BRAND,type ProposalFactoryProfile} from '../lib/proposal-brand';
import {CABINET_ORDER_RECIPIENT} from '../lib/cabinet-order';
import {cabinetEuroCents,cabinetRateLabel,cabinetRubles,formatCabinetEuro,type CabinetEuroRate} from './cabinet-currency';
import {isCaliaSpecification,type CabinetSpecification} from '../lib/specification-item.ts';
import type {FurnitureLanguage} from './furniture-language';
import {furnitureLanguages} from '../public/in-my-room/furniture-locale.mjs';
import {translateFurnitureText} from '../public/in-my-room/furniture-text.mjs';

const W=11.6929, H=8.2677;
const INK='1A1917', MUTED='756B60', IVORY='F7F5F1', RUBY='6E242A', LINE='DDD6CB';
const sizeText=({width,height,depth}:CabinetSpecification['size'])=>`${width} × ${height} × ${depth} мм`;
const ESCAPADE={
 paper:'FBFAF7',panel:'F2F0EA',ink:'20271F',muted:'6E7968',line:'D8D6CD',
 olive:'66745F',dark:'1E241E',header:'88877F',
} as const;
export const roomDesignProposalBrand={name:'ROOM DESIGN',domain:'roomdesign.com.ru',prefix:'Room_Design'} as const;
type Translate=(text:string)=>string;
type ProposalImage={data:string;width:number;height:number};

const slideFont=(points:number)=>100*points/72/W+'cqw';

function fittedTextSize(element:HTMLElement,width:number,height:number,maxSize:number,charSpacing:number){
 const probe=element.cloneNode(true) as HTMLElement;
 Object.assign(probe.style,{
  position:'fixed',visibility:'hidden',display:'block',left:'0',top:'0',width:`${width*96-3}px`,
  letterSpacing:`${charSpacing}pt`,
 });
 document.body.append(probe);
 const fits=(size:number)=>{
  probe.style.fontSize=`${size}pt`;
  return probe.getBoundingClientRect().height<=height*96-1;
 };
 let size=maxSize;
 while(size>1&&!fits(size))size-=.5;
 probe.remove();
 return size;
}

class CabinetSlide {
 readonly preview=document.createElement('article');
 private readonly slide:PptxGenJS.Slide;

 constructor(private readonly pptx:PptxGenJS,private readonly t:Translate,background:string,title:string,private readonly ink=INK){
  this.slide=pptx.addSlide();
  this.slide.background={color:background};
  this.preview.className='proposal-slide';
  this.preview.setAttribute('aria-label',this.t(title));
  this.preview.style.backgroundColor='#'+background;
 }

 private place(element:HTMLElement,x:number,y:number,w:number,h?:number){
  element.style.left=100*x/W+'%';
  element.style.top=100*y/H+'%';
  element.style.width=100*w/W+'%';
  if(h!==undefined)element.style.height=100*h/H+'%';
  this.preview.append(element);
 }

 addText(text:string,x:number,y:number,w:number,h:number,style:PptxGenJS.TextPropsOptions={}){
  const {fontFace='Arial',fontSize=10,color=this.ink,bold,align,charSpacing,valign}=style;
  const localized=this.t(text);
  const element=document.createElement('div');
  element.className='proposal-slide-text';
  element.textContent=localized;
  element.style.fontFamily=fontFace+(fontFace==='Georgia'?',serif':',sans-serif');
  element.style.color='#'+color;
  if(bold)element.style.fontWeight='bold';
  if(align)element.style.textAlign=align;
  if(charSpacing)element.style.letterSpacing=slideFont(charSpacing);
  if(valign==='top')element.style.alignContent='start';
  const fittedSize=fittedTextSize(element,w,h,fontSize,charSpacing??0);
  element.style.fontSize=slideFont(fittedSize);
  this.slide.addText(localized,{x,y,w,h,fontFace,color,margin:0,fit:'shrink',...style,fontSize:fittedSize});
  this.place(element,x,y,w,h);
 }

 addImage(data:string,x:number,y:number,w:number,h:number,alt:string){
  this.slide.addImage({data,x,y,w,h});
  const image=document.createElement('img');
  image.src=data;
  image.alt=this.t(alt);
  this.place(image,x,y,w,h);
 }

 addRule(x:number,y:number,w:number,color:string,points:number){
  this.slide.addShape(this.pptx.ShapeType.line,{x,y,w,h:0,line:{color,width:points}});
  const rule=document.createElement('span');
  rule.style.borderTop=slideFont(points)+' solid #'+color;
  this.place(rule,x,y,w);
 }

 addBackground(x:number,y:number,w:number,h:number,color:string,radius=0){
  const shape=radius?this.pptx.ShapeType.roundRect:this.pptx.ShapeType.rect;
  this.slide.addShape(shape,{x,y,w,h,rectRadius:radius,line:{color,transparency:100},fill:{color}});
  const background=document.createElement('span');
  background.style.backgroundColor='#'+color;
  if(radius)background.style.borderRadius=slideFont(radius*72);
  this.place(background,x,y,w,h);
 }

 addTable(rows:PptxGenJS.TableRow[],x:number,y:number,w:number,rowH:number,fontSize:number,columnWidths=[.27,.47,.26],rowRule?:string){
  const localized=rows.map(row=>row.map(cell=>typeof cell.text==='string'?{...cell,text:this.t(cell.text)}:cell));
  const noBorder:PptxGenJS.BorderProps={type:'none'};
  const border:PptxGenJS.TableCellProps['border']=rowRule
   ?[noBorder,noBorder,{type:'solid',color:rowRule,pt:.6},noBorder]
   :{type:'solid',color:LINE,pt:.35};
  this.slide.addTable(localized,{x,y,w,colW:columnWidths.map(fraction=>w*fraction),
   rowH,margin:rowRule?0:1.2,fontFace:'Arial',fontSize,color:this.ink,border,valign:'middle',autoPage:false});
  const table=document.createElement('table');
  table.className='proposal-slide-table';
  table.style.fontSize=slideFont(fontSize);
  table.style.color='#'+this.ink;
  if(rowRule){
   table.classList.add('proposal-slide-table--rules');
   table.style.setProperty('--proposal-row-rule','#'+rowRule);
  }
  const cols=document.createElement('colgroup');
  for(const fraction of columnWidths){
   const col=document.createElement('col');
   col.style.width=100*fraction+'%';
   cols.append(col);
  }
  table.append(cols);
  const head=table.createTHead();
  const body=table.createTBody();
  localized.forEach((row,index)=>{
   const line=(index===0?head:body).insertRow();
   line.style.height=slideFont(rowH*72);
   row.forEach(({text,options})=>{
    const cell=document.createElement(index===0?'th':'td');
    cell.textContent=typeof text==='string'?text:'';
    if(options?.align)cell.style.textAlign=options.align;
    if(options?.color)cell.style.color='#'+options.color;
    if(options?.fontSize)cell.style.fontSize=slideFont(options.fontSize);
    line.append(cell);
   });
  });
  this.place(table,x,y,w);
 }
}

function photoData(blob:Blob):Promise<string>{
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result));
  reader.onerror=()=>reject(Error('Не удалось прочитать снимок изделия.'));
  reader.readAsDataURL(blob);
 });
}

function fittedImage(src:string):Promise<ProposalImage>{
 return new Promise((resolve,reject)=>{
  const image=new Image();
  image.onload=()=>resolve({data:src,width:image.naturalWidth,height:image.naturalHeight});
  image.onerror=()=>reject(Error('Не удалось открыть изображение для PowerPoint.'));
  image.src=src;
 });
}

function brandImage(path:string):Promise<string>{
 return new Promise((resolve,reject)=>{
  const image=new Image();
  image.onload=()=>{
   const canvas=document.createElement('canvas');
   canvas.width=image.naturalWidth;
   canvas.height=image.naturalHeight;
   const context=canvas.getContext('2d');
   if(!context){reject(Error('Не удалось подготовить фирменную графику.'));return;}
   context.drawImage(image,0,0);
   try { resolve(canvas.toDataURL('image/png')); } catch(error) { reject(error); }
  };
  image.onerror=()=>reject(Error('Не удалось загрузить фирменную графику NORR MØBLER.'));
  image.src=path;
 });
}

function specificationFactoryName(item:CabinetSpecification) {
 return item.factoryName || (isCaliaSpecification(item) ? 'Calia Italia'
  : item.factory && item.factory!=='norr-mobler' ? item.factory : PROPOSAL_BRAND.officialName);
}

async function addCabinetSlide(pptx:PptxGenJS,t:Translate,item:CabinetSpecification,index:number,rate:CabinetEuroRate|null,language:FurnitureLanguage){
 const [view,front]=await Promise.all([item.photos.view,item.photos.front].map(async blob=>fittedImage(await photoData(blob))));
 const slide=new CabinetSlide(pptx,t,'FFFFFF',item.name);
 slide.addText(specificationFactoryName(item),.55,.33,7.8,.24,{color:RUBY,fontSize:8,charSpacing:2});
 slide.addText('Позиция '+String(index+1).padStart(2,'0'),9.3,.33,1.8,.24,{color:RUBY,align:'right',fontSize:8});
 slide.addRule(.55,.66,10.59,LINE,.65);
 slide.addText(item.name,.55,.85,4.14,.55,{fontFace:'Georgia',fontSize:26});
 slide.addText('Ширина × высота × глубина',.55,1.45,4,.22,{color:MUTED,fontSize:9});
 slide.addText(sizeText(item.size),.55,1.69,4,.27,{fontSize:13,bold:true});
 if(item.support)slide.addText('Опора · '+item.support,.55,2.01,4,.25,{fontSize:9});

 for(const [image,y,h,caption] of [[view,2.37,2.63,'3D-вид'],[front,5.27,1.32,'Фронтальный вид']] as const){
  slide.addBackground(.55,y,4.14,h,IVORY);
  const scale=Math.min(4.14/image.width,h/image.height);
  const width=image.width*scale,height=image.height*scale;
  slide.addImage(image.data,.55+(4.14-width)/2,y+(h-height)/2,width,height,caption);
  slide.addText(caption,.55,y+h+.035,4.14,.18,{color:MUTED,fontSize:8});
 }
 if(item.price){
  slide.addText('Стоимость комплектации',.55,7.06,4,.23,{fontSize:9,color:MUTED});
  const cents=cabinetEuroCents(item.price,item.priceInCents);
  const showConversion=language==='ru'&&!isCaliaSpecification(item);
  const rubles=showConversion?cabinetRubles(cents,rate):undefined;
  const currencyNote=showConversion&&cents!==undefined
   ?[rubles&&formatCabinetEuro(cents,language),cabinetRateLabel(rate)].filter(Boolean).join(' · '):undefined;
  const notes=[currencyNote,item.priceNote].filter(Boolean).join('\n');
  const label=language==='ru'?rubles||item.price:cents===undefined?'Цена по запросу':formatCabinetEuro(cents,language);
  slide.addText(label,.55,7.34,4,.4,{fontSize:21,bold:true,color:'28583E'});
  if(notes)slide.addText(notes,.55,7.77,4.14,.34,{fontSize:8,color:MUTED});
 }

 slide.addText(item.table?'Состав и отделка':'Состав и отделка модулей',5,.91,6.14,.32,{fontFace:'Georgia',fontSize:18});
 if(item.table){
  const {article,factoryCode,shape,support,finishes}=item.table;
  const details=[
   article&&'Артикул модели · '+article,
   factoryCode&&'Код комплектации · '+factoryCode,
   shape&&'Форма столешницы · '+shape.code+' · '+shape.label,
   support&&'Артикул опоры · '+support.article+' · '+support.name,
  ].filter((detail):detail is string=>!!detail);
  details.forEach((detail,line)=>slide.addText(detail,5,1.42+line*.34,6.14,.27,{bold:true,color:RUBY,fontSize:11}));
  slide.addTable(finishRows(finishes),5,1.52+details.length*.34,6.14,.31,10);
  return slide.preview;
 }
 const split=item.modules.length>2?Math.ceil(item.modules.length/2):item.modules.length;
 const columns=[item.modules.slice(0,split),item.modules.slice(split)].filter(column=>column.length);
 const columnWidth=columns.length===1?6.14:2.98;
 const rowsInColumn=(column:CabinetSpecification['modules'])=>column.reduce((rows,module)=>rows+1+Math.max(1,module.finishes?.length||0),0);
 const rowHeight=Math.min(columns.length===1?.28:.23,...columns.map(column=>(6.45-column.length*.54)/rowsInColumn(column)));
 const fontSize=Math.min(columns.length===1?10:8,Math.max(6,Math.floor(rowHeight*45)));
 for(const [columnIndex,column] of columns.entries()){
  const x=5+columnIndex*(columnWidth+.18);
  let y=1.42;
  for(const module of column){
   slide.addText(module.article+' · '+module.type,x,y,columnWidth,.22,{bold:true,color:RUBY,fontSize:9});
   slide.addText(sizeText(module.size),x,y+.23,columnWidth,.18,{fontSize:8,color:MUTED});
   const finishes=module.finishes?.length
    ?module.finishes
    :[{surface:'—',material:'Данные недоступны',article:undefined}];
   const rows=finishRows(finishes);
   slide.addTable(rows,x,y+.43,columnWidth,rowHeight,fontSize);
   y+=.54+rows.length*rowHeight;
  }
 }
 return slide.preview;
}

function finishRows(finishes:NonNullable<CabinetSpecification['modules'][number]['finishes']>):PptxGenJS.TableRow[]{
 return [
  ['Поверхность','Отделка','Артикул'].map(text=>({text,options:{bold:true,fill:{color:IVORY}}})),
  ...finishes.map(finish=>[{text:finish.surface},{text:finish.material},{text:finish.article||'—'}]),
 ];
}

function placeProduct(slide:CabinetSlide,image:ProposalImage,x:number,y:number,w:number,h:number,alt:string){
 const scale=Math.min(w/image.width,h/image.height);
 const width=image.width*scale,height=image.height*scale;
 slide.addImage(image.data,x+(w-width)/2,y+(h-height)/2,width,height,alt);
}

function roomDesignChrome(slide:CabinetSlide,label:string,factory:string,t:Translate){
 slide.addText(roomDesignProposalBrand.name,.33,.22,3,.29,{fontFace:'Georgia',fontSize:14,charSpacing:1.6});
 const breadcrumb=[factory,t('Персональная комплектация'),t(label)].join(' / ').toUpperCase();
 slide.addText(breadcrumb,5.75,.24,5.6,.18,{fontSize:6.4,color:ESCAPADE.header,align:'right'});
 slide.addRule(.33,.65,11.02,ESCAPADE.line,.65);
 slide.addText(roomDesignProposalBrand.domain.toUpperCase(),.33,7.85,4,.19,{fontSize:6,color:ESCAPADE.header});
}

function roomDesignFigures(item:CabinetSpecification,rate:CabinetEuroRate|null,language:FurnitureLanguage){
 const cents=cabinetEuroCents(item.price,item.priceInCents);
 if(language!=='ru')return cents===undefined?{label:'Цена по запросу'}:{label:formatCabinetEuro(cents,language),cents};
 // Calia favorites store the ruble quote, including each module's rounding.
 const savedRubles=isCaliaSpecification(item)&&/^\d+₽$/u.test(item.price.replace(/\s/gu,''));
 const rubleLabel=(!savedRubles&&cabinetRubles(cents,rate))||item.price;
 const rubles=/^(\d+)₽$/u.exec(rubleLabel.replace(/\s/gu,''));
 if(rubles&&Number.isSafeInteger(Number(rubles[1])))return {label:rubleLabel,rubles:Number(rubles[1])};
 if(cents!==undefined)return {label:formatCabinetEuro(cents,language),cents};
 return {label:item.price||'Цена по запросу'};
}

async function roomDesignProposalSlides(pptx:PptxGenJS,t:Translate,items:CabinetSpecification[],rate:CabinetEuroRate|null,language:FurnitureLanguage,profile:ProposalFactoryProfile|null,profiles?:ProposalFactoryProfile[]){
 const data=items.map(item=>{
  const upholstered=isCaliaSpecification(item)||item.factory==='saloni'||item.factory==='giovannetti';
  const finishes=item.table?.finishes??item.modules.flatMap(module=>module.finishes??[]);
  const materialSurface=upholstered?'Обивка':finishes.some(finish=>finish.surface==='Рама')?'Рама':'Столешница';
  const material=[...new Set(finishes.filter(finish=>finish.surface===materialSurface).map(finish=>finish.material))];
  const materialLabel=materialSurface==='Рама'?'Отделка рамы':upholstered?'Обивка':'Отделка столешницы';
  return {
   item,name:upholstered?item.name.replace(/ · (Calia Italia|Saloni|Giovannetti)$/i,''):item.name,
   factory:specificationFactoryName(item),
   version:item.table?.shape?.label??(item.modules.length===1?item.modules[0].type:''),
   article:item.factory==='giovannetti'?item.modules.map(m=>m.article).join(' + '):item.table?.factoryCode??item.table?.article??(item.modules.length===1?item.modules[0].article:''),
   price:roomDesignFigures(item,rate,language),material,materialLabel,
  };
 });
 const factories=[...new Set(data.map(({factory})=>factory))];
 const selectionBrand=factories.length===1?factories[0]:roomDesignProposalBrand.name;
 const primaryProfile=profile&&items.every(item=>isCaliaSpecification(item)||item.factory==='saloni')?profile:null;
 const photo=(blob:Blob)=>photoData(blob).then(fittedImage);
 const titleStyle={fontFace:'Georgia',fontSize:42};
 const sectionStyle={fontSize:6.8,color:ESCAPADE.olive,bold:true};
 const uppercase=(label:string)=>t(label).toLocaleUpperCase(furnitureLanguages[language].locale);
 const currency=new Intl.NumberFormat(furnitureLanguages[language].locale,{style:'currency',currency:'RUB',currencyDisplay:'narrowSymbol',maximumFractionDigits:0});
 const date=new Intl.DateTimeFormat(furnitureLanguages[language].locale,{dateStyle:'long'}).format(new Date());
 const cover=new CabinetSlide(pptx,t,'F6F2EA','Обложка',ESCAPADE.ink);
 const albumArt=await brandImage('/proposal/room-design-album-art.svg');
 cover.addImage(albumArt,0,0,W,H,'ROOM DESIGN');
 cover.addText(uppercase('Инструмент создания дизайн-проекта'),.44,1.64,6,.2,{fontSize:7,charSpacing:1.25});
 cover.addText(uppercase('Коммерческое\nпредложение'),8.4,3.03,3.1,.99,{fontFace:'Georgia',fontSize:21});
 cover.addText(factories.length===1?selectionBrand:profiles?'Спецификация':'Спецификация мебели',8.4,4.31,2.9,.3,{fontSize:13,bold:true});
 cover.addText(date,8.4,4.74,2.95,.24,{fontSize:9,color:ESCAPADE.muted});
 cover.addText('Увидеть пространство иначе.',8.4,6.56,3.01,.24,{fontSize:7,charSpacing:.85});

 const slides=[cover.preview];
 for(const selectionProfile of profiles ?? (primaryProfile?[primaryProfile]:[])){
  const [logo,hero]=await Promise.all([
   selectionProfile.logo ? brandImage(selectionProfile.logo).then(fittedImage).catch(()=>null) : null,
   selectionProfile.selection ? photo(selectionProfile.selection.image) : selectionProfile.hero?brandImage(selectionProfile.hero.src).then(fittedImage).catch(()=>null):undefined,
  ]);
  const factoryLabel=selectionProfile.selection?'Бренд':'О фабрике';
  const factory=new CabinetSlide(pptx,t,ESCAPADE.paper,factoryLabel,ESCAPADE.ink);
  roomDesignChrome(factory,factoryLabel,selectionProfile.name,t);
  factory.addText(uppercase(factoryLabel),.33,1.12,4.8,.17,sectionStyle);
  if(logo)placeProduct(factory,logo,.33,1.52,3.04,1.24,selectionProfile.name);
  factory.addText(profiles?selectionProfile.name:'Мебельная фабрика',.33,2.98,4.9,.59,{...titleStyle,fontSize:30});
  factory.addText(uppercase(selectionProfile.origin.join(' · ')),.33,3.75,5.05,.22,sectionStyle);
  factory.addText(selectionProfile.intro,.33,4.17,4.73,1.89,{fontSize:11,color:ESCAPADE.muted,valign:'top'});
  const illustration=selectionProfile.selection ?? selectionProfile.hero;
  if(hero&&illustration){
   factory.addBackground(5.52,1.52,5.83,5.08,ESCAPADE.panel,.21);
   placeProduct(factory,hero,5.74,1.73,5.39,4.66,'alt' in illustration?illustration.alt:illustration.caption);
   factory.addText(illustration.caption,5.74,6.75,5.39,.22,{fontSize:7,color:ESCAPADE.muted});
  }
  slides.push(factory.preview);
 }
 for(const entry of data){
  const {item,name,factory,version,article,material,materialLabel,price}=entry;
  const details=new CabinetSlide(pptx,t,ESCAPADE.paper,'Комплектация',ESCAPADE.ink);
  roomDesignChrome(details,'Комплектация',factory,t);
  details.addText('01 / '+uppercase('Комплектация'),.33,1.12,9.8,.17,sectionStyle);
  details.addText(name,.33,1.41,11.02,.65,titleStyle);
  details.addBackground(.33,2.3,6.99,4.64,ESCAPADE.panel,.21);
  if(item.catalogDetail||isCaliaSpecification(item)||item.factory==='saloni'||item.factory==='giovannetti'){
   placeProduct(details,await photo(item.photos.view),.6,2.57,6.45,4.1,name);
  }else{
   const [view,front]=await Promise.all([photo(item.photos.view),photo(item.photos.front)]);
   placeProduct(details,view,.6,2.48,6.45,3.09,'3D-вид');
   placeProduct(details,front,.6,5.62,6.45,.98,'Фронтальный вид');
   details.addText('Фронтальный вид',.6,6.65,6.45,.18,{fontSize:7,color:ESCAPADE.muted,align:'center'});
  }
  const frame=item.table?.finishes.find(finish=>finish.surface==='Каркас');
  const support=item.support||item.table?.support?.name||frame?.material||
   item.table?.finishes.find(finish=>finish.surface==='Опора')?.material||
   item.modules[0]?.finishes?.find(finish=>finish.surface==='Опора')?.material;
  const facts=[
   ['Версия',version],['Артикул',article],[item.catalogDetail?'Размеры':'Ширина × высота × глубина',item.catalogDetail?.dimensions??sizeText(item.size)],
   [item.catalogDetail?'Отделка':materialLabel,item.catalogDetail?.finish??material.join(' / ')],[frame?'Каркас':'Опора',support],
  ].filter((pair):pair is [string,string]=>Boolean(pair[1]));
  facts.forEach(([label,value],index)=>{
   const y=2.3+index*.75;
   details.addText(uppercase(label),7.74,y,3.61,.19,sectionStyle);
   details.addText(value,7.74,y+.21,3.61,.43,{fontSize:10,bold:true});
   details.addRule(7.74,y+.69,3.61,ESCAPADE.line,.45);
  });
  details.addText(uppercase('Цена'),7.74,6.21,3.61,.19,sectionStyle);
  details.addText(price.label,7.74,6.45,3.61,.47,{fontFace:'Georgia',fontSize:28});
  slides.push(details.preview);
 }
 for(const {item,name,factory} of data){
   if(item.table){
    const {finishes}=item.table;
    for(let offset=0;offset<finishes.length;offset+=10){
     const detail=new CabinetSlide(pptx,t,ESCAPADE.paper,'Состав и отделка',ESCAPADE.ink);
     roomDesignChrome(detail,'Состав и отделка',factory,t);
     detail.addText(uppercase('Состав и отделка'),.33,1.12,11.02,.17,sectionStyle);
     detail.addText(name,.33,1.41,11.02,.65,titleStyle);
     detail.addTable(finishRows(finishes.slice(offset,offset+10)),.59,2.43,10.5,.45,9);
     slides.push(detail.preview);
    }
    continue;
   }
   if(item.modules.length<2&&(isCaliaSpecification(item)||!item.modules.some(module=>module.finishes?.length)))continue;
   for(let offset=0;offset<item.modules.length;offset+=6){
    const modules=new CabinetSlide(pptx,t,ESCAPADE.paper,'Состав и отделка модулей',ESCAPADE.ink);
    roomDesignChrome(modules,'Состав и отделка модулей',factory,t);
    modules.addText('03 / '+uppercase('Состав и отделка модулей'),.33,1.12,11.02,.17,sectionStyle);
    modules.addText(name,.33,1.41,11.02,.65,titleStyle);
    const header=['Модуль','Размеры','Отделка'].map(label=>({text:uppercase(label),options:{bold:true,color:ESCAPADE.olive,fontSize:6.8}}));
    const rows=item.modules.slice(offset,offset+6).map(module=>[
     {text:module.type+' · '+module.article},
     {text:sizeText(module.size)},
     {text:module.finishes?.map(finish=>[finish.surface,finish.material,finish.article].filter(Boolean).join(' · ')).join('\n')||'—'},
    ]);
    modules.addBackground(.33,2.26,11.02,rows.length*.65+.99,ESCAPADE.panel,.22);
    modules.addTable([header,...rows],.59,2.43,10.5,.65,9,[.3,.25,.45],ESCAPADE.line);
    slides.push(modules.preview);
   }
 }

 const totalRubles=data.reduce((sum,entry)=>sum+(entry.price.rubles??0),0);
 const totalEuroCents=data.reduce((sum,entry)=>sum+(entry.price.cents??0),0);
 const total=[totalRubles?currency.format(totalRubles):'',totalEuroCents?formatCabinetEuro(totalEuroCents,language):''].filter(Boolean).join(' + ');
 const partial=data.some(entry=>entry.price.rubles===undefined&&entry.price.cents===undefined);
 for(let offset=0;offset<data.length;offset+=5){
  const summary=new CabinetSlide(pptx,t,ESCAPADE.paper,'Коммерческая сводка',ESCAPADE.ink);
  roomDesignChrome(summary,'Коммерческая сводка',selectionBrand,t);
  summary.addText('03 / '+uppercase('Коммерческая сводка'),.33,1.12,11.02,.17,sectionStyle);
  summary.addText(profiles?'Ваша подборка.':'Ваша подборка мебели.',.33,1.39,11.02,.66,titleStyle);
  const header=['Позиция','Комплектация','Кол-во','Цена за единицу','Сумма']
   .map(label=>({text:uppercase(label),options:{bold:true,color:ESCAPADE.olive,fontSize:6.8}}));
  const alignPrice={align:'right' as const};
  const rows=data.slice(offset,offset+5).map(({item,name,factory,material,price})=>[
   {text:factories.length>1?name+'\n'+factory:name},{text:[item.catalogDetail?.dimensions??sizeText(item.size),item.catalogDetail?.finish,...material].filter(Boolean).join(' / ')},{text:item.catalogDetail?.unit??'1'},
   {text:price.label,options:alignPrice},{text:price.label,options:alignPrice},
  ]);
  const lastPage=offset+5>=data.length;
  const showSubtotal=lastPage&&partial&&Boolean(total);
  const tableY=2.32,rowHeight=.47,rowsEnd=tableY+(rows.length+1)*rowHeight;
  const panelBottom=rowsEnd + (lastPage ? .82 : .48) + (showSubtotal ? .22 : 0);
  summary.addBackground(.33,2.26,11.02,panelBottom-2.26,ESCAPADE.panel,.23);
  summary.addTable([header,...rows],.59,tableY,10.5,rowHeight,8.9,[.232,.401,.073,.157,.137],ESCAPADE.line);
  if(lastPage){
   const amount=total||t('Цена по запросу');
   const amountWidth=2.46;
   summary.addText(uppercase(showSubtotal?'Сумма по позициям с ценой':'Итого'),5.43,rowsEnd+.31,2.96,.22,{...sectionStyle,align:'right'});
   summary.addText(amount,8.63,rowsEnd+.2,amountWidth,.5,{fontFace:'Georgia',fontSize:31,bold:true,align:'right'});
   if(showSubtotal){
    summary.addText('Позиции с ценой по запросу не включены в эту сумму. Итоговая стоимость уточняется.',.59,rowsEnd+.71,10.5,.23,{fontSize:7,color:ESCAPADE.muted});
   }
   const notesY=panelBottom+.22;
   summary.addText(uppercase('Условия'),.44,notesY+.065,7.17,.19,sectionStyle);
   summary.addText('В предложении указаны выбранная комплектация и действующие для неё цены. Наличие, сроки, доставку, сборку и окончательные условия заказа подтверждает Room Design. Цвета на экране могут отличаться от физических образцов.',.44,notesY+.31,7.20,.59,{fontSize:8.1,color:ESCAPADE.muted,valign:'top'});
   summary.addBackground(8.1,notesY,3.14,1.25,ESCAPADE.dark,.22);
   summary.addText('Готовы к следующему шагу?',8.38,notesY+.23,2.57,.32,{fontFace:'Georgia',fontSize:17,color:'FFFFFF'});
   summary.addText('Свяжитесь с Room Design, чтобы подтвердить заказ.',8.38,notesY+.6,2.57,.25,{fontSize:7.2,color:'FFFFFF'});
   summary.addText(`${roomDesignProposalBrand.domain.toUpperCase()}  /  ${CABINET_ORDER_RECIPIENT.toUpperCase()}`,8.38,notesY+.92,2.57,.18,{fontSize:6.4,bold:true,color:'FFFFFF'});
  }else{
   summary.addText(uppercase('Продолжение на следующей странице'),.59,rowsEnd+.15,10.5,.18,sectionStyle);
  }
  slides.push(summary.preview);
 }
 return slides;
}

export async function createCabinetSpecification(items:CabinetSpecification[],rate:CabinetEuroRate|null,language:FurnitureLanguage,roomDesign:boolean,factory:ProposalFactoryProfile|null,profiles?:ProposalFactoryProfile[]){
 const t=(text:string)=>translateFurnitureText(text,language);
 const pptx=new PptxGenJS();
 pptx.defineLayout({name:'CABINET_A4',width:W,height:H});
 pptx.layout='CABINET_A4';
 pptx.author=roomDesign?roomDesignProposalBrand.name:PROPOSAL_BRAND.officialName;
 pptx.company=roomDesign?roomDesignProposalBrand.domain:PROPOSAL_BRAND.contactDomain;
 pptx.title=t('Коммерческое предложение')+' · '+pptx.author;
 pptx.theme={headFontFace:'Georgia',bodyFontFace:'Arial'};

 if(roomDesign){
  const slides=await roomDesignProposalSlides(pptx,t,items,rate,language,factory,profiles);
  return {slides,write:()=>writeSpecification(pptx)};
 }

 const [coverBrand,closingBrand]=await Promise.all([brandImage(PROPOSAL_BRAND.coverAsset),brandImage(PROPOSAL_BRAND.circleAsset)]);
 const cover=new CabinetSlide(pptx,t,IVORY,'Обложка');
 cover.addImage(coverBrand,0,0,6.63,H,PROPOSAL_BRAND.officialName);
 cover.addRule(7.28,1.35,.42,RUBY,1.2);
 cover.addText('Коммерческое\nпредложение',7.28,1.77,3.78,1.24,{fontFace:'Georgia',fontSize:27});
 cover.addText('Спецификация мебели',7.28,3.25,3.7,.35,{color:MUTED,fontSize:12});
 cover.addText(PROPOSAL_BRAND.domain,8.89,7.65,2.22,.22,{color:MUTED,align:'right',fontSize:8,charSpacing:1.2});

 const slides=[cover.preview];
 for(const [index,item] of items.entries())slides.push(await addCabinetSlide(pptx,t,item,index,rate,language));

 const closing=new CabinetSlide(pptx,t,IVORY,'Заключительный слайд');
 closing.addImage(closingBrand,(W-4.85)/2,.87,4.85,4.85,PROPOSAL_BRAND.officialName);
 closing.addText('Спасибо за ваш выбор',1.2,6.12,W-2.4,.57,{fontFace:'Georgia',fontSize:24,align:'center'});
 closing.addText(PROPOSAL_BRAND.contactDomain,1.2,6.91,W-2.4,.25,{color:RUBY,fontSize:11,align:'center'});

 slides.push(closing.preview);
 return {slides,write:()=>writeSpecification(pptx)};
}

async function writeSpecification(pptx:PptxGenJS){
 const file=await pptx.write({outputType:'blob',compression:true});
 if(!(file instanceof Blob))throw Error('Не удалось создать файл PowerPoint.');
 return file;
}

// Shared Room Design slides keep the on-screen preview and the editable PPTX in sync.
export { CabinetSlide, ESCAPADE, brandImage, fittedImage, placeProduct, writeSpecification };
