import type {ModularSofaDefinition, ModularSofaModule} from '../lib/calia-modular-sofas';
import {modularSofaDragPosition, modularSofaLayout, modularSofaModuleCenter, sameModularSofaPosition, type ModularSofaPlacement} from './calia-modular-sofa-layout';
import type {SaloniGeometry} from './saloni-configurator-scene';
import {saloniLeatherModuleArticles, saloniTableFinishOptions, saloniWoodModuleFinishes, type SaloniTableFinish} from '../lib/saloni-module-finishes';
import catalog from './saloni-module-catalog.json';

export type SaloniModule = {
 code: string;
 label: string;
 image: string;
 displayWidth?: number;
 factoryFootprint?: [width: number, depth?: number];
 family?: string;
 kind?: ModularSofaModule['kind'];
 terminal?: ModularSofaModule['terminal'];
 alignFront?: ModularSofaModule['alignFront'];
 alignBack?: ModularSofaModule['alignBack'];
 freestanding?: boolean;
 seatHeight?: number;
 tableTopHeight?: number;
 docking?: ModularSofaModule['docking'];
 cornerTableNotch?: ModularSofaModule['cornerTableNotch'];
 assetYaw?: number;
 tableFinish?: SaloniTableFinish;
 alternativeFinish?: boolean;
 hiddenFromPicker?: boolean;
 geometry?: SaloniGeometry;
};

const factoryModules = catalog as unknown as Record<string, SaloniModule[]>;
function tableVariants(model: string) {
 return factoryModules[model].flatMap(module => {
  const options = saloniTableFinishOptions(model, module.code);
  if (!options.length) return [module];
  if (options[0].id !== module.code) return [];
  const label = model === 'bon-bon' ? 'Модуль со столиком' : module.label;
  return options.map((tableFinish, index) => ({...module, label, code: tableFinish.id, tableFinish, alternativeFinish: index > 0}));
 });
}
export const saloniModules = {
 ...factoryModules,
 aria: tableVariants('aria'),
 'air-cavalli-modular-sofa': tableVariants('air-cavalli-modular-sofa'),
 'cavalli-modular-sofa': tableVariants('cavalli-modular-sofa'),
 'bon-bon': tableVariants('bon-bon'),
 cubic: tableVariants('cubic'),
 'fox-modular-sofa': tableVariants('fox-modular-sofa'),
 'icona-modular-sofa': tableVariants('icona-modular-sofa'),
 'heritage-modular-sofa': tableVariants('heritage-modular-sofa'),
 'le-mans-comfort-sofa': tableVariants('le-mans-comfort-sofa'),
 'morocco-modular-sofa': tableVariants('morocco-modular-sofa'),
 'kyoto-modular-sofa': tableVariants('kyoto-modular-sofa'),
 'loft-bold-modular-sofa': tableVariants('loft-bold-modular-sofa'),
 'loft-floral-reverie-modular-sofa': tableVariants('loft-floral-reverie-modular-sofa'),
 'lugano-modular-sofa': tableVariants('lugano-modular-sofa'),
 'panamera-comfort-modular-sofa': tableVariants('panamera-comfort-modular-sofa'),
 'plus-poufy-modular-sofa': tableVariants('plus-poufy-modular-sofa'),
} as Record<string, SaloniModule[]>;

export function saloniModuleDefinition(id: string, name: string, modules: SaloniModule[], searchOppositeEnd = false): ModularSofaDefinition {
 return {id, label: name, articlePrefix: '', categories: [], baseMaterials: [], recentModuleFirst: id === 'cubic', searchOppositeEnd, modules: modules.flatMap(module => {
  if (!module.geometry) return [];
  const [width, height, depth] = module.geometry.dimensions;
  return [{
   code: module.code, label: module.label, width, depth, height, assetYaw: module.assetYaw ?? 0,
   sideArm: module.geometry.id === 'gio-bubba-sofa-13-4-arm-soft' ? 'soft' as const
    : module.geometry.id === 'gio-bubba-sofa-13-4-arm-steel' ? 'steel' as const : undefined,
   kind: module.kind, terminal: module.terminal, alignFront: module.alignFront, alignBack: module.alignBack,
   freestanding: module.freestanding, docking: module.docking, cornerTableNotch: module.cornerTableNotch,
   seatHeight: module.seatHeight, tableTopHeight: module.tableTopHeight,
   sideTable: !!module.tableFinish && (id === 'bon-bon' || module.tableTopHeight !== undefined),
  }];
 })};
}

