import type {ReactNode} from 'react';
import {atlantaBedSizes, atlantaBlackBedSizes, atlantaSideOffers, atlantaBlackSideOffers, saloniAtlantaBedId, saloniAtlantaBlackBedId} from '../lib/saloni-atlanta-bed';
import {SaloniHeadboardPicker} from './saloni-headboard-picker';
import {CabinetSelect} from './cabinet-select';
import {useFurnitureLanguage} from './furniture-language';
import type {SaloniGeometry, SaloniPart} from './saloni-configurator-scene';

const assets = '/saloni-configurator/models/atlanta-bedstead';
const boardHeight = 1340;
const panelDepth = 130;
const frameDepthAllowance = 40;
const riserHeight = 340;
const sidePanels = {
  'side-65': {width:65, label:'Боковая панель 65 см'},
  'side-90': {width:90, label:'Боковая панель 90 см'},
  'light-65': {width:65, label:'Панель с бра и розеткой 65 см'},
  'light-90': {width:90, label:'Панель с бра и розеткой 90 см'},
} as const;
const finishes = [
  {id:'greige', label:'Greige (RAL 7006)', color:'#756b60'},
  {id:'sandstone', label:'Sandstone (Matt)', color:'#b6a48b'},
];
type SidePanel = keyof typeof sidePanels;
type AtlantaPanel = SidePanel | 'center';
const sidePanelLimit = 6;
export type AtlantaHeadboard = {row: AtlantaPanel[]; riser: boolean; wood: string};

const variantsOf = (sizes: readonly (typeof atlantaBedSizes[number] | typeof atlantaBlackBedSizes[number])[]): SaloniGeometry[] => sizes.map(({width, length, base}) => ({
  id: String(width),
  label: `Zero Box · ${width} × ${length} см`,
  file: `${assets}/base-${width}.glb?v=2`,
  dimensions: [width * 10 + 120, 285, length * 10 + frameDepthAllowance],
  module: false, supports: false, article: base[0],
}));

export const atlantaBedVariants = variantsOf(atlantaBedSizes);
export const atlantaBlackBedVariants = variantsOf(atlantaBlackBedSizes);
export const isAtlantaBed = (id?: string) => id === saloniAtlantaBedId || id === saloniAtlantaBlackBedId;

export function readAtlantaHeadboard(input: unknown): AtlantaHeadboard {
  const draft = input && typeof input === 'object'
    ? input as Partial<Omit<AtlantaHeadboard, 'row'>> & {row?: unknown; left?: unknown; right?: unknown} : {};
  const legacy = [draft.left, 'center', draft.right];
  const row: AtlantaPanel[] = [];
  let sideCount = 0;
  let hasCenter = false;
  for (const id of Array.isArray(draft.row) ? draft.row : legacy) {
    if (id === 'center' && !hasCenter) {
      row.push('center');
      hasCenter = true;
    } else if (typeof id === 'string' && Object.hasOwn(sidePanels, id) && sideCount < sidePanelLimit) {
      row.push(id as SidePanel);
      sideCount++;
    }
  }
  if (!hasCenter) row.unshift('center');
  return {row, riser:draft.riser === true,
    wood:finishes.find(finish => finish.id === draft.wood)?.id ?? finishes[0].id};
}

