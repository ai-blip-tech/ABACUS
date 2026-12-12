import {alfaBedPanels, alfaBedSizes, alfaPanelArticle, alfaPanelLimit, alfaSlim80Offer, saloniAlfaBedId, type AlfaPanelId} from '../lib/saloni-alfa-bed';
import type {SaloniGeometry, SaloniPart} from './saloni-configurator-scene';

const assets = '/saloni-configurator/models/alfa-bedstead';
const baseHeights = {slim: 280, wide: 360};
const stockDepth = 80;
export const alfaWoodFinishes = [
  {id: 'aral', label: 'Aral', color: '#624c3a', image: `${assets}/aral.webp`},
  {id: 'black', label: 'Black Laminated', color: '#2b2926'},
  {id: 'white', label: 'White Laminated', color: '#eeeae3'},
];

export const alfaBedVariants: SaloniGeometry[] = [{
  id: 'slim-80', label: 'Slim · 80 × 200 см', file: `${assets}/slim-80.glb?v=1`,
  dimensions: [800, 280, 2000], module: false, supports: false, article: alfaSlim80Offer[0],
}, ...(['slim', 'wide'] as const).flatMap(base =>
  alfaBedSizes.map<SaloniGeometry>(size => ({
    id: `${base}-${size.width}`,
    label: `${base === 'slim' ? 'Slim' : 'Wide'} · ${size.width} × ${size.length} см`,
    file: `${assets}/${base}-${size.width}.glb?v=1`,
    dimensions: [size.width * 10, baseHeights[base], size.length * 10],
    module: false,
    supports: false,
    article: size[base][0],
    leatherArticle: base === 'slim' ? size.leather[0] : undefined,
  })),
)];

export type AlfaHeadboard = {
  panels?: AlfaPanelId[];
  offset?: number;
  wood?: string;
  twin?: boolean;
  twinGap?: number;
};

const legacyCenters: Record<string, AlfaPanelId[]> = {
  '140': ['fabric-140'],
  '160': ['fabric-80', 'fabric-80'],
  '180': ['fabric-90', 'fabric-90'],
  '240': ['fabric-80', 'fabric-80', 'fabric-80'],
  '280': ['fabric-140', 'fabric-140'],
  'quilted-140': ['quilted-140'],
  'quilted-180': ['quilted-90', 'quilted-90'],
  'quilted-280': ['quilted-140', 'quilted-140'],
};
const twinPanels: AlfaPanelId[] = ['fabric-140', 'fabric-25', 'fabric-140'];
const widthOf = (panels: AlfaPanelId[]) => panels.reduce((width, panel) => width + alfaBedPanels[panel].width, 0);

function defaultPanels(width: number): AlfaPanelId[] {
  if (width <= 80) return ['fabric-80'];
  if (width <= 90) return ['fabric-90'];
  if (width <= 140) return legacyCenters['140'];
  if (width <= 160) return legacyCenters['160'];
  return width <= 180 ? legacyCenters['180'] : legacyCenters['240'];
}

export function readAlfaHeadboard(input: unknown, bedWidth = 1600): AlfaHeadboard {
  if (!input || typeof input !== 'object') return {};
  const draft = input as Partial<AlfaHeadboard> & {left?: unknown; right?: unknown; center?: unknown};
  const readPanels = (value: unknown) => Array.isArray(value)
    ? value.filter((id): id is AlfaPanelId => typeof id === 'string' && Object.hasOwn(alfaBedPanels, id)).slice(0, alfaPanelLimit)
    : [];
  const twin = bedWidth === 1200 && draft.twin === true;
  const settings = {wood: alfaWoodFinishes.find(finish => finish.id === draft.wood)?.id,
    twin: draft.twin === true, twinGap: draft.twinGap === 100 ? 100 : 45};
  if (Array.isArray(draft.panels)) {
    return {...settings, panels: readPanels(draft.panels), offset: typeof draft.offset === 'number' && Number.isFinite(draft.offset) ? draft.offset : 0};
  }

  const left = readPanels(draft.left).slice(0, 12);
  const right = readPanels(draft.right).slice(0, 12 - left.length);
  const centerKey = typeof draft.center === 'string' ? draft.center : '';
  if (!centerKey && !left.length && !right.length && !twin) return settings;

  // Restore the exact row and bed alignment of saved configurations from the previous editor.
  const legacyCenter = Object.hasOwn(legacyCenters, centerKey) ? legacyCenters[centerKey] : undefined;
  const center = twin ? centerKey === '360' ? ['fabric-140', 'fabric-80', 'fabric-140'] as AlfaPanelId[] : twinPanels
    : legacyCenter && widthOf(legacyCenter) * 10 >= bedWidth ? legacyCenter : defaultPanels(Math.max(bedWidth / 10, 100));
  return {...settings, panels: [...left, ...center, ...right], offset: (widthOf(right) - widthOf(left)) / 2,
    twinGap: centerKey === '360' ? 100 : 45};
}

