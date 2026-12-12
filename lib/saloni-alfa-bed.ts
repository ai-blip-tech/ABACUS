export const saloniAlfaBedId = 'alfa-bedstead';
export const alfaPanelLimit = 15;

export const alfaBedSizes = [
  {width: 90, length: 200, slim: ['100000006580'], wide: ['100000006571'], leather: ['100000056072']},
  {width: 100, length: 200, slim: ['100000006572'], wide: ['100000006563'], leather: ['100000056063']},
  {width: 120, length: 200, slim: ['100000006573'], wide: ['100000006564'], leather: ['100000056064']},
  {width: 140, length: 200, slim: ['100000006574'], wide: ['100000006565'], leather: ['100000056065']},
  {width: 153, length: 203, slim: ['100000006575'], wide: ['100000006566'], leather: ['100000056066']},
  {width: 160, length: 200, slim: ['100000006576'], wide: ['100000006567'], leather: ['100000056067']},
  {width: 180, length: 200, slim: ['100000006577'], wide: ['100000006568'], leather: ['100000056069']},
  {width: 193, length: 203, slim: ['100000006578'], wide: ['100000006569'], leather: ['100000056070']},
  {width: 200, length: 200, slim: ['100000006579'], wide: ['100000006570'], leather: ['100000056071']},
] as const;

export const alfaBedPanels = {
  'fabric-25': {width: 25, label: 'Мягкая панель 25 см', fabric: ['100000006550'], leather: ['100000019740']},
  'fabric-80': {width: 80, label: 'Мягкая панель 80 см', fabric: ['100000006560'], leather: ['100000019738']},
  'fabric-90': {width: 90, label: 'Мягкая панель 90 см', fabric: ['100000055591']},
  'fabric-140': {width: 140, label: 'Мягкая панель 140 см', fabric: ['100000006543'], leather: ['100000019735']},
  'quilted-80': {width: 80, label: 'Стёганая панель 80 см', leather: ['100000019739']},
  'quilted-90': {width: 90, label: 'Стёганая панель 90 см', fabric: ['100000050953'], leather: ['100000051250']},
  'quilted-140': {width: 140, label: 'Стёганая панель 140 см', fabric: ['100000006542'], leather: ['100000019736']},
  'wood-25': {width: 25, label: 'Деревянная панель 25 см'},
  'wood-80': {width: 80, label: 'Деревянная панель 80 см'},
  'light-25': {width: 25, label: 'Деревянная панель с бра и розеткой 25 см'},
} as const satisfies Record<string, {
  width: number;
  label: string;
  fabric?: readonly [string];
  leather?: readonly [string];
}>;

export type AlfaPanelId = keyof typeof alfaBedPanels;

export function alfaPanelArticle(id: AlfaPanelId, leather: boolean) {
  const panel = alfaBedPanels[id];
  return leather ? 'leather' in panel ? panel.leather[0] : undefined
    : 'fabric' in panel ? panel.fabric[0] : undefined;
}

export const alfaSlim80Offer = ['100000032936'] as const;
export const alfaBedQuoteArticles = new Map(
  [[alfaSlim80Offer, true] as const,
    ...alfaBedSizes.flatMap(({slim, wide, leather}) => [[slim, true], [wide, true], [leather, false]] as const),
    ...Object.values(alfaBedPanels).flatMap(panel => [
      ...'fabric' in panel ? [[panel.fabric, true] as const] : [],
      ...'leather' in panel ? [[panel.leather, false] as const] : [],
    ]),
  ].map(([[article], fabricPriced]) => [String(article), fabricPriced] as const),
);
