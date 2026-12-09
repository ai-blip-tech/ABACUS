import {tableConfiguratorOptions} from './table-configurator-kinds.ts';

export const cabinetConfiguratorKinds={
 dresser:{category:'sideboards',label:'Комоды'},
 tv_stand:{category:'tv',label:'ТВ-тумбы'},
 wall:{category:'wall',label:'Настенные шкафы'},
 'transparent-wall':{category:'transparent-wall',label:'Прозрачные настенные шкафы'},
 bars:{category:'bars',label:'Бары'},
} as const;

export type CabinetConfiguratorKind=keyof typeof cabinetConfiguratorKinds;
export type CabinetConfiguratorCategory=typeof cabinetConfiguratorKinds[CabinetConfiguratorKind]['category'];

export function isCabinetConfiguratorKind(value:string|null):value is CabinetConfiguratorKind{
 return value!==null&&Object.hasOwn(cabinetConfiguratorKinds,value);
}

const byLabel=(left:{label:string},right:{label:string})=>left.label.localeCompare(right.label,'ru');

export const cabinetConfiguratorOptions=Object.entries(cabinetConfiguratorKinds)
 .map(([kind,{category,label}])=>({kind,value:category,label}))
 .sort(byLabel);

export const furnitureConfiguratorOptions=[...cabinetConfiguratorOptions,...tableConfiguratorOptions].sort(byLabel);