export function saloniModuleLayout(definition: ModularSofaDefinition, catalog: SaloniModule[], composition: ModularSofaPlacement[]) {
 const layout = modularSofaLayout(definition, composition);
 const parts = layout.modules.flatMap(({id, code}, index) => {
  const module = catalog.find(item => item.code === code);
  const part = layout.parts[index];
  const fixedWoodFinish = saloniWoodModuleFinishes.get(code);
  return module?.geometry ? [{id, geometry: module.geometry, tableFinish: module.tableFinish,
   fixedWoodFinish, leatherOnly: saloniLeatherModuleArticles.has(code), tableMount: layout.tableMounts.get(id),
   tableBrackets: definition.id === 'bon-bon',
   offset: part.offset, rotationY: part.rotationY ?? 0}] : [];
 });
 return {layout, parts};
}

export function refitSavedKyotoTables(definition: ModularSofaDefinition, placements: ModularSofaPlacement[], catalog: SaloniModule[]) {
 const tables = new Map(catalog.filter(item => item.tableFinish).map(item => [item.code, item]));
 if (!placements.some(item => item.position && tables.has(item.code))) return placements;
 const previous = {...definition, modules: definition.modules.map(module => tables.has(module.code)
  ? {...module, alignFront: false, cornerTableNotch: undefined} : module)};
 const originalLayout = modularSofaLayout(previous, placements);
 let updated = placements;
 for (const [index, item] of placements.entries()) {
  const table = tables.get(item.code);
  if (!table || !item.position) continue;
  let replacement: ModularSofaPlacement | undefined;
  if (table.cornerTableNotch && item.parked) {
   // Older versions automatically parked this table beside the existing row.
   const staged = modularSofaLayout(previous, [...placements.slice(0, index),
    {...item, position: undefined}]).modules.find(module => module.id === item.id);
   if (staged?.parked && sameModularSofaPosition(item.position, {...staged.origin, turn: staged.turn})) {
    replacement = {...item, position: undefined, parked: undefined};
   }
  } else if (table.alignFront && !item.parked) {
   const placed = originalLayout.modules.find(module => module.id === item.id);
   if (!placed) continue;
   const center = modularSofaModuleCenter(placed);
   const formerJoint = modularSofaDragPosition(originalLayout, item.id, center);
   if (formerJoint?.snapped && sameModularSofaPosition(item.position, formerJoint.position)) {
    const nearest = modularSofaDragPosition(modularSofaLayout(definition, updated), item.id, center);
    if (nearest?.snapped) replacement = {...item, position: nearest.position};
   }
  }
  if (replacement) {
   const next = replacement;
   updated = updated.map(module => module.id === item.id ? next : module);
  }
 }
 return updated;
}

export function refitSavedLuganoModules(definition: ModularSofaDefinition, placements: ModularSofaPlacement[]) {
 if (!placements.some(item => item.parked && item.position)) return placements;
 const previous = {...definition, modules: definition.modules.map(module => {
  if (!module.docking) return module;
  const terminal: ModularSofaModule['terminal'] = module.code === '100000004799' ? 'left' : module.code === '100000004796' ? 'right' : undefined;
  if (terminal) {
   return {...module, kind: undefined, terminal, docking: {...module.docking, [terminal]: undefined, preferLeftPlacement: undefined}};
  }
  return module.docking.preferLeftPlacement
   ? {...module, docking: {...module.docking, preferLeftPlacement: undefined}}
   : module;
 })};
 let updated = placements;
 for (const [index, item] of placements.entries()) {
  if (!item.parked || !item.position) continue;
  const pending = {...item, position: undefined, parked: undefined};
  // The old layout parked modules automatically when both Living sections had blocked ends.
  const prior = modularSofaLayout(previous, [...placements.slice(0, index), pending]).modules.at(-1);
  if (!prior?.parked || !sameModularSofaPosition(item.position, {...prior.origin, turn: prior.turn})) continue;
  const proposed = updated.map(module => module.id === item.id ? pending : module);
  const fitted = modularSofaLayout(definition, proposed);
  const placed = fitted.modules.find(module => module.id === item.id);
  if (fitted.overlap || !placed || placed.parked) continue;
  updated = proposed.map(module => module.id === item.id
   ? {...module, position: {...placed.origin, turn: placed.turn}}
   : module);
 }
 return updated;
}

