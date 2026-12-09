import type {TableConfiguratorKind} from '../lib/planning-plan/table-configurator-kinds';

export type CatalogFurniture = {
 name:string;
 article:string;
 widthMm:number;
 heightMm:number;
 depthMm:number;
 circular?:true;
 category?:TableConfiguratorKind;
 surfaces?:'metal'|'frame'|'fixed';
 texturedMetalOnly?:true;
 priceEuro?:number;
 prices?:readonly [number|null,number|null,number|null,number|null];
};

// Dimensions are kept in the order shown by the configurator. Prices are ex works in euros.
const product=(name:string,article:string,widthMm:number,depthMm:number,heightMm:number)=>
 ({name,article,widthMm,depthMm,heightMm});

function shelf(name:string,article:string,widthMm:number,depthMm:number,heightMm:number,priceEuro:number):CatalogFurniture{
 return {...product(name,article,widthMm,depthMm,heightMm),category:'shelving',surfaces:'metal',priceEuro};
}

export const sonorousFurniture={
 'core-mirror':{...product('Core','CR',1000,10,1000),category:'mirror',surfaces:'frame',prices:[null,null,254,310]},
 'bs-rnd':{...product('Ronda','BS-RND',489,369,501),category:'nightstand',surfaces:'fixed'},
 'klbs-42':{...product('Klee','KLBS-42',422,406,553),category:'nightstand',surfaces:'fixed'},
 'klbs-42s':{...product('Klee S','KLBS-42S',422,406,553),category:'nightstand',surfaces:'fixed'},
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
 // Sonorous price list, pp. 68–69 and 72 (nominal factory sizes).
 'ct-msh':{...product('Mushroom · CT-MSH','CT-MSH',400,500,530),prices:[67,71,80,88]},
 'ct-plt-set-a':{...product('Plato A','CT-PLT-SET-A',800,800,330),circular:true,surfaces:'metal',texturedMetalOnly:true,priceEuro:176},
 'ct-plt-set-b':{...product('Plato B','CT-PLT-SET-B',500,500,260),circular:true,surfaces:'metal',texturedMetalOnly:true,priceEuro:141},
 'ct-set-dvr-a':{...product('DVR A','CT-SET-DVR-A',1000,1000,300),prices:[171,192,237,276]},
 'ct-set-dvr-b':{...product('DVR B','CT-SET-DVR-B',1300,290,400),prices:[108,116,132,147]},
 'ct-set-dvr-c':{...product('DVR C','CT-SET-DVR-C',600,600,500),circular:true,prices:[92,100,116,130]},
 'ct-set-pebble-a':{...product('Pebble A','CT-SET-PEBBLE A',820,850,400),prices:[81,128,159,251]},
 'ct-set-pebble-b':{...product('Pebble B','CT-SET-PEBBLE B',740,760,330),prices:[64,110,141,233]},
 'ct-set-pebble-c':{...product('Pebble C','CT-SET-PEBBLE C',470,480,260),prices:[46,55,64,73]},
 'ct-sr':{...product('CT-SR','CT-SR',900,900,280),texturedMetalOnly:true,prices:[284,301,337,369]},
 // These models have no configurable finishes. PG1 body with both standard fronts has no extra charge.
 es80d:{...product('ES80D','ES80D',800,800,330),surfaces:'fixed',priceEuro:376},
 es90d:{...product('ES90D','ES90D',1200,600,330),surfaces:'fixed',priceEuro:398},
 es91d:{...product('ES91D','ES91D',900,900,330),surfaces:'fixed',priceEuro:408},
} satisfies Record<string,CatalogFurniture>;
