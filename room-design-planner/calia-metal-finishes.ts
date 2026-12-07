const metalFinishes = {
 shiny: {label:'Глянцевый металл', material:{color:0xc6c5c4, metalness:.84, roughness:.18}},
 satin: {label:'Сатинированный металл', material:{color:0xc4bcb2, metalness:.74, roughness:.42}},
 graubraun: {label:'Graubraun', material:{color:0x554844, metalness:.48, roughness:.53}},
 'antique-bronze': {label:'Античная бронза', material:{color:0x635042, metalness:.69, roughness:.36}},
 'matt-black': {label:'Матовый чёрный', material:{color:0x282726, metalness:.24, roughness:.65}},
 titanium: {label:'Титан', material:{color:0x534e44, metalness:.81, roughness:.27}, onRequest:true},
 copper: {label:'Медь', material:{color:0xa56b4e, metalness:.82, roughness:.26}, onRequest:true},
 champagne: {label:'Шампань', material:{color:0xb8a882, metalness:.77, roughness:.38}, onRequest:true},
} as const;

type CaliaMetalFinishId = keyof typeof metalFinishes;
export type CaliaBaseFinish = {
 id:string;
 label:string;
 material:{color:number; metalness:number; roughness:number};
 onRequest?:true;
 colorSample?:string;
 woodTexture?:string;
};
export type CaliaMetalFinish=CaliaBaseFinish & {id:CaliaMetalFinishId};

export function caliaBaseFinishSwatch(id:string){
 return `/calia-configurator/assets/puella-base-finishes/${id}.webp`;
}

const finishes:CaliaMetalFinish[] = Object.entries(metalFinishes).map(([id,finish])=>({
 id:id as CaliaMetalFinishId, ...finish,
}));

export const puellaDefaultMetalFinish = 'shiny';
export const elisirDefaultMetalFinish = 'antique-bronze';
export const standardMetalFinishes = finishes.filter(finish=>!finish.onRequest);
export const specialMetalFinishes = finishes.filter(finish=>finish.onRequest);

export function resolveCaliaMetalFinish(id:unknown, defaultId:CaliaMetalFinishId, allowSpecial:boolean) {
 return finishes.find(finish=>finish.id===id && (allowSpecial || !finish.onRequest))
  ?? finishes.find(finish=>finish.id===defaultId)!;
}

const woodFinishes:CaliaBaseFinish[]=(Object.entries({
 'wood-coal':['Бук угольный',0x211c1d],
 'wood-cherry':['Бук под вишню',0x60321d],
 'wood-natural':['Натуральный бук',0xc8a973],
 'wood-pale-walnut':['Бук под светлый орех',0x9f763d],
 'wood-dark-walnut':['Бук под тёмный орех',0x533729],
 'wood-burnished-walnut':['Бук под патинированный орех',0x3d3025],
 'wood-rosewood':['Бук под палисандр',0x352a28],
 'wood-black':['Чёрный бук',0x1b1b1c],
 'wood-silver':['Серебристый бук',0xb0b8bb],
 } as const)).map(([id,[label,color]])=>({
  id,label,woodTexture:caliaBaseFinishSwatch(id),material:{color,metalness:0,roughness:.61},
 }));

const baseFinishes:CaliaBaseFinish[]=[...finishes,...woodFinishes,
 {id:'satin-brass',label:'Сатинированная латунь',colorSample:'#ae9050',material:{color:0xae9050,metalness:.77,roughness:.45}},
 {id:'brown-bronze',label:'Коричневая бронза',colorSample:'#654c3f',material:{color:0x654c3f,metalness:.59,roughness:.48}},
];
const byFinish=new Map(baseFinishes.map(finish=>[finish.id,finish]));
export const caliaBaseFinishes=(ids:readonly string[])=>ids.flatMap(id=>{
 const finish=byFinish.get(id);
 return finish?[finish]:[];
});
const standardIds=standardMetalFinishes.map(finish=>finish.id);
const metalIds=[...standardIds,...specialMetalFinishes.map(finish=>finish.id)];
const woodIds=woodFinishes.map(finish=>finish.id);

// Each row starts with the standard finish for the exact factory version.
export function caliaArmchairBaseFinishes(model:string,article:string){
 const code=article.split('-').at(-1);
 const swivel=code==='143'||code==='P69';
 const idsByModel:Record<string,readonly string[]>={
  jacob:['shiny',...(swivel?standardIds:metalIds)],
  norman:['satin-brass','shiny','brown-bronze','matt-black'],
  drusilla:['graubraun',...metalIds],
  'coco-poltrona':['shiny',...metalIds],
  'fleur-poltrona':['antique-bronze',...metalIds],
  'venere-poltrona':['antique-bronze',...metalIds],
  'hotel-poltrona':['wood-rosewood',...woodIds],
  'delizia-2':['wood-rosewood',...woodIds],
  deliziosa:code==='H96'?['shiny']:['wood-rosewood',...woodIds],
  deliziante:code==='H96'?['shiny']:['wood-pale-walnut','wood-natural','wood-silver'],
  milla:code==='P98'?['matt-black']:code==='Q58'?['shiny','graubraun','antique-bronze','matt-black','titanium']:['graubraun',...metalIds],
 };
 return [...new Set(idsByModel[model]??[])].map(id=>byFinish.get(id)!);
}