export function atlantaBedLayout(geometry: SaloniGeometry, draft: AtlantaHeadboard) {
  const blackSize = atlantaBlackBedSizes.find(item => item.base[0] === geometry.article);
  const size = blackSize ?? atlantaBedSizes.find(item => String(item.width) === geometry.id) ?? atlantaBedSizes[3];
  const [frameWidth, height, depth] = geometry.dimensions;
  const bedWidth = size.width * 10;
  const length = size.length * 10;
  const wood = (!blackSize && finishes.find(finish => finish.id === draft.wood)) || finishes[0];
  const boardDepthOffset = -(depth + panelDepth) / 2000;
  const widths = draft.row.map(id => id === 'center' ? frameWidth : sidePanels[id].width * 10);
  const totalWidth = widths.reduce((sum, width) => sum + width, 0);
  const boardHeightTotal = boardHeight + (draft.riser ? riserHeight : 0);
  const bed: SaloniPart = {id: geometry.id, geometry, offset: [0,0], rotationY: 0};
  const reference: SaloniPart[] = [{
    id: `atlanta-mattress-${geometry.id}`, offset:[0,0], elevation: .17, rotationY: 0,
    scale:[bedWidth / 1600, 1, length / 2000],
    geometry:{id:'mattress', file:'/saloni-configurator/models/alfa-bedstead/mattress.glb?v=2', dimensions:[bedWidth,230,length], module:false, supports:false},
  }];
  function panel(id: string, file: string, width: number, x: number, label: string, article?: string, raised = false): SaloniPart {
    return {
      id: `${geometry.id}-${id}`, offset: [x, boardDepthOffset], elevation: raised ? boardHeight/1000 : 0,
      rotationY:0, fixedWoodFinish:wood,
      geometry:{id, file:`${assets}/${file}.glb?v=2`, dimensions:[width, raised ? riserHeight : boardHeight, panelDepth],
        module:true, supports:false, article, label},
    };
  }
  let edge = -totalWidth / 2;
  const attachments = new Map<string, SaloniPart>();
  const additions: SaloniPart[] = [];
  const headboardRow = draft.row.map((selection, index) => {
    const widthMm = widths[index];
    const x = (edge + widthMm / 2) / 1000;
    edge += widthMm;
    if (selection === 'center') {
      if (draft.riser) additions.unshift(panel('head-riser', `raise-${size.width}`, frameWidth, x, 'Надставка изголовья',
        'riser' in size ? size.riser[0] : undefined, true));
      return panel('head', `head-${size.width}`, frameWidth, x, 'Основное изголовье');
    }
    const {width, label} = sidePanels[selection];
    const offer = (blackSize ? atlantaBlackSideOffers : atlantaSideOffers)[width];
    const wing = panel(`panel-${index}-${selection}`, selection, widthMm, x, label,
      selection.startsWith('side') ? offer.panel[0] : undefined);
    additions.push(wing);
    if (draft.riser) {
      const riser = panel(`panel-${index}-riser-${width}`, `raise-${width}`, widthMm, x, 'Надставка боковой панели', offer.riser[0], true);
      additions.push(riser);
      attachments.set(wing.id, riser);
    }
    return wing;
  });
  const center = headboardRow[draft.row.indexOf('center')];
  const parts: SaloniPart[] = [
    {...bed, offset: [center.offset[0], 0]}, center, ...additions,
    ...reference.map(part => ({...part, offset: [center.offset[0], 0] as const})),
  ].map(part => ({...part, offset:[part.offset[0], part.offset[1] + panelDepth/2000]}));
  const dimensions: [number, number, number] = [totalWidth, Math.max(height,boardHeightTotal), depth + panelDepth];
  return {parts, beds:[bed], panels:additions, dimensions, bedWidth, length, twin:false, center, headboardRow, attachments, finishes: blackSize ? finishes.slice(0, 1) : finishes};
}

export function SaloniAtlantaBedPanel({name, variant, variants, layout, draft, bedActions, selectedPanel, onSelectPanel, onMovePanel, onVariant, onHeadboard}: {
  name: string;
  variant: SaloniGeometry;
  variants: SaloniGeometry[];
  layout: ReturnType<typeof atlantaBedLayout>;
  draft: AtlantaHeadboard;
  bedActions: ReactNode;
  selectedPanel?: number;
  onSelectPanel: (index?: number) => void;
  onMovePanel: (from: number, to: number) => void;
  onVariant: (id: string) => void;
  onHeadboard: (value: AtlantaHeadboard) => void;
}) {
  const {t} = useFurnitureLanguage();
  return <section className="rd-saloni-bed-panel">
    <p className="rd-cabinet-model-code">{name}</p>
    <h3>{t('Комплектация')}</h3>
    <div className="rd-cabinet-finish-field rd-calia-field">
      <span>{t('Спальное место')}</span>
      <CabinetSelect label="Спальное место" value={variant.id} options={variants.map(item => ({
        value:item.id, label:`${item.id} × ${(item.dimensions[2] - frameDepthAllowance) / 10} ${t('см')}`,
      }))} onChange={onVariant}/>
    </div>
    <SaloniHeadboardPicker<SidePanel> width={layout.dimensions[0] / 10} limit={sidePanelLimit}
      limitNote="Добавлено 6 боковых панелей"
      panels={layout.headboardRow.map((part, index) => ({
        width: part.geometry.dimensions[0] / 10,
        label: part.geometry.label ?? 'Изголовье',
        image: `${assets}/diagrams/${part === layout.center ? 'head' : draft.row[index]}.webp`,
        fixed: part === layout.center,
      }))}
      groups={[
        {label: 'Боковые панели', choices: [
          {id: 'side-65', ...sidePanels['side-65']},
          {id: 'side-90', ...sidePanels['side-90']},
        ]},
        {label: 'Панели с бра и розеткой', choices: [
          {id: 'light-65', ...sidePanels['light-65']},
          {id: 'light-90', ...sidePanels['light-90']},
        ], note: t('Цена по запросу')},
      ]}
      selected={selectedPanel} onSelect={onSelectPanel} onMove={onMovePanel}
      onAdd={id => onHeadboard({...draft, row: [...draft.row, id]})}/>
    <label className="rd-saloni-bed-mattress">
      <input type="checkbox" checked={draft.riser} onChange={event => onHeadboard({...draft, riser:event.currentTarget.checked})}/>
      {t('Надставки 34 см')}
    </label>
    <div className="rd-cabinet-finish-field rd-calia-field">
      <span>{t('Отделка изголовья')}</span>
      <CabinetSelect label="Отделка изголовья" value={draft.wood}
        options={layout.finishes.map(({id,label}) => ({value:id,label}))}
        onChange={wood => onHeadboard({...draft, wood})}/>
    </div>
    {bedActions}
  </section>;
}
