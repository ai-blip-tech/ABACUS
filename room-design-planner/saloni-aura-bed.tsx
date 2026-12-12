import {CabinetSelect} from './cabinet-select';
import {useFurnitureLanguage} from './furniture-language';
import type {SaloniGeometry, SaloniPart} from './saloni-configurator-scene';

export const saloniAuraBedId = 'aura-bedstead';

const sides = ['left', 'right'] as const;
type Side = typeof sides[number];
const sideLabels = {left: 'Слева', right: 'Справа'} as const;
const drawerLabels = {left: 'Прикроватный ящик слева', right: 'Прикроватный ящик справа'} as const;
const drawerFinishes = [
  {id: 'cinnamon', label: 'Cinnamon', color: '#705c43', roughness: .28,
    article: {left: '100000058893', right: '100000058892'}},
  {id: 'sandstone', label: 'Sandstone', color: '#cecabe', roughness: .28,
    article: {left: '100000058895', right: '100000058894'}},
] as const;

export type AuraDrawers = Partial<Record<Side, string>>;

export function auraBedDrawerParts(geometry: SaloniGeometry, drawers?: AuraDrawers): SaloniPart[] {
  const scale = geometry.bedScale ?? [1, 1, 1];
  return sides.flatMap(side => {
    const finish = drawerFinishes.find(item => item.id === drawers?.[side]);
    if (!finish) return [];
    const direction = side === 'left' ? -1 : 1;
    const id = `${geometry.id}-aura-drawer-${side}`;
    return [{
      id, offset: [direction * 1.188 * scale[0], -.914 * scale[2]], elevation: .372, rotationY: 0,
      scale, fixedWoodFinish: finish,
      geometry: {
        id, file: '/saloni-configurator/models/aura-bedstead/drawer.glb',
        article: finish.article[side], label: drawerLabels[side], module: false, supports: false,
        dimensions: [Math.round(471 * scale[0]), 105, Math.round(330 * scale[2])],
      },
    }];
  });
}

export function SaloniAuraBedOptions({drawers, onSelect}: {
  drawers?: AuraDrawers;
  onSelect: (side: Side, finish: string) => void;
}) {
  const {t} = useFurnitureLanguage();
  const options = [
    {value: '', label: t('Полка · Walnut 3')},
    ...drawerFinishes.map(finish => ({value: finish.id, label: `${t('Ящик')} · ${finish.label}`})),
  ];
  return <>
    <p>{t('Шпон изголовья и каркаса')} · Walnut 3</p>
    {sides.map(side => <div key={side} className="rd-cabinet-finish-field rd-calia-field">
      <span>{t(sideLabels[side])}</span>
      <CabinetSelect label={sideLabels[side]} value={drawers?.[side] ?? ''} options={options}
        onChange={finish => onSelect(side, finish)}/>
    </div>)}
  </>;
}
