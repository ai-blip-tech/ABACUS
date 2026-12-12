import tables from './saloni-table-finishes.json';

export type SaloniWoodModuleFinish = {label: string; color: string; image?: string; roughness?: number};
export type SaloniTableFinish = SaloniWoodModuleFinish & {
 id: string; baseArticle?: string; note?: string; upholstered?: boolean; priceOnRequest?: boolean;
};

const saloniTableFinishGroups: Record<string, readonly (readonly SaloniTableFinish[])[]> = tables;
const picasso = {
 label: 'Picasso',
 image: '/saloni-configurator/swatches/kit/kit-natural-woods-picasso.webp',
 color: '#655346',
};

export function saloniTableFinishOptions(model: string, code?: string) {
 const groups = Object.hasOwn(saloniTableFinishGroups, model) ? saloniTableFinishGroups[model] : [];
 return code === undefined ? groups.flat() : groups.find(options => options.some(finish => finish.id === code)) ?? [];
}

export const saloniWoodModuleFinishes: ReadonlyMap<string, SaloniWoodModuleFinish> = new Map<string, SaloniWoodModuleFinish>([
 ['100000043458', picasso],
 ['100000030073', {label: 'Тёмная отделка', color: '#383531'}],
]);

export const saloniLeatherModuleArticles: ReadonlySet<string> = new Set([
 '100000042406',
 '100000057180',
 '100000057187',
 '100000032917',
 '100000007153',
 '100000034154',
 '100000043801',
 '100000038498',
 '100000044153',
 '100000042163',
 '100000060409',
 '100000062046',
 '100000062053',
]);
