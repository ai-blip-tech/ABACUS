import type {TableConfiguratorKind} from '../lib/planning-plan/table-configurator-kinds';

export type CatalogFurniture = {
 name:string;
 article:string;
 widthMm:number;
 heightMm:number;
 depthMm:number;
 circular?:true;
 category?:TableConfiguratorKind;
 surfaces?:'metal'|'frame'|'cladding';
 texturedMetalOnly?:true;
 priceEuro?:number;
 prices?:readonly [number|null,number|null,number|null,number|null];
 frontSurcharge?:PriceGroups;
 lowerGlassShelf?:true;
};

// Dimensions are kept in the order shown by the configurator. Prices are ex works in euros.
const product=(name:string,article:string,widthMm:number,depthMm:number,heightMm:number)=>
 ({name,article,widthMm,depthMm,heightMm});

function shelf(name:string,article:string,widthMm:number,depthMm:number,heightMm:number,priceEuro:number):CatalogFurniture{
 return {...product(name,article,widthMm,depthMm,heightMm),category:'shelving',surfaces:'metal',priceEuro};
}

type PriceGroups = readonly [number,number,number,number];

export const eklipseArticle='CLOUD9';
const eklipsePrices:PriceGroups=[557,575,638,658];

function box(article:string,widthMm:number,depthMm:number,body:PriceGroups,front:PriceGroups):CatalogFurniture{
 // Sonorous p. 68 gives separate prices for the body and a surcharge for each of the two identical fronts.
 const prices:PriceGroups=[body[0]+2*front[0],body[1]+2*front[1],body[2]+2*front[2],body[3]+2*front[3]];
 return {...product(article,article,widthMm,depthMm,330),surfaces:'cladding',prices};
}

export const sonorousFurniture={
 'core-mirror':{...product('Core','CR',1000,10,1000),category:'mirror',surfaces:'frame',prices:[null,null,254,310]},
 // Sonorous p. 42. The Body price already includes the factory PG1 drawer front.
 'bs-rnd':{...product('Ronda','BS-RND',489,369,501),category:'nightstand',prices:[148,150,154,160]},
 'klbs-42':{...product('Klee','KLBS-42',422,406,553),category:'nightstand',prices:[147,154,169,183],frontSurcharge:[0,2,6,9]},
 'klbs-42s':{...product('Klee S','KLBS-42S',422,406,553),category:'nightstand',prices:[161,172,194,213],frontSurcharge:[0,2,6,9],lowerGlassShelf:true},
 anchor:{...product('Anchor','DR-ANC',1601,376,746),category:'console',prices:[274,285,309,330]},
 'axis-duo':{...product('Axis Duo','DR-AXD',1212,264,789),category:'console',prices:[233,244,267,286]},
 swing:{...product('Swing','DR-SWN',1509,450,851),category:'console',prices:[542,579,659,729]},
 'ss-atl':shelf('Atlas','SS-ATL',1130,350,1535,399),
 'ss-atl-xl':shelf('Atlas XL','SS-ATL-XL',1130,350,1917,474),
 'ss-nx100150':shelf('Nexa 100 × 150','SS-NX100150',1000,400,1500,169),
 'ss-nx120205':shelf('Nexa 120 × 205','SS-NX120205',1200,450,2050,272),
 'ss-nx150150':shelf('Nexa 150 × 150','SS-NX150150',1500,300,1500,198),
 'ss-nx150250':shelf('Nexa 150 × 250','SS-NX150250',1500,400,2500,295),
 'ss-nx40200':shelf('Nexa 40 × 200','SS-NX40200',400,400,2001,124),
 // Dimensions measured from the supplied FBX models.
 'eklipse-close':{...product('Сложен',eklipseArticle,1319,785,408),prices:eklipsePrices},
 'eklipse-unfold':{...product('Разложен',eklipseArticle,1319,1061,612),prices:eklipsePrices},
 kalliope:{...product('Kalliope Coffee Table','CT-SET DFR-A',943,1108,380),prices:[171,193,268,322]},
 linus:{...product('Linus Side Table','CT-SET DFR-B',551,554,553),prices:[98,104,122,135]},
 // Sonorous price list, pp. 68–69 and 72 (nominal factory sizes).
 'ct-msh':{...product('Mushroom · CT-MSH','CT-MSH',400,500,530),prices:[67,71,80,88]},
 'ct-plt-set-a':{...product('Plato A','CT-PLT-SET-A',800,800,330),circular:true,surfaces:'metal',texturedMetalOnly:true,priceEuro:176},
 'ct-plt-set-b':{...product('Plato B','CT-PLT-SET-B',500,500,260),circular:true,surfaces:'metal',texturedMetalOnly:true,priceEuro:141},
 'ct-set-dvr-a':{...product('SQUARE DVR A','CT-SET-DVR-A',1000,1000,300),prices:[171,192,237,276]},
 'ct-set-dvr-b':{...product('LONG DVR B','CT-SET-DVR-B',1300,290,400),prices:[108,116,132,147]},
 'ct-set-dvr-c':{...product('ROUND DVR C','CT-SET-DVR-C',600,600,500),circular:true,prices:[92,100,116,130]},
 'ct-set-pebble-a':{...product('A','CT-SET-PEBBLE A',820,850,400),prices:[81,128,159,251]},
 'ct-set-pebble-b':{...product('B','CT-SET-PEBBLE B',740,760,330),prices:[64,110,141,233]},
 'ct-set-pebble-c':{...product('C','CT-SET-PEBBLE C',470,480,260),prices:[46,55,64,73]},
 'ct-sr':{...product('CT-SR','CT-SR',900,900,280),texturedMetalOnly:true,prices:[284,301,337,369]},
 es80d:box('ES80D',800,800,[376,398,446,488],[0,5,16,25]),
 es90d:box('ES90D',1200,600,[398,426,486,540],[0,4,12,19]),
 es91d:box('ES91D',900,900,[408,435,493,544],[0,6,18,28]),
} satisfies Record<string,CatalogFurniture>;
