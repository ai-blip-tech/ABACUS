import type { FurnitureCatalogSource } from "./furniture-catalog";

export type CatalogProduct = { id:string; sourceId?:string; priceUnit?:string; priceNotice?:string; hasModel3D?:boolean; model3dUrl?:string; source?:FurnitureCatalogSource|"gomoon"; brand:string; name:string; article:string; image:string; images:string[]; url:string; price:number; oldPrice:number; available:boolean; category:string; subtype:string; color:string; material:string; widthMm:number|null; depthMm:number|null; heightMm:number|null; description:string; parameters:{name:string;value:string}[] };