export function refitSavedFactoryCornerJoints(definition: ModularSofaDefinition, placements: ModularSofaPlacement[],
 previousValenciaLivingJoints = false) {
 const previous = {...definition, modules: definition.modules.map(module => {
  if (previousValenciaLivingJoints) {
   const {docking} = module;
   const left = docking?.left;
   const right = docking?.right;
   if (!docking || !left || !right || module.width !== 1750) return module;
   if (left.turn === -1) {
    return {...module, docking: {...docking, left: {...left, x: -451}, right: {...right, z: -422}}};
   }
   if (right.turn === 1) {
    return {...module, docking: {...docking, left: {...left, z: -422}, right: {...right, x: 451}}};
   }
   return module;
  }
  return {
   ...module,
   // Valencia's original Living asset was narrower with the shorter backrest.
   ...(definition.id === 'valencia-modular-sofa' && module.code === '100000005140'
    ? {width: 1663, depth: 1729} : {}),
   docking: undefined, alignFront: false, alignBack: false, freestanding: false,
  };
 })};
 return refitAutomaticPlacements(definition, previous, placements);
}

export function refitSavedLeMansOrMorocco(definition: ModularSofaDefinition, placements: ModularSofaPlacement[]) {
 const previous = {...definition, modules: definition.modules.map(module => {
  if (!module.docking) return module;
  if (definition.id === 'le-mans-comfort-sofa') {
   if (module.code === '100000005060') return {...module, terminal: 'right' as const, docking: {...module.docking, right: undefined}};
   if (module.code === '100000005062') return {...module, terminal: 'left' as const, docking: {...module.docking, left: undefined}};
  }
  if (definition.id === 'morocco-modular-sofa' && module.code === '100000004838') {
   return {...module, docking: {...module.docking, seamAllowance: -12}};
  }
  return module;
 })};
 return refitAutomaticPlacements(definition, previous, placements);
}

function refitAutomaticPlacements(definition: ModularSofaDefinition, previous: ModularSofaDefinition, placements: ModularSofaPlacement[]) {
 const restored: ModularSofaPlacement[] = [];
 for (const [index, item] of placements.entries()) {
  const pending = {...item, position: undefined, parked: undefined};
  // Recreate placements made by the old Add button. Preserve manually positioned modules.
  const former = item.position && modularSofaLayout(previous, [
   ...placements.slice(0, index), pending,
  ]).modules.at(-1);
  if (!item.position || !former || !sameModularSofaPosition(item.position, {...former.origin, turn: former.turn})) {
   restored.push(item);
   continue;
  }
  const fitted = modularSofaLayout(definition, [...restored, pending]).modules.at(-1);
  restored.push(fitted ? {...item, position: {...fitted.origin, turn: fitted.turn}, parked: fitted.parked} : item);
 }
 return restored;
}

export function initialSaloniModules(modules: SaloniModule[], initialCodes?: readonly string[]): ModularSofaPlacement[] {
 if (initialCodes?.length && initialCodes.every(code => modules.some(item => item.code === code && item.geometry))) {
  return initialCodes.map((code, index) => ({id: `initial-${index}`, code}));
 }
 const center = modules.find(item => item.geometry && item.geometry.dimensions[1] > 550 && !item.kind && !item.terminal)
  ?? modules.find(item => item.geometry);
 return center ? [{id: 'initial', code: center.code}] : [];
}