type AlfaPreset = {number: number; width: number; panels: AlfaPanelId[]; offset?: number; twin?: boolean; twinGap?: number};
export const alfaPresets: AlfaPreset[] = [
  {number: 2, width: 140, panels: ['fabric-140']},
  {number: 8, width: 120, panels: ['light-25', ...twinPanels, 'light-25'], twin: true},
  {number: 9, width: 120, panels: ['light-25', 'fabric-140', 'fabric-80', 'fabric-140', 'light-25'], twin: true, twinGap: 100},
  {number: 10, width: 160, panels: ['fabric-80', 'fabric-80']},
  {number: 11, width: 160, panels: ['light-25', 'fabric-80', 'fabric-80', 'light-25']},
  {number: 12, width: 160, panels: ['fabric-80', 'fabric-80', 'fabric-80'], offset: 40},
  {number: 24, width: 200, panels: ['fabric-80', 'fabric-80', 'fabric-80']},
  {number: 25, width: 200, panels: ['fabric-140', 'fabric-140']},
  {number: 29, width: 200, panels: ['fabric-80', 'fabric-80', 'light-25', 'fabric-80', 'fabric-80', 'fabric-80', 'light-25', 'fabric-80', 'fabric-80']},
];

export function alfaBedLayout(geometry: SaloniGeometry, draft: AlfaHeadboard, leather: boolean) {
  const [bedWidth, height, length] = geometry.dimensions;
  const twin = bedWidth === 1200 && draft.twin === true;
  const panelIds = draft.panels ?? (twin ? twinPanels : defaultPanels(bedWidth / 10));
  const headboardWidth = widthOf(panelIds);
  const headboardLeft = (draft.offset ?? 0) - headboardWidth / 2;
  const bedOffset = twin ? (120 + (draft.twinGap ?? 45)) / 200 : 0;
  const centerOffsets = twin ? [-bedOffset, bedOffset] : [0];
  const beds: SaloniPart[] = centerOffsets.map((x, index) => ({
    id: `${geometry.id}-bed-${index}`, geometry, offset: [x, 0], rotationY: 0,
  }));
  const mattresses: SaloniPart[] = beds.map(({id, offset}) => ({
    id: `${id}-mattress`, offset, elevation: height / 1000 - .005, rotationY: 0,
    scale: [bedWidth / 1600, 1, length / 2000],
    geometry: {
      id: 'mattress', file: `${assets}/mattress.glb?v=2`, dimensions: [bedWidth, 230, length],
      module: false, supports: false,
    },
  }));
  let edge = headboardLeft;
  const panels = panelIds.map((id, index) => {
    const info = alfaBedPanels[id];
    const x = edge + info.width / 2;
    edge += info.width;
    const part: SaloniPart = {
      id: `${geometry.id}-headboard-${index}-${id}`,
      geometry: {
        id,
        file: `${assets}/${id}.glb?v=2`,
        dimensions: [info.width * 10, 1150, stockDepth],
        module: true,
        supports: false,
        label: info.label,
        article: alfaPanelArticle(id, leather),
      },
      offset: [x / 100, -(length + stockDepth) / 2000],
      rotationY: 0,
      fixedWoodFinish: id.startsWith('wood-') || id === 'light-25'
        ? alfaWoodFinishes.find(finish => finish.id === draft.wood) ?? alfaWoodFinishes[0] : undefined,
    };
    return part;
  });
  const bedEdge = bedWidth / 20 + bedOffset * 100;
  const leftEdge = headboardWidth ? Math.min(-bedEdge, headboardLeft) : -bedEdge;
  const rightEdge = headboardWidth ? Math.max(bedEdge, edge) : bedEdge;
  const centerOffset = (leftEdge + rightEdge) / 200;
  const parts: SaloniPart[] = [...beds, ...panels, ...mattresses].map(part => ({
    ...part,
    offset: [part.offset[0] - centerOffset, part.offset[1] + (headboardWidth ? stockDepth / 2000 : 0)],
  }));
  const dimensions: [number, number, number] = [Math.round((rightEdge - leftEdge) * 10), headboardWidth ? Math.max(height, 1150) : height, length + (headboardWidth ? stockDepth : 0)];
  const leatherAvailable = Boolean(geometry.leatherArticle) &&
    panelIds.every(id => id.startsWith('wood-') || id === 'light-25' || alfaPanelArticle(id, true));
  return {parts, beds, panels, dimensions, panelIds, headboardWidth, bedWidth, length, twin, leatherAvailable};
}

export const isAlfaBed = (id?: string) => id === saloniAlfaBedId;
