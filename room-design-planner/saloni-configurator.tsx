import {vankovFurnitureFactory} from '../lib/planning-plan/furniture-configurator-factories';
import {saloniModelName} from '../lib/saloni-mega-model-names';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {FurnitureConfiguratorHeader} from './furniture-configurator-header';
import {readFurnitureDraft,rememberFurnitureModel,useFurnitureDraftAutosave,writeFurnitureDraft} from './furniture-configurator-draft';
import {useFurnitureLanguage} from './furniture-language';
import {modelPreview} from './model-preview-button';
import {FurnitureModelPicker} from './calia-models';
import {FurnitureModuleCards} from './calia-modular-sofa-modules';
import {FurnitureBaseFinishPicker} from './calia-base-finish-picker';
import {FurnitureUpholsteryPicker} from './calia-upholstery-picker';
import {CabinetSelect} from './cabinet-select';
import {CabinetFavorites} from './cabinet-favorites';
import {CabinetOrder} from './cabinet-order';
import {CabinetPriceFooter, type FurnitureQuote} from './cabinet-price-footer';
import {cabinetRubles, formatCabinetEuro, type CabinetEuroRate} from './cabinet-currency';
import {FurnitureMotionButton, FurnitureViewTools} from './cabinet-specification-controls';
import {useFurnitureSpecification} from './use-furniture-specification';
import {catalogSpecificationScope, saloniSpecificationScope, type CabinetSpecification} from './cabinet-specification';
import type {CaptureCabinet} from './cabinet-photo';
import type {ModularSofaSelectedSurface} from './calia-modular-sofa-drag';
import {rublesWithCurrencyMarkup} from '../lib/catalog-currency.ts';
import type {CabinetOrderProduct} from '../lib/cabinet-order';
import {SaloniScene, type SaloniGeometry, type SaloniPart, type SaloniSample} from './saloni-configurator-scene';
import {modularSofaMaximumModules} from '../lib/calia-modular-sofas';
import {modularSofaLayout, readModularSofaComposition, refitModularSofaJoints, type ModularSofaArmrestFinish, type ModularSofaDragPosition, type ModularSofaPlacement} from './calia-modular-sofa-layout';
import {initialSaloniModules, refitSavedFactoryCornerJoints, refitSavedKyotoTables, refitSavedLeMansOrMorocco, refitSavedLuganoModules, saloniModuleDefinition, saloniModuleLayout, saloniModules, type SaloniModule} from './saloni-modules';
import {saloniLeatherModuleArticles, saloniTableFinishOptions, saloniWoodModuleFinishes} from '../lib/saloni-module-finishes';
import {defaultDaVinciArmrestLeather, saloniDaVinciArmrest, saloniDaVinciCeramic, saloniDaVinciCeramics} from '../lib/saloni-da-vinci-armrests';
import products from './saloni-configurator-models.json';
import bedProducts from './saloni-bed-models.json';
import {saloniRegularBedLayout, SaloniRegularBedPanel} from './saloni-regular-bed';
import {saloniBedPartsWithLinen} from './saloni-bed-linen';
import {saloniNightstandModels, saloniNightstands, saloniNightstandSelection, SaloniNightstandPanel} from './saloni-nightstands';
import {bedNightstandName, bedNightstandPartId, bedNightstandSideLabels, bedNightstandSides, BedNightstandPicker,
 layoutBedNightstands, readBedNightstands, romaNightstandModel, type BedNightstands, type BedNightstandSide} from './saloni-bed-nightstands';
import {auraBedDrawerParts, SaloniAuraBedOptions, saloniAuraBedId, type AuraDrawers} from './saloni-aura-bed';
import {romaBedNightstandParts, saloniRomaBedId} from './saloni-roma-bed';
import {alfaBedLayout, alfaBedVariants, isAlfaBed, readAlfaHeadboard, type AlfaHeadboard} from './saloni-alfa-bed';
import {SaloniAlfaBedPanel, type AlfaConfigurationChange} from './saloni-alfa-bed-panel';
import {atlantaBedLayout, atlantaBedVariants, atlantaBlackBedVariants, isAtlantaBed, readAtlantaHeadboard, SaloniAtlantaBedPanel, type AtlantaHeadboard} from './saloni-atlanta-bed';
import {resolveSaloniDiningTop, saloniDiningModels, saloniDiningTables, SaloniDiningPanel, useSaloniDiningCeramics} from './saloni-dining-tables';
import poufCatalog from './saloni-poufs.json';
import './cabinet-configurator.css';
import './table-configurator.css';
import './calia-configurator.css';

type Upholstery = {name: string; type: string; priceGroups: string[]; samples: SaloniSample[]};
type Support = {shell?: string; id: string; name: string; kind: string; color?: string; sample?: SaloniSample | null};
const productTypeLabels = {
 sofa: {plural: 'Диваны', name: 'Диван', tool: 'диван'},
 armchair: {plural: 'Кресла', name: 'Кресло', tool: 'кресло'},
 chair: {plural: 'Стулья', name: 'Стул', tool: 'стул'},
 bed: {plural: 'Кровати', name: 'Кровать', tool: 'кровать'},
 dining_table: {plural: 'Обеденные столы', name: 'Стол', tool: 'стол'},
 coffee_table: {plural: 'Журнальные и приставные столики', name: 'Столик', tool: 'стол'},
 pouf: {plural: 'Пуфы и банкетки', name: 'Пуф', tool: 'пуф'},
 console: {plural: 'Консоли', name: 'Консоль', tool: 'консоль'},
 shelving: {plural: 'Стеллажи', name: 'Стеллаж', tool: 'стеллаж'},
 nightstand: {plural: 'Прикроватные тумбы', name: 'Тумба', tool: 'комод'},
} as const;
type SaloniProductType = keyof typeof productTypeLabels;
type Model = {
 connectors?: string[]; supportLabel?: string; initialModuleCodes?: string[];
 id: string; name: string; type: SaloniProductType; variants: SaloniGeometry[]; collection?: string;
 upholstery: Upholstery[]; flatUpholsteryPrice?: boolean; legs: Support[]; defaultSupport?: string; castingFinishes?: Support[]; baseFinishSurface?: 'frame'; seatHeight?: number;
};
type Draft = {
 petals?: string[];
 flipped?: boolean;
 model: string; geometry: string; collection: string; fabric: string; support: string;
 modules: ModularSofaPlacement[]; headboard?: AlfaHeadboard; alfaLeatherCleared?: boolean; atlantaHeadboard?: AtlantaHeadboard; auraDrawers?: AuraDrawers; bedNightstands?: BedNightstands; bedMade?: boolean; castingFinish?: string; insert?: {collection: string; fabric: string}; piping?: string;
 curvedLayout?: boolean;
 fittedJoints?: boolean;
 frontAlignedJoints?: boolean;
 angledJoints?: boolean;
 factoryCornerJoints?: boolean;
 valenciaLivingJoints?: boolean;
 tableJointClearance?: boolean;
 iconaBackrestJoints?: boolean;
 kyotoTableJoints?: boolean;
 luganoOuterJoints?: boolean;
 leMansMoroccoJoints?: boolean;
};
type Panel = 'model' | 'geometry' | 'fabric' | 'tableFinish' | 'armrest' | 'bedNightstandList' | 'bedNightstandOptions';
const armrestTabs = [['ceramic', 'Керамика'], ['leather', 'Кожа']] as const;
type Quote = {priceInCents: number | null; priceRubles?: number | null; modulePricesRubles?: Record<string, number>; rate?: CabinetEuroRate; estimated?: boolean; modulePricesInCents?: Record<string, number>};
type FactoryCatalog = {
 models: (Omit<Model, 'upholstery'> & {catalogId?: string; fabricIds: string[]})[];
 fabrics: Record<string, Upholstery>;
 modules: Record<string, SaloniModule[]>;
};
// Indexed upholstery slots in the preview GLBs share Anemone's per-surface picker and draft format.
const upholsteryZones: Record<string, readonly string[]> = {
 'gio-aries-sofa': ['Основание', 'Завитки'],
 'gio-gabbiano-sofa': ['Ложе', 'Подголовник'],
 'gio-carlton-sofa': ['Внутри', 'Снаружи'],
 'gio-foyer-armchair': ['Внутри', 'Снаружи'],
 'gio-foyer-sofa': ['Внутри', 'Снаружи'],
 'gio-giramondo-armchair': ['Диск', 'Шар'],
};
const giovannettiElement = document.getElementById('giovannetti-catalog');
const giovannetti = Boolean(giovannettiElement);
const factoryCatalogElement = giovannettiElement ?? document.getElementById('vankov-catalog');
const factoryCatalog: FactoryCatalog | undefined = factoryCatalogElement
 ? JSON.parse(factoryCatalogElement.textContent ?? 'null') : undefined;
const externalCatalog = Boolean(factoryCatalog);
const vankov = externalCatalog && !giovannetti;
const categories = giovannetti ? ['5','6','P1','MB','Eccellenza'] : vankov ? Array.from({length: 10}, (_, index) => String(index + 1)).concat('10+2%') : ['Standard', 'Elite', 'Luxury', 'King', 'Royal', 'Highlux', 'Highking', 'Категория уточняется'];
const modelGroups = ['Модульные диваны', 'Диваны', 'Кресла', 'Стулья', 'Барные стулья', 'Кровати', 'Прикроватные тумбы', 'Обеденные столы', 'Журнальные и приставные столики', 'Пуфы', 'Банкетки', 'Консоли', 'Стеллажи'];
const tabs: [Panel, string][] = [['model', 'Модели'], ['geometry', 'Комплектация'], ['fabric', 'Обивка']];
const upholsteryTabs = [
 {label: 'Ткань 1', kind: 'fabric', insert: false},
 {label: 'Кожа 1', kind: 'leather', insert: false},
 {label: 'Ткань 2', kind: 'fabric', insert: true},
 {label: 'Кожа 2', kind: 'leather', insert: true},
] as const;
const upholsterySurfaceTabs = [['sofa', 'Обивка дивана'], ['piping', 'Кант'], ['bolster', 'Обивка валика'], ['armrests', 'Подлокотники']] as const;
const mega = document.documentElement.dataset.saloniBrand === 'mega';
const factory = giovannetti ? 'giovannetti' : vankov ? 'vankov' : 'saloni';
const factoryName = giovannetti ? 'Giovannetti' : vankov ? vankovFurnitureFactory.label : mega ? 'MEGA' : 'Saloni';
const scope = mega || externalCatalog ? catalogSpecificationScope : saloniSpecificationScope;
const moduleLibraries = factoryCatalog?.modules ?? saloniModules;
const atlantaBlack = products.find(model => model.id === 'atlanta-bedstead');
const atlantaBlackFabric = {
 id: '34746', label: 'Megasoft M-700', image: '/saloni-configurator/swatches/factory-34746.webp', color: '#181618',
};
const blackModel = atlantaBlack && {
 ...atlantaBlack, id: 'atlanta-black-bedstead', name: 'Atlanta Black',
 upholstery: [{name: 'Megasoft M-700', type: 'Ткань', priceGroups: [], samples: [atlantaBlackFabric]}],
};
const arisPoufId = 'aris-makeup-pouf';
const arisUpholstery = (() => {
 const collections = new Map<string, Upholstery>();
 const seen = new Set<string>();
 for (const model of [...products, ...bedProducts, ...poufCatalog]) {
  for (const group of model.upholstery) {
   if (group.type !== 'Ткань' && (group.type !== 'Кожа' || group.name !== 'Miura')) continue;
   for (const sample of group.samples) {
    if (seen.has(sample.id)) continue;
    seen.add(sample.id);
    const collection = collections.get(group.name) ?? {...group, samples: []};
    collection.samples.push(sample);
    collections.set(group.name, collection);
   }
  }
 }
 return [...collections.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'));
})();
const legacyArisSwatches: Record<string, Pick<Draft, 'collection' | 'fabric'>> = {
 'aris-fabric-preview': {collection: 'Angel', fabric: '41393'},
 'aris-leather-preview': {collection: 'Miura', fabric: '34777'},
};
const models = factoryCatalog ? factoryCatalog.models.map(model => ({
 ...model, upholstery: model.fabricIds.flatMap(id => factoryCatalog.fabrics[id] ? [factoryCatalog.fabrics[id]] : []),
})) : ([...products, ...(blackModel ? [blackModel] : []), ...bedProducts, ...saloniNightstandModels, ...saloniDiningModels, ...poufCatalog] as unknown as Model[]).map(model =>
 isAlfaBed(model.id) ? {...model, variants: alfaBedVariants}
  : isAtlantaBed(model.id) ? {...model, variants: model.id === 'atlanta-black-bedstead' ? atlantaBlackBedVariants : atlantaBedVariants} : model,
).map(model => ({...model, name: saloniModelName(model.id, model.name, mega),
 ...(model.id === arisPoufId && {upholstery: arisUpholstery})}));
const armrestLeather = models.find(model => model.id === 'da-vinci-modular-sofa')?.upholstery.find(group => group.name === 'Miura');
const query = new URLSearchParams(location.search);
function isSaloniProductType(type: string | null): type is SaloniProductType {
 return type !== null && Object.hasOwn(productTypeLabels, type);
}
const typeFromQuery = query.get('type');
const requestedType = typeFromQuery === 'bedroom' ? 'bed' : isSaloniProductType(typeFromQuery) ? typeFromQuery : 'sofa';
const requestedModel = query.get('model');
const productGroup = (type: SaloniProductType) => type === 'nightstand' ? 'bed' : type;
const savedKey = `roomdesign:${factory}:configuration`;
const modelDraftKey = (model:string) => savedKey + ':' + model;
const noModules: SaloniModule[] = [];
const factoryCornerModels = new Set(['havana-modular-sofa', 'plus-poufy-modular-sofa', 'valencia-modular-sofa']);
const correctedJointsModels = new Set(['le-mans-comfort-sofa', 'morocco-modular-sofa']);
const angledSofaModels = new Set(['bon-bon-linea-modular-sofa', 'cavalli-modular-sofa', 'cubic', 'da-vinci-modular-sofa', 'gallardo-modular-sofa', 'icona-modular-sofa', 'kyoto-modular-sofa', 'loft-bold-modular-sofa', 'loft-floral-reverie-modular-sofa', 'lugano-modular-sofa']);

// Flat preview colors for catalog finishes whose factory texture is pending.
const finishPreviewColors: Record<string, string> = {
 'ak 002': '#95633f',
 'ak 006': '#f4f3ef',
 'ak 015': '#b18a4e',
 'ak 017': '#724e33',
 'ak 018': '#ae8a5d',
 'ak 019': '#292622',
 'ak 028': '#4a3027',
 'anthracite': '#3b3b3a',
 'beige': '#bdab94',
 'gold': '#b2945e',
 'bronze': '#876c53',
 'metallic gray (ral 7521)': '#8d8174',
};

function finishPreviewColor(name: string) {
 return finishPreviewColors[name.match(/^ak \d{3}/i)?.[0].toLowerCase() ?? name.toLowerCase()];
}

function clearUnavailableAlfaLeather(draft: Draft, product?: Model): Draft {
 if (!product || !isAlfaBed(product.id)
  || !product.upholstery.some(group => group.name === draft.collection && group.type === 'Кожа')) return draft;
 const variant = product.variants.find(item => item.id === draft.geometry)
  ?? product.variants.find(item => item.id === 'slim-160');
 if (!variant || alfaBedLayout(variant, readAlfaHeadboard(draft.headboard, variant.dimensions[0]), false).leatherAvailable) return draft;
 return {...draft, collection: '', fabric: '', alfaLeatherCleared: true};
}

function initialDraft(model = requestedModel, type = requestedType): Draft {
 type StoredDraft = Partial<Draft> & {romaNightstands?: Partial<Record<BedNightstandSide, boolean>>};
 const legacy = readFurnitureDraft<StoredDraft>(savedKey);
 const product = models.find(item => item.id === model && productGroup(item.type) === productGroup(type))
  ?? models.find(item => item.id === legacy?.model && item.type === type)
  ?? models.find(item => item.type === type) ?? models[0];
 const saved = readFurnitureDraft<StoredDraft>(modelDraftKey(product.id)) ?? legacy ?? {};
 const retained = product?.id === saved.model;
 const modules = product && moduleLibraries[product.id];
 const savedModules = retained && Array.isArray(saved.modules) ? saved.modules : undefined;
 // Reconnect the remaining modules when an older LEMME draft contains the former backless section.
 const movedBacklessSection = vankov && product.id === 'cloud' && savedModules?.some(item => item?.code === '6-1080');
 const restoreModules = movedBacklessSection
  ? savedModules?.filter(item => item?.code !== '6-1080')
   .map(item => item ? {...item, position: undefined, parked: undefined} : item)
  : savedModules;
 const allowedSamples = externalCatalog ? new Set(product?.upholstery.flatMap(group => group.samples.map(item => item.id))) : undefined;
 // Collection names on the Giovannetti sample cards can change, sample IDs stay stable.
 const savedCollection = giovannetti && retained && saved.fabric
  ? product.upholstery.find(group => group.samples.some(sample => sample.id === saved.fabric))?.name ?? saved.collection
  : saved.collection;
 const retainUpholstery = retained && (!externalCatalog || !saved.fabric || product?.upholstery.some(group =>
  group.name === savedCollection && group.samples.some(sample => sample.id === saved.fabric)));
 const isBonBon = product?.id === 'bon-bon';
 const restoredArisSwatch = retained && product.id === arisPoufId && saved.fabric
  ? legacyArisSwatches[saved.fabric] : undefined;
 let placements = modules ? initialSaloniModules(modules, product.initialModuleCodes) : [];
 if (modules && retained && (product.id.startsWith('gio-link-') || product.id === 'gio-i-girovaghi-sofa') && !restoreModules?.length && saved.geometry) {
  const previous = modules.find(item => item.geometry?.id === saved.geometry);
  if (previous) placements = initialSaloniModules([previous]);
 } else if (product && modules && restoreModules) {
  const definition = saloniModuleDefinition(product.id, product.name, modules, vankov);
  const restore = isBonBon && !saved.curvedLayout
   ? restoreModules.map(item => item && !item.parked ? {...item, position: undefined} : item) : restoreModules;
  placements = readModularSofaComposition(definition, restore);
  if (allowedSamples) placements = placements.map(part => part.fabricId && !allowedSamples.has(part.fabricId)
   ? {...part, fabricId: undefined} : part);
  // Older Domino drafts had no selectable modules and saved an empty composition.
  if (!placements.length && (product.id === 'domino' || movedBacklessSection)) {
   placements = initialSaloniModules(modules);
  }
  if (isBonBon && !saved.frontAlignedJoints) {
   const standalone = new Set(modules.filter(module => module.freestanding).map(module => module.code));
   const sofa = placements.filter(item => !standalone.has(item.code));
   const detached = placements.filter(item => standalone.has(item.code)).map(item => item.parked ? item : {...item, position: undefined});
   placements = [
    ...(saved.curvedLayout ? refitModularSofaJoints(definition, sofa, saved.fittedJoints ? 'fitted' : 'nominal') : sofa),
    ...detached,
   ];
  }
  if (angledSofaModels.has(product.id) && !saved.angledJoints) {
   placements = refitModularSofaJoints(definition, placements, 'rectangular');
   // A corrected corner can reach modules that the old layout had parked beside it.
   if ((product.id === 'gallardo-modular-sofa' || product.id === 'icona-modular-sofa') &&
    modularSofaLayout(definition, placements).overlap) {
    placements = placements.map(item => ({...item, position: undefined, parked: undefined}));
   }
  } else if (product.id === 'da-vinci-modular-sofa' && !saved.tableJointClearance) {
   placements = refitModularSofaJoints(definition, placements, 'front-with-upholstered-seam');
  } else if (product.id === 'icona-modular-sofa' && !saved.iconaBackrestJoints) {
   const fitted = refitModularSofaJoints(definition, placements, 'front');
   if (!modularSofaLayout(definition, fitted).overlap) placements = fitted;
  }
  if (factoryCornerModels.has(product.id) && !saved.factoryCornerJoints) {
   placements = refitSavedFactoryCornerJoints(definition, placements);
  } else if (product.id === 'valencia-modular-sofa' && !saved.valenciaLivingJoints) {
   placements = refitSavedFactoryCornerJoints(definition, placements, true);
  }
  if (product.id === 'kyoto-modular-sofa' && !saved.kyotoTableJoints) {
   placements = refitSavedKyotoTables(definition, placements, modules);
  }
  if (product.id === 'lugano-modular-sofa' && !saved.luganoOuterJoints) {
   placements = refitSavedLuganoModules(definition, placements);
  }
  if (correctedJointsModels.has(product.id) && !saved.leMansMoroccoJoints) {
   placements = refitSavedLeMansOrMorocco(definition, placements);
  }
 }
 return clearUnavailableAlfaLeather({
  model: product?.id ?? '',
  flipped: retained && saved.flipped === true,
  geometry: retained && product?.id === 'gio-anfibio-sofa' && typeof saved.geometry === 'string'
   ? saved.geometry.replace(/-open$/, '-closed')
   : retained ? saved.geometry ?? '' : '',
  headboard: isAlfaBed(product?.id)
   ? readAlfaHeadboard(retained ? saved.headboard : undefined, product?.variants.find(item => item.id === saved.geometry)?.dimensions[0])
   : undefined,
  atlantaHeadboard: isAtlantaBed(product?.id) ? readAtlantaHeadboard(retained ? saved.atlantaHeadboard : undefined) : undefined,
  bedMade: retained && saved.bedMade === true,
  auraDrawers: retained && product?.id === saloniAuraBedId ? saved.auraDrawers : undefined,
  bedNightstands: retained && product?.type === 'bed'
   ? readBedNightstands(saved.bedNightstands, product.id === saloniRomaBedId, saved.romaNightstands) : undefined,
  collection: restoredArisSwatch?.collection ?? (retainUpholstery ? savedCollection ?? '' : externalCatalog ? product?.upholstery[0]?.name ?? '' : ''),
  fabric: restoredArisSwatch?.fabric ?? (retainUpholstery ? saved.fabric ?? '' : externalCatalog ? product?.upholstery[0]?.samples[0]?.id ?? '' : ''),
  petals: retainUpholstery && (product?.id === 'gio-anemone-armchair' || product?.id === 'gio-multilove-sofa' || upholsteryZones[product?.id ?? '']) && Array.isArray(saved.petals)
   ? product?.id === 'gio-anemone-armchair' && saved.petals.length === 8
    ? [...saved.petals.slice(0, 4), '', ...saved.petals.slice(4)]
    : saved.petals.slice(0, upholsteryZones[product?.id ?? '']?.length ?? 9)
   : undefined,
  insert: retained ? saved.insert : undefined,
  piping: retained ? saved.piping : undefined,
  support: retained ? saved.support ?? '' : '',
  castingFinish: retained ? saved.castingFinish ?? (product?.castingFinishes?.some(finish => finish.id === saved.support)
   && !product?.legs.some(finish => finish.id === saved.support) ? saved.support : undefined) : undefined,
  modules: placements,
 }, product);
}

function geometryLabel(geometry: SaloniGeometry) {
 return geometry.label ?? `${geometry.dimensions[0]} × ${geometry.dimensions[2]} × ${geometry.dimensions[1]} мм`;
}

function measuredRange(values: number[]) {
 if (!values.length) return undefined;
 const min = Math.round(Math.min(...values));
 const max = Math.round(Math.max(...values));
 return min === max ? `≈ ${min}` : `≈ ${min}–${max}`;
}

export function SaloniConfigurator() {
 const {t, language} = useFurnitureLanguage();
 const dialog = useRef<HTMLDialogElement>(null);
 const sidebarPanel = useRef<HTMLDivElement>(null);
 const viewport = useRef<HTMLDivElement>(null);
 const [draft, setDraft] = useState(() => initialDraft());
 const [panel, setPanel] = useState<Panel>(() => moduleLibraries[draft.model] || (productGroup(requestedType) === 'bed' || requestedType === 'dining_table' || requestedType === 'coffee_table' || requestedType === 'pouf'
  || requestedType === 'console' || requestedType === 'shelving') ? 'geometry' : 'model');
 const copiedModule = useRef<ModularSofaPlacement | undefined>(undefined);
 const capture = useRef<CaptureCabinet>(null);
 const [error, setError] = useState('');
 const [order, setOrder] = useState<{photo: Blob; product: CabinetOrderProduct}>();
 const [opening, setOpening] = useState(false);
 const [quote, setQuote] = useState<{key: string; value: Quote | null}>();
 const [quoteRetry, setQuoteRetry] = useState(0);
 const [petalIndex, setPetalIndex] = useState<number>();
 const [editedModuleId, setEditedModuleId] = useState<string>();
 const [armrestTab, setArmrestTab] = useState<'ceramic' | 'leather'>('ceramic');
 const [upholsteryTab, setUpholsteryTab] = useState<(typeof upholsteryTabs)[number]>();
 const [upholsterySurface, setUpholsterySurface] = useState<(typeof upholsterySurfaceTabs)[number][0]>('sofa');
 const [loaded, setLoaded] = useState<string[]>([]);
 const [errors, setErrors] = useState<string[]>([]);
 const [selected, setSelected] = useState<string>();
 const [editedNightstandSide, setEditedNightstandSide] = useState<BedNightstandSide>();
 const [showDimensions, setShowDimensions] = useState(false);
 const [extensionSettled, setExtensionSettled] = useState<boolean>();
 const [saved, setSaved] = useState(false);
 const [retry, setRetry] = useState(0);
 const [swivelAngle, setSwivelAngle] = useState(0);
 const product = models.find(item => item.id === draft.model);
 const catalogId = giovannetti ? factoryCatalog?.models.find(item => item.id === draft.model)?.catalogId : undefined;
 const productHref = catalogId ? `/catalog/products/giovannetti/${catalogId}`
  : product && !externalCatalog ? `/catalog/products/saloni/${product.id}` : undefined;
 const type = product?.type ?? requestedType;
 const productLabels = product?.id.endsWith('-bench')
  ? {...productTypeLabels.pouf, name: 'Банкетка', tool: 'банкетку' as const}
  : externalCatalog && type === 'pouf' ? {...productTypeLabels.pouf, plural: 'Пуфы'} : productTypeLabels[type];
 const dining = saloniDiningTables.get(product?.id ?? '');
 const diningVariant = dining?.variants.find(item => item.id === draft.geometry) ?? dining?.variants[0];
 const anfibio = product?.id === 'gio-anfibio-sofa';
 const reversible = anfibio || product?.id === 'gio-papillon-armchair' || product?.id === 'gio-papillon-sofa';
 const ringFinish = product?.id === 'gio-ring-chair' || product?.id === 'gio-ring-coffee-table';
 const jetsons = product?.id === 'gio-jetsons-armchair';
 const extensionOpen = reversible ? Boolean(draft.flipped) : diningVariant?.extensionOpen;
 const otherExtension = extensionOpen === undefined ? undefined : dining?.variants.find(item =>
  item.extensionOpen === !extensionOpen && item.finishes.top.id === diningVariant?.finishes.top.id &&
  item.finishes.feet.id === diningVariant?.finishes.feet.id);
 const toggleExtension = () => {
  if (!otherExtension) return;
  setExtensionSettled(undefined);
  setDraft(value => ({...value, geometry: otherExtension.id}));
 };
 const diningCeramics = useSaloniDiningCeramics(Boolean(dining));
 const diningFinishes = useMemo(() => {
  const finishes = diningVariant?.finishes;
  return finishes && {...finishes, top: resolveSaloniDiningTop(finishes.top, diningCeramics)};
 }, [diningVariant, diningCeramics]);
 const diningDetails = diningVariant && diningFinishes ? [
  {surface: t(dining?.topLabel ?? (type === 'shelving' ? 'Корпус и полки' : 'Столешница')), material: [t(diningVariant.topMaterial), t(diningFinishes.top.label)].join(' · ')},
  ...(type !== 'shelving' ? [{surface: t(dining?.supportLabel ?? 'Опора'), material: [diningFinishes.feet.label, !diningVariant.bodyLabel && diningFinishes.body?.label].filter(Boolean).join(' + ')}] : []),
  ...(diningVariant.bodyLabel && diningFinishes.body ? [{surface: t(diningVariant.bodyLabel), material: diningFinishes.body.label}] : []),
 ] : undefined;
 const nightstand = saloniNightstands.get(product?.id ?? '');
 const nightstandSelection = useMemo(() => nightstand && saloniNightstandSelection(nightstand, draft.geometry), [nightstand, draft.geometry]);
 const nightstandPhoto = nightstandSelection && (nightstandSelection.variant.photo ?? nightstand?.photo);
 const alfa = isAlfaBed(product?.id);
 const atlanta = isAtlantaBed(product?.id);
 const geometry = product?.variants.find(item => item.id === draft.geometry)
  ?? product?.variants.find(item => (alfa && item.id === 'slim-160') || (atlanta && item.id === '160') || item.bedSize?.[0] === 1600) ?? product?.variants[0];
 const headboard = useMemo(() => readAlfaHeadboard(draft.headboard, geometry?.dimensions[0]), [draft.headboard, geometry]);
 const atlantaHeadboard = useMemo(() => readAtlantaHeadboard(draft.atlantaHeadboard), [draft.atlantaHeadboard]);
 const atlantaLayout = useMemo(() => atlanta && geometry ? atlantaBedLayout(geometry, atlantaHeadboard) : undefined, [atlanta, geometry, atlantaHeadboard]);
 const alfaLayout = useMemo(() => alfa && geometry ? alfaBedLayout(geometry, headboard, false) : undefined, [alfa, geometry, headboard]);
 const availableUpholstery = useMemo(() => (alfaLayout && !alfaLayout.leatherAvailable) || ((geometry?.bedSize || type === 'pouf') && !geometry?.leatherArticle)
  ? product?.upholstery.filter(group => group.type !== 'Кожа') ?? []
  : product?.upholstery ?? [], [product, alfaLayout, geometry, type]);
 const moduleCatalog = moduleLibraries[product?.id ?? ''];
 const moduleCards = useMemo(() => moduleCatalog?.filter(item => !item.alternativeFinish && !item.hiddenFromPicker)
  .map(item => ({
   ...item, article: item.code, ready: Boolean(item.geometry), width: item.displayWidth ?? item.geometry?.dimensions[0] ?? item.factoryFootprint?.[0],
   depth: item.geometry?.id.startsWith('gio-multilove-') ? item.factoryFootprint?.[1] : item.geometry?.dimensions[2] ?? item.factoryFootprint?.[1], height: item.geometry?.dimensions[1],
  }))
  .sort((a, b) => Number(b.ready) - Number(a.ready)), [moduleCatalog]);
 const definition = useMemo(() => {
  if (!moduleCatalog?.some(module => module.geometry) || !product) return undefined;
  return saloniModuleDefinition(product.id, product.name, moduleCatalog, vankov);
 }, [product, moduleCatalog]);
 const composition = useMemo(() => definition ? saloniModuleLayout(definition, moduleCatalog ?? noModules, draft.modules) : undefined, [definition, moduleCatalog, draft.modules]);
 const armrestPatchworkArticle = geometry?.armrestPatchworkArticle;
 const armrestUpholstery = useMemo(() => armrestPatchworkArticle && armrestLeather && product
  ? [...product.upholstery, armrestLeather] : undefined, [armrestPatchworkArticle, product]);
 const fabricOptions = useMemo(() => (armrestUpholstery ?? availableUpholstery).map(group => ({
  name: group.name,
  kind: group.type === 'Кожа' ? 'leather' as const : 'fabric' as const,
  category: group.priceGroups.length === 1 ? group.priceGroups[0] : 'Категория уточняется',
  colors: group.samples.map(item => ({...item, file: item.image})),
 })), [armrestUpholstery, availableUpholstery]);
 const upholstery = availableUpholstery.find(item => item.name === draft.collection);
 const sample = upholstery?.samples.find(item => item.id === draft.fabric);
 const anemone = giovannetti && product?.id === 'gio-anemone-armchair';
 const fabricsById = useMemo(() => new Map(product?.upholstery.flatMap(group =>
  group.samples.map(item => [item.id, {sample: item, group}] as const))), [product]);
 const zones = giovannetti ? ((!definition ? geometry?.zones : undefined) ?? upholsteryZones[product?.id ?? '']) : undefined;
 const petalSamples = (zones || anemone) && sample ? Array.from({length: zones?.length ?? 9}, (_, i) =>
  fabricsById.get(draft.petals?.[i] ?? '')?.sample ?? sample) : undefined;
 const editingPetals = !!petalSamples && petalIndex !== undefined;
 const mixedPetals = petalSamples?.some(item => item.id !== petalSamples[0].id);
 const primarySample = petalSamples?.[0] ?? sample;
 const petalFabrics = petalSamples?.map(item => fabricsById.get(item.id)!);
 const petalPrice = petalFabrics?.find(item => item.group.priceGroups[0] === 'P1') ?? petalFabrics?.[0];
 const mixedCategories = petalFabrics?.some(item => item.group.priceGroups[0] !== petalPrice?.group.priceGroups[0]);
 function selectPetal(i: number) {
  setPetalIndex(i);
  setPanel('fabric');
  sidebarPanel.current?.scrollTo({top:0});
 }
 const hasBolsterUpholstery = geometry?.bolsterUpholstery || moduleCatalog?.some(item => item.geometry?.bolsterUpholstery);
 const insertGroup = geometry?.insertUpholstery || hasBolsterUpholstery || armrestUpholstery
  ? (armrestUpholstery ?? product?.upholstery)?.find(item => item.name === draft.insert?.collection) : undefined;
 const insertSample = insertGroup?.samples.find(item => item.id === draft.insert?.fabric);
 const activeUpholsteryTab = geometry?.insertUpholstery
  ? upholsteryTab ?? upholsteryTabs[upholstery?.type === 'Кожа' ? 1 : 0] : undefined;
 const editingInsert = activeUpholsteryTab?.insert;
 const poufPatchworkArticle = geometry?.poufPatchworkArticle;
 const isPoufPatchwork = Boolean(poufPatchworkArticle && insertSample &&
  (insertSample.id !== sample?.id || insertGroup?.name !== upholstery?.name));
 const leatherPiping = geometry?.piping === 'leather';
 const pipingLabelText = leatherPiping ? 'Кожаный кант' : 'Кант';
 const piping = geometry?.piping && draft.piping ? fabricsById.get(draft.piping) : undefined;
 const defaultLeatherGroup = product?.upholstery.find(group => group.type === 'Кожа' && group.samples.length);
 const defaultLeather = upholstery?.type === 'Кожа' && sample ? fabricsById.get(sample.id)
  : defaultLeatherGroup && {sample: defaultLeatherGroup.samples[0], group: defaultLeatherGroup};
 function moduleFabric(code: string, fabricId?: string) {
  const chosen = fabricId ? fabricsById.get(fabricId) : undefined;
  return saloniLeatherModuleArticles.has(code) && chosen?.group.type !== 'Кожа' ? defaultLeather : chosen;
 }
 function armrestAppearance(module: ModularSofaPlacement): SaloniPart['armrest'] {
  const articles = saloniDaVinciArmrest(module.code);
  if (!articles) return moduleCatalog?.some(item => item.code === module.code && item.geometry?.ceramicArmrest)
   ? {ceramic: saloniDaVinciCeramic(module.armrest?.ceramicId)} : undefined;
  const chosen = fabricsById.get(module.armrest?.leatherId ?? defaultDaVinciArmrestLeather);
  return {ceramic: saloniDaVinciCeramic(module.armrest?.ceramicId),
   leather: module.code === articles.patchwork && chosen?.group.type === 'Кожа' ? chosen.sample : undefined};
 }
 const editedModule = draft.modules.find(item => item.id === editedModuleId);
 const editedArmrest = editedModule && armrestAppearance(editedModule);
 const tableFinish = moduleCatalog?.find(item => item.code === editedModule?.code)?.tableFinish;
 const tableFinishOptions = tableFinish ? saloniTableFinishOptions(product?.id ?? '', tableFinish.id) : [];
 const editingLeather = !!editedModule && saloniLeatherModuleArticles.has(editedModule.code);
 const activeFabric = editedModule && moduleFabric(editedModule.code, editedModule.fabricId);
 const showUpholsterySurfaces = (geometry?.piping || hasBolsterUpholstery || armrestUpholstery) && !editedModule;
 const editingPiping = showUpholsterySurfaces && upholsterySurface === 'piping';
 const editingBolster = showUpholsterySurfaces && upholsterySurface === 'bolster';
 const editingArmrests = showUpholsterySurfaces && upholsterySurface === 'armrests';
 const editingSecondaryUpholstery = editingInsert || editingBolster || editingArmrests;
 const current = editingPetals ? petalSamples?.[petalIndex] : editingPiping ? piping?.sample : editingSecondaryUpholstery ? insertSample : activeFabric?.sample ?? (editingLeather ? undefined : sample);
 const currentGroup = editingPetals ? petalFabrics?.[petalIndex].group : editingPiping ? piping?.group : editingSecondaryUpholstery ? insertGroup : activeFabric?.group ?? (editingLeather ? undefined : upholstery);
 const activeAlfaLayout = useMemo(() => alfaLayout && geometry && upholstery?.type === 'Кожа'
  ? alfaBedLayout(geometry, headboard, true) : alfaLayout, [alfaLayout, geometry, headboard, upholstery?.type]);
 const aura = product?.id === saloniAuraBedId;
 const roma = product?.id === saloniRomaBedId;
 const bedNightstands = useMemo(() => draft.bedNightstands ?? {}, [draft.bedNightstands]);
 const freeNightstandSide = bedNightstandSides.find(side => !bedNightstands[side]);
 const selectedNightstandSide = bedNightstandSides.find(side => {
  const choice = bedNightstands[side];
  return choice && bedNightstandPartId(side, choice) === selected;
 });
 const editedNightstand = editedNightstandSide && bedNightstands[editedNightstandSide];
 const editedNightstandModel = editedNightstand && saloniNightstands.get(editedNightstand.model);
 const editedNightstandVariant = editedNightstandModel && editedNightstand
  ? saloniNightstandSelection(editedNightstandModel, editedNightstand.variant).variant : undefined;
 const regularBedLayout = useMemo(() => geometry?.bedSize ? saloniRegularBedLayout(geometry,
  aura ? auraBedDrawerParts(geometry, draft.auraDrawers)
   : roma ? romaBedNightstandParts(geometry, bedNightstands) : undefined) : undefined,
 [geometry, aura, roma, draft.auraDrawers, bedNightstands]);
 const bedLayout = activeAlfaLayout ?? atlantaLayout ?? regularBedLayout;
 const bedroomLayout = useMemo(() => bedLayout && layoutBedNightstands(bedLayout, bedNightstands), [bedLayout, bedNightstands]);
 const headboardRow = activeAlfaLayout?.panels ?? atlantaLayout?.headboardRow;
 const selectedHeadboardPanel = headboardRow?.findIndex(part => part.id === selected) ?? -1;
 const bedFabric = sample ?? (product?.id === 'atlanta-black-bedstead' ? atlantaBlackFabric : undefined);
 const bedMade = draft.bedMade === true;
 const linenControl = <button type="button" className="rd-saloni-bed-linen"
  onClick={() => setDraft(value => ({...value, bedMade: !value.bedMade}))}>
  {t(bedMade ? 'Убрать постельное бельё' : 'Застелить кровать')}
 </button>;
 const bedParts = bedroomLayout && (bedMade ? saloniBedPartsWithLinen(bedroomLayout.parts, product?.id) : bedroomLayout.parts);
 const bedNightstandParts = bedParts?.filter(part => part.bedNightstand) ?? [];
 const bedsideDescriptions = new Map(bedNightstandParts.flatMap(part => {
  const side = part.bedNightstand;
  const choice = side && bedNightstands[side];
  if (!side || !choice) return [];
  const details = choice.model === romaNightstandModel ? part.fixedWoodFinish?.label : part.geometry.label;
  return [[part.id, [`${t('Тумба')} ${bedNightstandName(choice)}`, t(bedNightstandSideLabels[side]), details]
   .filter(Boolean).join(' · ')] as const];
 }));
 const bedActions = <>
  {bedNightstandParts.length > 0 && <div className="rd-saloni-added-nightstands rd-table-model-list">
   {bedNightstandSides.map(side => {
    const choice = bedNightstands[side];
    return choice && <button type="button" key={side} aria-pressed={selectedNightstandSide === side}
     onClick={() => selectBedNightstand(side)}>{t(bedNightstandSideLabels[side])} · {bedNightstandName(choice)}</button>;
   })}
  </div>}
  {freeNightstandSide && <button type="button" className="rd-saloni-bed-linen" onClick={() => openBedPanel('bedNightstandList')}>
   {t(bedNightstandParts.length ? 'Добавить ещё одну тумбу' : 'Добавить прикроватную тумбу')}
  </button>}
  {bedParts?.some(part => part.geometry.id === 'mattress' || part.geometry.id === 'bed-linen') && linenControl}
 </>;
 const parts: SaloniPart[] = bedParts?.map(part => ({...part, fabric: bedFabric, leatherOnly: upholstery?.type === 'Кожа'}))
  ?? composition?.parts.map((part, index) => {
  const module = composition.layout.modules[index];
  return {...part, fabric: moduleFabric(module.code, module.fabricId)?.sample, armrest: armrestAppearance(module)};
 }) ?? (geometry?.file ? [{
  id: dining ? geometry.file : `${geometry.file}:${geometry.id}`, geometry: reversible ? {...geometry, extensionOpen} : geometry, offset: [0, 0], rotationY: geometry.base ? 180 : 0,
  petals: petalSamples ? {samples: petalSamples, select: selectPetal} : undefined,
  nightstandFinishes: nightstandSelection?.finishes, diningFinishes,
  ...(type === 'chair' || product?.id === arisPoufId ? {fabric: sample, leatherOnly: upholstery?.type === 'Кожа'} : {}),
 }] : []);
 const pipingLabel = piping && parts.some(part => part.geometry.piping)
  ? `${piping.group.name} · ${piping.sample.label}` : undefined;
 const dimensions: [number, number, number] | undefined = anfibio && extensionOpen && geometry
  ? [geometry.dimensions[0], 350, geometry.dimensions[2] * 2] : bedroomLayout?.dimensions ?? (composition
  ? [composition.layout.width, composition.layout.height, composition.layout.depth] : geometry?.dimensions);
 const size = dimensions ? {width: dimensions[0], height: dimensions[1], depth: dimensions[2]} : undefined;
 const sizeLabel = dimensions ? `${dimensions[0]} × ${dimensions[2]} × ${dimensions[1]} мм` : '';
 const seats = parts.filter(part => part.geometry.dimensions[1] >= 550);
 const measuredSeats = seats.flatMap(part => part.geometry.seatMeasurements ?? []);
 const seatDepth = measuredRange(measuredSeats.flatMap(({depth}) => depth === undefined ? [] : [depth]));
 const armrestWidth = measuredRange(measuredSeats.flatMap(({armrestWidth}) => armrestWidth ? [armrestWidth] : []));
 const seatHeight = geometry?.seatHeight ?? product?.seatHeight;
 const armless = seats.length > 0 && seats.every(part => part.geometry.seatMeasurements?.armrestWidth === 0);
 const modelReady = parts.length > 0 && parts.every(item => loaded.includes(item.id));
 const ready = modelReady && (extensionOpen === undefined || extensionSettled === extensionOpen);
 const failed = parts.some(item => errors.includes(item.id));
 const supports = parts.some(item => item.geometry.supports);
 const offeredFinishes = geometry?.base === 'swivel' && !definition ? [] : (product?.legs ?? []).filter(item =>
  !geometry?.supportIds || geometry.supportIds.includes(item.id));
 const finishes = offeredFinishes.map(item => ({
  id: item.id, label: item.name, image: item.sample?.image,
  colorSample: item.sample ? undefined : item.color ?? finishPreviewColor(item.name),
  shellColor: ringFinish ? item.shell : undefined,
  note: item.sample || giovannetti || (vankov && type === 'chair') ? undefined : 'Без образца',
 }));
 const defaultSupport = geometry?.priceSupport ?? product?.defaultSupport;
 const supportFallback = defaultSupport
  ? offeredFinishes.find(item => item.id === defaultSupport)
  : geometry?.base === 'wood'
   ? offeredFinishes.find(item => item.sample && item.name.includes('Matt Black'))
   : offeredFinishes.length === 1 ? offeredFinishes[0] : undefined;
 const support = offeredFinishes.find(item => item.id === draft.support) ?? supportFallback;
 const supportFabric = support?.kind === 'fabric' ? sample : undefined;
 const supportAppearance = useMemo(() => support
  ? supportFabric ? {...supportFabric, fabric: true}
   : support.sample ?? {color: support.color ?? finishPreviewColor(support.name), lacquer: Boolean(support.shell) || jetsons}
  : undefined, [support, supportFabric, jetsons]);
 const supportDescription = supportFabric ? [support?.name, supportFabric.label].filter(Boolean).join(' · ') : support?.name;
 const finishOption = finishes.find(item => item.id === support?.id);
 const castFinishes = product?.castingFinishes;
 const castFinish = castFinishes?.find(item => item.id === draft.castingFinish)
  ?? castFinishes?.find(item => item.name === support?.name);
 const castAppearance = useMemo(() => support?.shell ? {color: support.shell, lacquer: true, metal: false} : castFinish
  ? {color: castFinish.sample?.color ?? castFinish.color, metal: castFinish.kind === 'metal'}
  : undefined, [castFinish, support?.shell]);
 const castOptions = castFinishes?.map(item => ({id:item.id, label:item.name, image:item.sample?.image,
  colorSample: item.sample ? undefined : item.color, note:item.sample ? undefined : 'Без образца'}));
 const specification = useFurnitureSpecification(scope, quote?.value?.rate ?? null, null, setError, mega || externalCatalog ? undefined : 'saloni');
 const favoriteGeometry = extensionOpen ? otherExtension?.id ?? geometry?.id : geometry?.id;
 const fingerprint = JSON.stringify([product?.id, favoriteGeometry, primarySample?.id ?? draft.fabric, support?.id, definition ? draft.modules : [],
  ...(mixedPetals ? [{petals: petalSamples?.map(item => item.id)}] : []),
  ...(insertSample ? [insertGroup?.name, insertSample.id] : []),
  ...(activeAlfaLayout ? [headboard] : []), ...(atlantaLayout ? [atlantaHeadboard] : []), ...(bedLayout ? [bedMade] : []),
  ...(bedLayout && bedNightstandSides.some(side => bedNightstands[side])
   ? [bedNightstandSides.map(side => bedNightstands[side] ?? null)] : []),
  ...(aura || roma ? [regularBedLayout?.panels.map(part => [part.id, part.geometry.article])] : []),
  ...(pipingLabel ? [{piping: piping?.sample.id}] : []), ...(castFinish ? [{casting: castFinish.id}] : [])]);
 const favorite = specification.items?.find(item => item.fingerprint === fingerprint);
 const title = `${productLabels.name} ${product?.name ?? ''} · ${factoryName}`;
 const matchesPricedSupport = !geometry?.priceSupport || support?.id === geometry.priceSupport;
 const isArmrestPatchwork = Boolean(armrestPatchworkArticle && insertSample);
 const baseArticle = upholstery?.type === 'Кожа' ? geometry?.leatherArticle
  : geometry?.article ?? (!upholstery ? geometry?.leatherArticle : undefined);
 const article = definition || !matchesPricedSupport ? undefined
  : isArmrestPatchwork ? armrestPatchworkArticle : isPoufPatchwork ? poufPatchworkArticle : baseArticle;
 const priceArticle = matchesPricedSupport ? article ?? geometry?.priceReferenceArticle : undefined;
 const sleepingArea = geometry?.sleepingArea;
 const configuration = dining ? [diningVariant?.label && t(diningVariant.label), sizeLabel].filter(Boolean).join(' · ') : nightstandSelection?.label || (definition ? t('Модули') : geometry ? (sleepingArea ? t('Спальное место') + ' ' : bedLayout?.twin ? '2 × ' : '') + t(geometryLabel(geometry)) : '');
 const petalLabel = mixedPetals ? petalFabrics?.map(({group, sample}, i) => (zones ? t(zones[i]) + ' — ' : '') + group.name + ' ' + sample.label).join(', ') : undefined;
 const baseGroup = petalFabrics?.[0].group ?? upholstery;
 const fabricLabel = petalLabel ? (zones ? '' : t('Лепестки слева направо') + ' — ') + petalLabel
  : [baseGroup?.name, primarySample?.label,
   !product?.flatUpholsteryPrice && baseGroup?.priceGroups.length === 1 ? baseGroup.priceGroups[0] : ''].filter(Boolean).join(' · ');
 const insertLabel = insertSample && (!hasBolsterUpholstery || parts.some(part => part.geometry.bolsterUpholstery))
  ? [insertGroup?.name, insertSample.label].filter(Boolean).join(' · ') : undefined;
 const insertSurfaceLabel = armrestPatchworkArticle ? 'Обивка подлокотников'
  : hasBolsterUpholstery ? 'Обивка валика' : poufPatchworkArticle ? 'Обивка основания' : 'Обивка вставок';
 const tabletopFinishes = [...new Set(parts.flatMap(part => {
  const finish = part.tableFinish ?? part.fixedWoodFinish;
  return finish ? [t(finish.label)] : [];
 }))];
 const finish = [fabricLabel, ...(diningDetails?.map(item => `${item.surface} — ${item.material}`) ?? []), ...Object.values(nightstandSelection?.finishes ?? {}).map(item => item.label),
  insertLabel && `${t(insertSurfaceLabel)} — ${insertLabel}`,
  pipingLabel && `${t(pipingLabelText)} — ${pipingLabel}`, supportDescription,
  castFinish && castFinish.name !== support?.name && `${t('Цвет литых опор')} — ${castFinish.name}`,
  tabletopFinishes.length > 0 ? `${t(roma ? 'Отделка тумб' : aura ? 'Отделка ящиков' : bedLayout ? 'Отделка изголовья' : 'Отделка столика')} — ${tabletopFinishes.join(', ')}` : undefined,
  ...bedNightstandParts.filter(part => part.nightstandFinishes).map(part => Object.values(part.nightstandFinishes!)
   .map(item => item.label).join(', ')),
 ].filter(Boolean).join(' · ');
 const defaultCategory = petalPrice ? petalPrice.group.priceGroups[0] : upholstery?.priceGroups.length === 1 ? upholstery.priceGroups[0] : undefined;
 const selectedFabric = (picked?: string) => externalCatalog ? {fabric: picked ?? petalPrice?.sample.id ?? sample?.id} : {};
 const insertCategory = insertGroup?.priceGroups.length === 1 ? insertGroup.priceGroups[0] : undefined;
 const pricedCategory = isPoufPatchwork
  ? defaultCategory && insertCategory
   ? categories[Math.max(categories.indexOf(defaultCategory), categories.indexOf(insertCategory))]
   : undefined
  : defaultCategory;
 const tablePricePending = parts.some(part => part.tableFinish && part.tableFinish.priceOnRequest);
 const bedPanelArticles = bedLayout?.panels.map(({geometry}) => geometry.article ?? geometry.priceReferenceArticle) ?? [];
 const lines = nightstandSelection ? priceArticle
  ? [priceArticle, ...(nightstandSelection.variant.extraArticles ?? [])].map(article => ({article})) : []
  : bedLayout ? (priceArticle && bedPanelArticles.every(article => article !== undefined)
  ? [...bedLayout.beds.map(() => priceArticle), ...bedPanelArticles].map(article => ({article, category: defaultCategory}))
  : []) : composition ? composition.layout.modules.flatMap((item, index) => {
  const finish = parts[index]?.tableFinish;
  if (finish && finish.priceOnRequest) return [];
  if ((finish && !finish.upholstered) || saloniWoodModuleFinishes.has(item.code) || saloniLeatherModuleArticles.has(item.code)) {
   return [{article: finish?.baseArticle ?? item.code}];
  }
  const moduleUpholstery = fabricsById.get(item.fabricId ?? '');
  const groups = moduleUpholstery?.group.priceGroups;
  return [{article: finish?.baseArticle ?? item.code, category: groups ? groups.length === 1 ? groups[0] : undefined : defaultCategory,
   ...selectedFabric(moduleUpholstery?.sample.id)}];
 }) : priceArticle ? [{article: priceArticle, category: pricedCategory, ...selectedFabric()}] : [];
 const externalNightstands = bedLayout ? bedNightstandSides.flatMap(side => {
  const choice = bedNightstands[side];
  return choice && choice.model !== romaNightstandModel ? [choice] : [];
 }) : [];
 const unpricedCombination = (zones && mixedCategories) || (product?.id === 'gio-bubba-sofa' && insertSample &&
  lines.some(line => 'category' in line && line.category !== insertGroup?.priceGroups[0]));
 const quoteKey = product && lines.length && !unpricedCombination ? JSON.stringify({model: product.id, lines, defaultCategory,
  variant: externalCatalog && !definition ? geometry?.id : undefined,
  support: externalCatalog ? support?.id : undefined,
  defaultFabric: externalCatalog ? petalPrice?.sample.id ?? sample?.id : undefined,
  nightstands: externalNightstands.length ? externalNightstands : undefined}) : '';
 const quoteValue = quote?.key === quoteKey ? quote?.value : undefined;
 const rate = quoteValue?.rate ?? null;
 const cents = tablePricePending ? undefined : quoteValue?.priceInCents ?? undefined;
 const modulePrices = externalCatalog ? quoteValue?.modulePricesRubles : language === 'ru' && rate?.quote && quoteValue?.modulePricesInCents
  ? Object.fromEntries(Object.entries(quoteValue.modulePricesInCents)
   .map(([article, amount]) => [article, rublesWithCurrencyMarkup(amount, rate.quote!.rublesPerEuro)]))
  : language === 'ru' ? undefined : quoteValue?.modulePricesInCents;
 const rublePrice = externalCatalog ? quoteValue?.priceRubles ?? undefined : undefined;
 const quoteLabel = rublePrice !== undefined ? (mixedCategories ? '≈ ' : '') + `${rublePrice.toLocaleString('ru-RU')} ₽` : cents === undefined ? t('Цена по запросу')
  : (language === 'ru' && cabinetRubles(cents, rate)) || formatCabinetEuro(cents, language);
 const price: FurnitureQuote = rublePrice !== undefined ? {priceRubles: rublePrice, estimated: mixedCategories || quoteValue?.estimated}
  : tablePricePending || !quoteKey || quoteValue?.priceInCents === null ? {reason: 'Цена выбранной комплектации уточняется.'}
  : quoteValue === undefined ? {pending: true}
  : quoteValue === null ? {retry: () => { setQuote(undefined); setQuoteRetry(value => value + 1); }}
  : {priceInCents: quoteValue.priceInCents!, estimated: quoteValue.estimated || Boolean(geometry?.priceReferenceArticle) || isArmrestPatchwork};
 const markReady = useCallback((id: string) => setLoaded(value => value.includes(id) ? value : [...value, id]), []);
 const markFailed = useCallback((id: string) => setErrors(value => value.includes(id) ? value : [...value, id]), []);
 const removeBedNightstand = useCallback((side: BedNightstandSide) => {
  const choice = bedNightstands[side];
  if (!choice) return;
  const id = bedNightstandPartId(side, choice);
  setDraft(previous => ({...previous, bedNightstands: {...previous.bedNightstands, [side]: undefined}}));
  setSelected(value => value === id ? undefined : value);
  setLoaded(value => value.filter(item => item !== id));
  setErrors(value => value.filter(item => item !== id));
  setEditedNightstandSide(value => value === side ? undefined : value);
  setPanel(value => value === 'bedNightstandOptions' ? 'geometry' : value);
 }, [bedNightstands]);
 const removeModule = useCallback((id: string) => {
  setDraft(value => ({...value, modules: value.modules.filter(item => item.id !== id)}));
  setSelected(value => value === id ? undefined : value);
  setEditedModuleId(value => value === id ? undefined : value);
  setLoaded(value => value.filter(item => item !== id));
  setErrors(value => value.filter(item => item !== id));
 }, []);

 const removeHeadboardPanel = useCallback((id: string) => {
  if (!geometry || (!alfa && !atlanta)) return;
  setDraft(previous => {
   if (atlanta) {
    const current = readAtlantaHeadboard(previous.atlantaHeadboard);
    const index = atlantaBedLayout(geometry, current).headboardRow.findIndex(part => part.id === id);
    if (index < 0 || current.row[index] === 'center') return previous;
    return {...previous, atlantaHeadboard: {...current, row: current.row.filter((_, position) => position !== index)}};
   }
   const current = readAlfaHeadboard(previous.headboard, geometry.dimensions[0]);
   const layout = alfaBedLayout(geometry, current, false);
   const index = layout.panels.findIndex(part => part.id === id);
   if (index < 0) return previous;
   const panels = layout.panelIds.filter((_, position) => position !== index);
   return clearUnavailableAlfaLeather({...previous, headboard: {...current, panels}}, product);
  });
  setSelected(value => value === id ? undefined : value);
  viewport.current?.focus({preventScroll:true});
 }, [alfa, atlanta, geometry, product]);

 useEffect(() => {
  const editor = dialog.current;
  editor?.showModal();
  return () => editor?.close();
 }, []);
 useEffect(() => { setSaved(false); }, [draft]);
 useFurnitureDraftAutosave(draft, persistDraft, () => setError('Не удалось сохранить комплектацию.'));
 useEffect(() => {
  if (!quoteKey) return;
  const request = new AbortController();
  fetch(`/api/${factory}-configurator/quote`, {
   method: 'POST', headers: {'Content-Type': 'application/json'}, body: quoteKey, signal: request.signal,
  }).then(async response => {
   if (!response.ok) throw Error('Quote unavailable');
   const value = await response.json() as Quote;
   if (!request.signal.aborted) setQuote({key: quoteKey, value});
  }).catch(() => {
   if (!request.signal.aborted) setQuote({key: quoteKey, value: null});
  });
  return () => request.abort();
 }, [quoteKey, quoteRetry]);
 useEffect(() => {
  if (!selected) return;
  const shortcut = (event: KeyboardEvent) => {
   if (event.defaultPrevented || order) return;
   if (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.closest('input,textarea,select,summary,[role="combobox"]'))) return;
   if (event.key === 'Escape') {
    setSelected(undefined);
    setEditedNightstandSide(undefined);
    setEditedModuleId(undefined);
    setPanel(value => value === 'bedNightstandOptions' || value === 'bedNightstandList' ? 'geometry' : value);
   }
   if (selectedNightstandSide) {
    if (!event.repeat && (event.key === 'Delete' || event.key === 'Backspace')) {
     event.preventDefault();
     removeBedNightstand(selectedNightstandSide);
    }
    return;
   }
   if (alfa || atlanta) {
    if (!event.repeat && (event.key === 'Delete' || event.key === 'Backspace')) {
     event.preventDefault();
     removeHeadboardPanel(selected);
    }
    return;
   }
   if ((event.metaKey || event.ctrlKey) && ['c', 'v'].includes(event.key.toLowerCase())) {
    const module = draft.modules.find(item => item.id === selected);
    if (!module || window.getSelection()?.toString()) return;
    event.preventDefault();
    if (event.key.toLowerCase() === 'c') copiedModule.current = module;
    else if (copiedModule.current && moduleCatalog?.some(item => item.code === copiedModule.current?.code)) {
     addModule(copiedModule.current.code, copiedModule.current.fabricId, copiedModule.current.armrest);
    }
   }
   if (event.key === 'Delete') { event.preventDefault(); removeModule(selected); }
  };
  window.addEventListener('keydown', shortcut);
  return () => window.removeEventListener('keydown', shortcut);
 }, [selected, selectedNightstandSide, alfa, atlanta, order, removeBedNightstand, removeHeadboardPanel, removeModule, draft.modules, definition, moduleCatalog]);

 function resetScene(keepNightstands = false) {
  setPetalIndex(undefined);
  setSwivelAngle(0);
  setSelected(undefined);
  setEditedNightstandSide(undefined);
  setEditedModuleId(undefined);
  const retained = keepNightstands ? parts.filter(part => part.bedNightstand).map(part => part.id) : [];
  setLoaded(value => value.filter(id => retained.includes(id)));
  setErrors(value => value.filter(id => retained.includes(id)));
  setError('');
 }

 function openBedPanel(next: 'geometry' | 'bedNightstandList' | 'bedNightstandOptions') {
  setPanel(next);
  requestAnimationFrame(() => {
   const sidebar = sidebarPanel.current;
   sidebar?.scrollTo({top: next === 'geometry' ? sidebar.scrollHeight : 0});
  });
  if (next !== 'bedNightstandOptions') {
   setSelected(undefined);
   setEditedNightstandSide(undefined);
  }
 }

 function addBedNightstand(model: string) {
  if (!freeNightstandSide) return;
  const variant = saloniNightstands.get(model)?.variants.find(item => item.file);
  if (!variant && !(roma && model === romaNightstandModel)) return;
  const choice = {model, variant: variant?.id ?? ''};
  const side = freeNightstandSide;
  setDraft(value => value.bedNightstands?.[side] ? value
   : {...value, bedNightstands: {...value.bedNightstands, [side]: choice}});
  setSelected(undefined);
  setEditedNightstandSide(side);
  openBedPanel('bedNightstandOptions');
 }

 function selectBedNightstand(side: BedNightstandSide, fromScene = false) {
  const choice = bedNightstands[side];
  if (!choice) return;
  setSelected(fromScene ? bedNightstandPartId(side, choice) : undefined);
  setEditedNightstandSide(side);
  openBedPanel('bedNightstandOptions');
  if (fromScene) viewport.current?.focus({preventScroll: true});
 }

 function changeBedNightstand(id: string) {
  if (!editedNightstandSide || !editedNightstandModel?.variants.some(item => item.file && item.id === id)) return;
  const side = editedNightstandSide;
  const choice = {model: editedNightstandModel.id, variant: id};
  setDraft(value => ({...value, bedNightstands: {...value.bedNightstands, [side]: choice}}));
  if (selectedNightstandSide === side) setSelected(bedNightstandPartId(side, choice));
 }

 function selectModel(model: string) {
  const selected = models.find(item => item.id === model);
  if (!selected) return;
  if (moduleLibraries[model] || productGroup(selected.type) === 'bed') setPanel('geometry');
  setUpholsteryTab(undefined);
  setUpholsterySurface('sofa');
  rememberFurnitureModel(selected.type, model);
  setDraft(initialDraft(model, selected.type));
  resetScene();
 }
 function changeType(value: string) {
  if (!isSaloniProductType(value)) return;
  const firstModel = models.find(item => item.type === value);
  if (!firstModel) return;
  selectModel(firstModel.id);
  if (value === 'bed' || !moduleLibraries[firstModel.id]) setPanel('model');
 }
 function persistDraft(value: Draft) {
  const bonBon = value.model === 'bon-bon';
  writeFurnitureDraft(modelDraftKey(value.model), {...value, curvedLayout: bonBon, fittedJoints: bonBon,
   frontAlignedJoints: bonBon, angledJoints: angledSofaModels.has(value.model),
   factoryCornerJoints: factoryCornerModels.has(value.model), valenciaLivingJoints: value.model === 'valencia-modular-sofa',
   tableJointClearance: value.model === 'da-vinci-modular-sofa', iconaBackrestJoints: value.model === 'icona-modular-sofa',
   kyotoTableJoints: value.model === 'kyoto-modular-sofa', luganoOuterJoints: value.model === 'lugano-modular-sofa',
   leMansMoroccoJoints: correctedJointsModels.has(value.model)});
 }
 function save() {
  try {
   persistDraft(draft);
   setSaved(true);
  }
  catch { setError('Не удалось сохранить комплектацию.'); }
 }

 function addModule(code: string, fabricId?: string, armrest?: ModularSofaArmrestFinish) {
  if (!definition) return;
  const id = crypto.randomUUID();
  setDraft(value => {
   if (value.modules.length >= modularSofaMaximumModules) return value;
   const modules = modularSofaLayout(definition, value.modules).modules.map(({id, code, fabricId, armrest, origin, turn, parked}) => ({
    id, code, fabricId, armrest, position: {...origin, turn}, parked,
   }));
   return {...value, modules: [...modules, {id, code, fabricId, armrest}]};
  });
  setSelected(undefined);
  setEditedModuleId(undefined);
 }

 function placeModule(id: string, target: ModularSofaDragPosition) {
  if (!composition) return;
  const row = new Map(target.row?.map(item => [item.id, item.position]));
  setDraft(value => ({...value, modules: composition.layout.modules.map(item => ({
   id: item.id, code: item.code, fabricId: item.fabricId, armrest: item.armrest,
   position: item.id === id ? target.position : row.get(item.id) ?? {...item.origin, turn: item.turn},
   parked: item.id === id ? !target.snapped : item.parked,
  }))}));
 }

 function chooseFabric(id: string, collection: string) {
  if (editingPetals && petalSamples) {
   if (id && fabricsById.get(id)?.group.name !== collection) return;
   setDraft(value => ({...value, petals: petalSamples.map((item,i) => {
    const next = i === petalIndex ? id : item.id;
    return next === value.fabric ? '' : next;
   })}));
   return;
  }
  if (externalCatalog && id && fabricsById.get(id)?.group.name !== collection) return;
  if (editingPiping) {
   if (!id || fabricsById.get(id)?.group.type === (leatherPiping ? 'Кожа' : 'Ткань')) {
    setDraft(value => ({...value, piping: id || undefined}));
   }
   return;
  }
  if (editingBolster && id && fabricsById.get(id)?.group.type !== 'Ткань') return;
  if (editingArmrests && id && !armrestUpholstery?.some(group => group.name === collection && group.samples.some(sample => sample.id === id))) return;
  setDraft(value => editingSecondaryUpholstery
   ? {...value, insert: id ? {collection, fabric: id} : undefined}
   : editedModule
   ? {...value, modules: value.modules.map(module => module.id === editedModule.id ? {...module, fabricId: id} : module)}
   : {...value, collection, fabric: id, petals: undefined, alfaLeatherCleared: undefined});
 }

 function chooseTableFinish(code: string) {
  const choice = tableFinishOptions.find(finish => finish.id === code);
  if (!choice) return;
  setDraft(value => ({...value, modules: value.modules.map(module => module.id === editedModuleId
   ? {...module, code, fabricId: choice.upholstered ? module.fabricId : undefined}
   : module)}));
 }

 function editModule(id: string) {
  if (composition?.layout.modules.some(item => item.id === id && item.module.sideArm)) return;
  const module = parts.find(part => part.id === id);
  if (!module?.tableFinish) setSelected(undefined);
  setEditedModuleId(id);
  setPanel(module?.tableFinish ? 'tableFinish' : 'fabric');
 }

 function selectSceneModule(id?: string, surface?: ModularSofaSelectedSurface) {
  setSelected(id);
  if (!id) return;
  if (surface) {
   setEditedModuleId(id);
   setArmrestTab(surface === 'armrest-cover' ? 'leather' : 'ceramic');
   setPanel('armrest');
   sidebarPanel.current?.scrollTo({top: 0});
  } else if (parts.some(part => part.id === id && part.tableFinish
   && (part.tableFinish.upholstered || product?.id === 'kyoto-modular-sofa' || part.geometry.id === 'table'))) {
   editModule(id);
   sidebarPanel.current?.scrollTo({top: 0});
  } else if (panel === 'armrest' && id !== editedModuleId) {
   setEditedModuleId(undefined);
   setPanel('geometry');
  }
 }

 function chooseArmrestFinish(choice: ModularSofaArmrestFinish) {
  if ('ceramicId' in choice && !saloniDaVinciCeramics.some(sample => sample.id === choice.ceramicId)) return;
  if (choice.leatherId && fabricsById.get(choice.leatherId)?.group.type !== 'Кожа') return;
  setDraft(value => ({...value, modules: value.modules.map(module => {
   if (module.id !== editedModuleId) return module;
   const articles = saloniDaVinciArmrest(module.code);
   if (!articles) return choice.ceramicId && moduleCatalog?.some(item => item.code === module.code && item.geometry?.ceramicArmrest)
    ? {...module, armrest: {...module.armrest, ceramicId: choice.ceramicId}} : module;
   const code = 'leatherId' in choice ? choice.leatherId ? articles.patchwork : articles.standard : module.code;
   return {...module, code, armrest: {...module.armrest, ...choice}};
  })}));
 }

 function changeAlfaConfiguration({variant, headboard: nextHeadboard, selectPanel}: AlfaConfigurationChange) {
  if (variant && variant !== geometry?.id) resetScene(true);
  else if (nextHeadboard && geometry && (nextHeadboard.panels !== headboard.panels || nextHeadboard.twin !== headboard.twin)) {
   setSelected(selectPanel === undefined ? undefined : alfaBedLayout(geometry, nextHeadboard, false).panels[selectPanel]?.id);
  }
  setDraft(previous => clearUnavailableAlfaLeather({
   ...previous, geometry: variant ?? previous.geometry, headboard: nextHeadboard ?? previous.headboard,
  }, product));
 }

 function changeAtlantaHeadboard(next: AtlantaHeadboard, selectedIndex?: number) {
  if (geometry && next.row !== atlantaHeadboard.row) {
   setSelected(selectedIndex === undefined ? undefined : atlantaBedLayout(geometry, next).headboardRow[selectedIndex]?.id);
  }
  setDraft(previous => ({...previous, atlantaHeadboard: next}));
 }

 function selectHeadboardPanel(index?: number) {
  setSelected(index === undefined ? undefined : headboardRow?.[index]?.id);
 }

 function moveHeadboardPanel(from: number, to: number) {
  if (from === to) return;
  if (atlantaLayout) {
   const row = [...atlantaHeadboard.row];
   if (!row[from] || !row[to] || row[from] === 'center') return;
   const [moved] = row.splice(from, 1);
   row.splice(to, 0, moved);
   changeAtlantaHeadboard({...atlantaHeadboard, row}, to);
   return;
  }
  if (!activeAlfaLayout) return;
  const panels = [...activeAlfaLayout.panelIds];
  if (!panels[from] || !panels[to]) return;
  const [moved] = panels.splice(from, 1);
  panels.splice(to, 0, moved);
  changeAlfaConfiguration({headboard: {...headboard, panels}, selectPanel: to});
 }

 function selectGeometry(id: string) {
  if (id === geometry?.id) return;
  const next = product?.variants.find(item => item.id === id);
  if (!next) return;
  resetScene(Boolean(bedLayout));
  setDraft(value => ({
   ...value, geometry: id,
   ...(product?.id === 'gio-multilove-sofa' ? {petals: undefined} : {}),
   ...((next.bedSize || type === 'pouf') && !next.leatherArticle && upholstery?.type === 'Кожа' ? {collection:'', fabric:''} : {}),
  }));
 }

 async function photograph() {
  if (!capture.current || !ready || !dimensions) throw Error('Дождитесь загрузки 3D-модели.');
  return capture.current([dimensions[0] / 1000, dimensions[1] / 1000, dimensions[2] / 1000], 1);
 }

 async function openOrder() {
  setOpening(true);
  setError('');
  try {
   const construction = bedLayout ? [configuration, ...bedLayout.panels.filter(part => !part.bedNightstand)
    .map(part => t(part.geometry.label ?? 'Изголовье')), ...bedsideDescriptions.values()].join(' + ')
   : composition?.layout.modules.map((item, index) => {
    const {tableFinish: choice, armrest} = parts[index] ?? {};
    if (choice && choice.priceOnRequest) return `${t(item.module.label)} · ${t(choice.label)}`;
    return [choice?.baseArticle ?? item.code, choice?.baseArticle && choice.label, armrest?.ceramic.label, armrest?.leather?.label].filter(Boolean).join(' · ');
   }).join(' + ') ?? configuration;
   setOrder({photo: (await photograph()).view, product: {
    name: title, brand: factoryName, dimensions: sizeLabel, finish, article, articleLabel: `Артикул ${factoryName}`,
    construction, price: quoteLabel,
   }});
  } catch (cause) {
   setError(cause instanceof Error ? cause.message : 'Не удалось открыть форму заказа.');
  } finally {
   setOpening(false);
  }
 }

 async function prepareSpecification(): Promise<CabinetSpecification> {
  if (!size) throw Error('Дождитесь загрузки 3D-модели.');
  const moduleFinishes = (label: string, partGeometry?: SaloniGeometry) => [
   ...(label ? [{surface: 'Обивка', material: label}] : []),
   ...(insertLabel && (!hasBolsterUpholstery || partGeometry?.bolsterUpholstery)
    ? [{surface: t(insertSurfaceLabel), material: insertLabel}] : []),
   ...(partGeometry?.piping && pipingLabel ? [{surface: t(pipingLabelText), material: pipingLabel}] : []),
   ...(support ? [{surface: ringFinish ? 'Корпус / вставка' : aura ? t('Шпон изголовья и каркаса') : product?.baseFinishSurface === 'frame' ? 'Каркас' : 'Опора', material: supportDescription ?? support.name}] : []),
   ...(castFinish ? [{surface: 'Литые опоры', material: castFinish.name}] : []),
  ];
  const modules = bedLayout ? [...bedLayout.beds, ...bedLayout.panels.filter(part => !part.bedNightstand), ...bedNightstandParts].map((part, index) => {
   const [width, height, depth] = part.geometry.dimensions;
   const bedsideDescription = bedsideDescriptions.get(part.id);
   if (bedsideDescription) return {
    article: part.geometry.article ?? part.geometry.priceReferenceArticle ?? '—',
    type: bedsideDescription,
    size: {width, height, depth},
    finishes: part.nightstandFinishes ? Object.entries(part.nightstandFinishes).map(([surface, item]) => ({
     surface: t(({body: 'Корпус', front: 'Фасад', top: 'Столешница', feet: 'Ножки', plinth: 'Основание'})[surface as keyof typeof part.nightstandFinishes]),
     material: item.label,
    })) : part.fixedWoodFinish ? [{surface: t('Отделка тумбы'), material: part.fixedWoodFinish.label}] : [],
   };
   const wood = part.fixedWoodFinish ?? (atlantaLayout && index === 0 ? atlantaLayout.parts[1]?.fixedWoodFinish : undefined);
   return {
    article: (index < bedLayout.beds.length ? article : part.geometry.article) ?? '—',
    type: index < bedLayout.beds.length ? t(geometryLabel(part.geometry)) : t(part.geometry.label ?? 'Изголовье'),
    size: {width, height, depth},
    finishes: [
     ...(!wood || atlantaLayout ? moduleFinishes(fabricLabel) : []),
     ...(wood ? [{surface:t(roma ? 'Отделка тумбы' : aura ? 'Отделка ящика' : 'Отделка изголовья'), material:wood.label}] : []),
    ],
   };
  }) : composition?.layout.modules.map((item, index) => {
   const fabric = moduleFabric(item.code, item.fabricId);
   const {tableFinish: choice, armrest} = parts[index] ?? {};
   const surface = choice ?? saloniWoodModuleFinishes.get(item.code);
   const finishes = item.module.sideArm === 'steel' ? [{surface: 'Подлокотник', material: 'Стальной профиль'}]
    : !surface || choice?.upholstered
    ? moduleFinishes(fabric ? `${fabric.group.name} · ${fabric.sample.label}` : saloniLeatherModuleArticles.has(item.code) ? t('Кожа') : fabricLabel,
     parts[index]?.geometry)
    : [];
   if (surface) finishes.push({surface: t('Отделка столика'), material: t(surface.label)});
   if (armrest) {
    finishes.push({surface: t('Керамика подлокотника'), material: armrest.ceramic.label});
    if (armrest.leather) finishes.push({surface: t('Обивка подлокотника'), material: armrest.leather.label});
   }
   const nominal = product?.id === 'gio-multilove-sofa' ? moduleCatalog?.find(m => m.code === item.code)?.factoryFootprint : undefined;
   const moduleSize = nominal ? {width: nominal[0], depth: nominal[1] ?? item.module.depth, height: item.module.height} : item.module;
   return {article: choice && choice.priceOnRequest ? '—' : choice?.baseArticle ?? item.code, type: item.module.label, size: moduleSize, finishes};
  }) ?? [{article: article ?? '—', type: configuration, size, finishes: diningDetails ?? moduleFinishes(fabricLabel, geometry)}];
  return {scope, fingerprint, createdAt: Date.now(), name: title, factory, factoryName, size, modules,
   price: (cents !== undefined && cabinetRubles(cents, rate)) || quoteLabel, priceInCents: cents, photos: await photograph()};
 }

 return <dialog ref={dialog} className="rd-furniture-surface-editor rd-cabinet-editor rd-calia-editor rd-table-editor"
  aria-label={t('Конфигуратор мебели') + ' ' + factoryName} onCancel={event => event.preventDefault()}>
  <FurnitureConfiguratorHeader factory={factory} productType={productGroup(type)} onProductTypeChange={changeType}
   saveAction={<button type="button" disabled={!ready} onClick={save}>{t(saved ? 'Сохранено' : 'Сохранить')}</button>}
   inMyRoom={{ready, capture: async () => ({name: title, image: (await photograph()).view, size: size!,
    description: [configuration, finish].filter(Boolean).join(' · ')})}}>
   <button type="button" onClick={() => window.top?.location.assign(giovannetti ? '/catalog/brands/giovannetti' : mega || vankov ? '/' : '/catalog/brands/saloni')}>{t('Назад в каталог')}</button>
   <CabinetFavorites items={specification.items} rate={rate} busy={specification.busy} onRemove={specification.remove}
    printCount={specification.savedProposalCount} onPrint={() => void specification.print()}/>
  </FurnitureConfiguratorHeader>
  <div className="rd-cabinet-workspace">
   <aside className="rd-cabinet-sidebar">
    <nav className="rd-cabinet-tabs" aria-label={t('Конфигуратор мебели') + ' ' + factoryName}>
     {tabs.filter(([id]) => id !== 'fabric' || type !== 'nightstand' && !dining && (!giovannetti && type !== 'chair' || availableUpholstery.length > 0))
      .map(([id, label]) => <button key={id} type="button" aria-pressed={panel === id || (id === 'geometry' &&
       (panel === 'tableFinish' || panel === 'armrest' || panel === 'bedNightstandList' || panel === 'bedNightstandOptions'))}
      onClick={() => {
       setPanel(id);
       setPetalIndex(undefined);
       setEditedModuleId(undefined);
       setEditedNightstandSide(undefined);
       if (selectedNightstandSide) setSelected(undefined);
      }}>{t(label)}</button>)}
    </nav>
    <div ref={sidebarPanel} className={`rd-cabinet-panel rd-calia-panel${moduleCatalog && panel === 'geometry' ? ' rd-calia-modular-panel' : ''}`}>
     {error && <p role="alert">{t(error)}</p>}
     {panel === 'model' && <section>
      <h3>{t(!vankov && productGroup(type) === 'bed' ? 'Спальни' : productLabels.plural)}</h3>
      <FurnitureModelPicker key={productGroup(type)} flat={vankov && type === 'sofa'} collections={modelGroups} selected={product?.id ?? ''} onSelect={id => {
       if (id !== product?.id) selectModel(id);
      }} models={models.filter(item => productGroup(item.type) === productGroup(type)).map(item => ({
       id: item.id, label: item.name, preview: modelPreview(factory,item.id),
       collection: item.type === 'pouf' ? (item.id.endsWith('-bench') ? 'Банкетки' : 'Пуфы')
        : item.collection ?? (item.id in moduleLibraries ? 'Модульные диваны' : productTypeLabels[item.type].plural),
      }))}/>
     </section>}
     {panel === 'geometry' && product && geometry && activeAlfaLayout && <SaloniAlfaBedPanel
      variant={geometry} variants={product.variants} layout={activeAlfaLayout} draft={headboard} bedActions={bedActions}
      materialType={upholstery?.type === 'Кожа' ? 'Кожа' : 'Ткань'}
      materialLabel={sample?.label ?? upholstery?.name} leatherCleared={draft.alfaLeatherCleared}
      selectedPanel={selectedHeadboardPanel >= 0 ? selectedHeadboardPanel : undefined}
      onSelectPanel={selectHeadboardPanel} onMovePanel={moveHeadboardPanel} onChange={changeAlfaConfiguration}/>}
     {panel === 'geometry' && product && geometry && atlantaLayout && <SaloniAtlantaBedPanel
      name={product.name} variant={geometry} variants={product.variants} layout={atlantaLayout} draft={atlantaHeadboard} bedActions={bedActions} onVariant={selectGeometry}
      selectedPanel={selectedHeadboardPanel >= 0 ? selectedHeadboardPanel : undefined}
      onSelectPanel={selectHeadboardPanel} onMovePanel={moveHeadboardPanel} onHeadboard={changeAtlantaHeadboard}/>}
     {panel === 'geometry' && product && geometry && regularBedLayout && <SaloniRegularBedPanel
      name={product.name} variant={geometry} variants={product.variants} onVariant={selectGeometry}
      bedActions={bedActions}>
      {aura && <SaloniAuraBedOptions drawers={draft.auraDrawers} onSelect={(side, finish) =>
       setDraft(value => ({...value, auraDrawers: {...value.auraDrawers, [side]: finish}}))}/>}
      {!aura && finishes.length > 0 && <FurnitureBaseFinishPicker current={finishOption} options={finishes}
       onSelect={id => setDraft(value => ({...value, support: id}))}/>}
      {productHref && <a className="rd-calia-link" href={productHref} target="_top">{t('Карточка товара')}</a>}
     </SaloniRegularBedPanel>}
     {bedLayout && panel === 'bedNightstandList' && <BedNightstandPicker roma={roma} onPick={addBedNightstand}
      onBack={() => openBedPanel('geometry')}/>}
     {bedLayout && panel === 'bedNightstandOptions' && editedNightstandSide && <div>
      {editedNightstandModel && editedNightstandVariant
       ? <SaloniNightstandPanel model={editedNightstandModel} variant={editedNightstandVariant}
        heading={bedNightstandSideLabels[editedNightstandSide]} onSelect={changeBedNightstand}/>
       : <section>
        <p className="rd-cabinet-model-code">{mega ? `${t('Тумба')} ${saloniModelName('roma-nightstand', 'Roma', true)}` : t('Штатная тумба Roma')}</p>
        <h3>{t(bedNightstandSideLabels[editedNightstandSide])}</h3>
        <p>{t('Отделка тумбы')} · Aral</p>
       </section>}
      <button type="button" className="rd-saloni-bed-linen" onClick={() => removeBedNightstand(editedNightstandSide)}>
       {t('Удалить тумбу')}
      </button>
      <button type="button" className="rd-saloni-bed-linen" onClick={() => openBedPanel('geometry')}>
       {t('К комплектации кровати')}
      </button>
     </div>}
     {panel === 'geometry' && nightstand && nightstandSelection && <SaloniNightstandPanel
      model={nightstand} variant={nightstandSelection.variant} onSelect={selectGeometry}/>}
     {panel === 'geometry' && dining && diningVariant && <SaloniDiningPanel model={dining} name={product?.name ?? dining.name} variant={diningVariant} ceramics={diningCeramics}
      onSelect={id => setDraft(value => ({...value, geometry: id}))}/>}
     {!dining && !nightstand && !bedLayout && (panel === 'geometry' || panel === 'tableFinish' && !tableFinish) && <section>
      {vankov && product && 'supportLabel' in product && product.supportLabel && <p>{product.supportLabel}</p>}
      {vankov && product && 'connectors' in product && !!product.connectors?.length && <p>
       {t('Соединение модулей')} · {product.connectors.join(', ')}
      </p>}
      {moduleCards && product?.id === 'gio-bubba-sofa' && <p>{t('Подлокотники и дополнительные опоры без доплаты.')}</p>}
      {moduleCards ? <FurnitureModuleCards label={product?.name ?? ''} moduleCount={draft.modules.length} prices={modulePrices}
       modules={moduleCards} onAdd={addModule} message={definition?.modules.length ? undefined : '3D-секции пока не готовы'}/>
       : null}
      {!definition && <>
        <p className="rd-cabinet-model-code">{product?.name}</p>
        <h3>{t(sleepingArea ? 'Спальное место' : 'Комплектация')}</h3>
        {type !== 'sofa' && <div className="rd-table-model-list">
         {(sleepingArea ? product?.variants.toSorted((a, b) => (a.sleepingArea?.[0] ?? 0) - (b.sleepingArea?.[0] ?? 0))
          : product?.variants)?.map(item => <button type="button" key={item.id} aria-pressed={geometry?.id === item.id}
          onClick={() => selectGeometry(item.id)}>{t(item.label ?? 'Стандартная комплектация')}</button>)}
        </div>}
        {type === 'sofa' && geometry && (product?.variants.length ?? 0) > 1 &&
         <div className="rd-cabinet-finish-field rd-calia-field">
          <span>{t('Версия')}</span><CabinetSelect label="Версия" value={geometry.id}
           options={product!.variants.map(item => ({value: item.id, label: geometryLabel(item)}))} onChange={selectGeometry}/>
         </div>}
        <p>{sizeLabel}</p>
        {article && <p>{t('Артикул')} {article}</p>}
       </>}
      {finishes.length > 0 && <FurnitureBaseFinishPicker label={ringFinish ? 'Корпус / вставка' : jetsons ? 'Корпус и основание' : product?.id === 'gio-gabbiano-sofa' ? 'Полозья · бук' : giovannetti ? 'Отделка основания' : vankov && type === 'chair' ? 'Опоры' : vankov && product?.id === 'snow' ? 'Отделка основания' : product?.baseFinishSurface === 'frame' ? 'Цвет каркаса' : undefined}
       current={finishOption} options={finishes}
       onSelect={id => setDraft(value => ({...value, support: id}))}/>}
      {jetsons && <p>Другие цвета доступны по индивидуальному запросу.</p>}
      {vankov && type === 'chair' && support?.id.startsWith('ral-') && <p>Стоимость окраски рассчитана для одного стула. При заказе до 12 стульев в одном цвете общую доплату за партию уточнит менеджер.</p>}
      {castOptions && castOptions.length > 0 && <FurnitureBaseFinishPicker label="Цвет литых опор"
       current={castOptions.find(item => item.id === castFinish?.id)} options={castOptions}
       onSelect={id => setDraft(value => ({...value, castingFinish: id}))}/>}
      {support && !supports && <p>{t('Цвет сохранён. Геометрия опоры уточняется.')}</p>}
      {productHref && <a className="rd-calia-link" href={productHref} target="_top">{t('Карточка товара')}</a>}
     </section>}
     {panel === 'tableFinish' && tableFinish && <section>
      <p className="rd-cabinet-model-code">{product?.name}</p>
      <h3>{t('Модуль со столиком')}</h3>
      <FurnitureBaseFinishPicker label="Отделка столика" initiallyOpen current={tableFinish}
       options={tableFinishOptions.map(option => ({...option, colorSample: option.image ? undefined : option.color,
        onRequest: option.priceOnRequest}))} onSelect={chooseTableFinish}/>
      {tableFinish.upholstered && (!editingLeather || defaultLeather) && <div className="rd-table-material-types">
       <button type="button" onClick={() => setPanel('fabric')}>{t('Обивка модуля')}</button>
      </div>}
     </section>}
     {panel === 'armrest' && editedArmrest && <section>
      <p className="rd-cabinet-model-code">{product?.name}</p>
      <h3>{t('Отделка подлокотника')}</h3>
      {saloniDaVinciArmrest(editedModule?.code) && <div className="rd-table-material-types rd-puella-material-types" role="group" aria-label={t('Отделка подлокотника')}>
       {armrestTabs.map(([id, label]) => <button key={id} type="button" aria-pressed={armrestTab === id}
        onClick={() => setArmrestTab(id)}>{t(label)}</button>)}
      </div>}
      {armrestTab === 'ceramic' ? <FurnitureBaseFinishPicker label="Керамика подлокотника" initiallyOpen
       current={editedArmrest.ceramic} options={saloniDaVinciCeramics} onSelect={ceramicId => chooseArmrestFinish({ceramicId})}/>
       : <>
        <button type="button" className="rd-calia-use-default-fabric" aria-pressed={!editedArmrest.leather}
         onClick={() => chooseArmrestFinish({leatherId: undefined})}>{t('Использовать обивку модуля')}</button>
        <FurnitureUpholsteryPicker key={editedModuleId} current={editedArmrest.leather}
         collections={fabricOptions} categories={categories} materialKind="leather"
         onSelect={leatherId => chooseArmrestFinish({leatherId})}/>
       </>}
     </section>}
     {panel === 'fabric' && <section>
      <p className="rd-cabinet-model-code">{product?.name}</p>
      <h3>{t(editingPetals ? zones?.[petalIndex] ?? 'Обивка лепестка' : anemone ? 'Обивка всего кресла' : editedModule ? 'Обивка модуля' : definition && !showUpholsterySurfaces ? 'Обивка всех модулей' : 'Обивка')}</h3>
      {showUpholsterySurfaces && <div className={`rd-table-material-types rd-puella-material-types${armrestUpholstery ? ' rd-saloni-armrest-surfaces' : ''}`}
       role="group" aria-label={t('Материал обивки')}>
       {upholsterySurfaceTabs.filter(([surface]) => ({sofa: true, piping: geometry?.piping, bolster: hasBolsterUpholstery, armrests: armrestUpholstery})[surface])
        .map(([surface, label]) => <button key={surface} type="button"
         aria-pressed={upholsterySurface === surface} onClick={() => setUpholsterySurface(surface)}>{
          t(leatherPiping && surface === 'sofa' ? 'Обивка сиденья' : surface === 'piping' ? pipingLabelText : label)
         }</button>)}
      </div>}
      {activeUpholsteryTab && <div className="rd-table-material-types rd-puella-material-types"
       role="group" aria-label={t('Материал обивки')}>
       {upholsteryTabs.filter(tab => !poufPatchworkArticle || tab.kind === 'fabric')
        .map(tab => <button key={tab.label} type="button" aria-pressed={activeUpholsteryTab === tab}
         onClick={() => setUpholsteryTab(tab)}>{t(poufPatchworkArticle ? tab.insert ? 'Основание' : 'Сиденье' : tab.label)}</button>)}
      </div>}
      {activeUpholsteryTab && <p className="rd-puella-current">{t(editingInsert ? insertSurfaceLabel : poufPatchworkArticle ? 'Обивка сиденья' : 'Основная обивка')}</p>}
      {poufPatchworkArticle && editingInsert && <button type="button" className="rd-calia-use-default-fabric"
       aria-pressed={!insertSample} onClick={() => chooseFabric('', '')}>{t('В цвет сиденья')}</button>}
      {editingPiping && <button type="button" className="rd-calia-use-default-fabric" aria-pressed={!piping}
       onClick={() => chooseFabric('', '')}>{t(leatherPiping ? 'Стандартный цвет канта' : 'Кант в цвет обивки')}</button>}
      {(editingBolster || editingArmrests) && <button type="button" className={`rd-calia-use-default-fabric${editingArmrests ? ' rd-saloni-armrest-reset' : ''}`} aria-pressed={!insertSample}
       onClick={() => chooseFabric('', '')}>{t('В цвет обивки дивана')}</button>}
      {editedModule?.fabricId && <button type="button" className="rd-calia-use-default-fabric"
       onClick={() => chooseFabric('', '')}>{t('Использовать общую обивку')}</button>}
      {alfa && upholstery && <button type="button" className="rd-calia-use-default-fabric"
       onClick={() => chooseFabric('', '')}>{t('Сбросить обивку')}</button>}
      {(editingLeather ? fabricOptions.some(option => option.kind === 'leather') : fabricOptions.length > 0) ? <FurnitureUpholsteryPicker key={editingPetals ? 'petal-' + petalIndex : editedModule?.id ?? (showUpholsterySurfaces ? upholsterySurface : 'all')}
       current={current && {...current, collection: currentGroup?.name, kind: currentGroup?.type === 'Кожа' ? 'leather' : 'fabric'}}
       collections={fabricOptions} categories={categories} showPriceCategories={!product?.flatUpholsteryPrice}
       emptyLabel={editingPiping ? (leatherPiping ? 'Выберите кожу для канта' : 'Выберите ткань для канта') : editingBolster ? 'Выберите ткань для валика' : undefined}
       materialKind={editingPiping ? (leatherPiping ? 'leather' : 'fabric') : editingBolster || (armrestUpholstery && !editingArmrests) ? 'fabric' : editingLeather ? 'leather' : activeUpholsteryTab?.kind} onSelect={chooseFabric}/>
       : <p>{t('Список обивок уточняется у фабрики.')}</p>}
     </section>}
    </div>
   </aside>
   <div className="rd-cabinet-viewport" ref={viewport} tabIndex={bedLayout ? -1 : undefined}>
    <FurnitureViewTools product={productLabels.tool} showDimensions={showDimensions}
     canMeasure={ready} onMeasure={() => setShowDimensions(value => !value)}
     selected={Boolean(favorite)} canFavorite={Boolean(specification.items && ready && !specification.busy)}
     onFavorite={() => void specification.toggle(favorite, prepareSpecification)} count={specification.items?.length ?? 0}/>
    {showDimensions && size && ready && <div className="rd-calia-measurements" tabIndex={0} role="region" aria-label={t('Размеры')}>
     <table><caption>{t('Размеры')}</caption><tbody>
      <tr><th scope="row">{t('Ширина')}</th><td>{Math.round(size.width)} {t('мм')}</td></tr>
      <tr><th scope="row">{t('Глубина')}</th><td>{Math.round(size.depth)} {t('мм')}</td></tr>
      <tr><th scope="row">{t('Высота')}</th><td>{Math.round(size.height)} {t('мм')}</td></tr>
      {(type === 'sofa' || (type === 'chair' && seatHeight)) &&
       <tr><th scope="row">{t('Высота посадки')}</th><td>{seatHeight ? `${Math.round(seatHeight)} ${t('мм')}` : '—'}</td></tr>}
      {bedLayout && <tr><th scope="row">{t('Спальное место')}</th><td>{bedLayout.twin ? '2 × ' : ''}{bedLayout.bedWidth / 10} × {bedLayout.length / 10} {t('см')}</td></tr>}
      {sleepingArea && <tr><th scope="row">{t('Спальное место')}</th><td>{sleepingArea.join(' × ')} {t('мм')}</td></tr>}
      {type === 'sofa' && <>
       <tr><th scope="row">{t('Глубина посадки')}</th><td>{seatDepth ? `${seatDepth} ${t('мм')}` : '—'}</td></tr>
       <tr><th scope="row">{t('Ширина подлокотника')}</th><td>{armrestWidth ? `${armrestWidth} ${t('мм')}` : armless ? t('Без подлокотников') : '—'}</td></tr>
      </>}
     </tbody></table>
     <small>{t('≈ по 3D-модели')}</small>
    </div>}
    {parts.length > 0 && dimensions && <SaloniScene key={`${product?.id}:${retry}`} parts={parts}
     dimensions={anfibio && geometry ? [geometry.dimensions[0], 700, geometry.dimensions[2] * 2] : otherExtension ? [Math.max(dimensions[0], otherExtension.dimensions[0]), dimensions[1], dimensions[2]] : dimensions}
     fabric={sample} pipingFabric={piping?.sample} insertFabric={insertSample} insertLeather={insertGroup?.type === 'Кожа'}
     support={supportAppearance} metal={support?.kind === 'metal'} castSupport={castAppearance}
     onReady={markReady} onError={markFailed} capture={capture} ready={modelReady}
     onExtensionSettled={setExtensionSettled} swivelAngle={geometry?.swivelPivot ? swivelAngle : undefined}
     extensionAction={reversible && modelReady && !failed
      ? <FurnitureMotionButton label={anfibio ? (extensionOpen ? 'Сложить диван' : 'Разложить диван') : extensionOpen ? 'Перевернуть обратно' : 'Перевернуть на спинку'}
         raised={Boolean(extensionOpen)} onToggle={() => {
          setExtensionSettled(undefined);
          setDraft(previous => ({...previous, flipped: !previous.flipped}));
         }}/>
      : geometry?.swivelPivot && modelReady && !failed
      ? <button type="button" className="rd-cabinet-ruler" title={t('Повернуть кресло')} aria-label={t('Повернуть кресло')}
         onPointerDown={event => event.stopPropagation()} onClick={() => setSwivelAngle(angle => angle + Math.PI / 2)}>
         <span aria-hidden="true">↻</span>
        </button>
      : otherExtension && modelReady && !failed && (type === 'console'
      ? <FurnitureMotionButton label={t(extensionOpen ? 'Сложить консоль' : 'Разложить консоль')}
       raised={Boolean(extensionOpen)} onToggle={toggleExtension}/>
      : <button type="button" className="rd-cabinet-ruler"
       title={t(extensionOpen ? 'Сложить стол' : 'Разложить стол')}
       aria-label={t(extensionOpen ? 'Сложить стол' : 'Разложить стол')}
       onPointerDown={event => event.stopPropagation()} onClick={toggleExtension}>
       <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={extensionOpen ? 'M3 12h7m-3-3 3 3-3 3m14-3h-7m3-3-3 3 3 3' : 'M10 12H3m3-3-3 3 3 3m8-3h7m-3-3 3 3-3 3'}/>
       </svg>
      </button>)}
     interaction={definition && composition ? {sofa: definition, layout: composition.layout, selected,
      onSelect: selectSceneModule, onPlace: placeModule} : undefined}
     headboardInteraction={headboardRow ? {
      panels: headboardRow, selected, fixedPanelId: atlantaLayout?.center.id, attachments: atlantaLayout?.attachments,
      onSelect: id => {
       if (!id && selectedNightstandSide) return;
       setSelected(id);
       if (id) {
        setPanel(value => value === 'bedNightstandOptions' ? 'geometry' : value);
        viewport.current?.focus({preventScroll:true});
       }
      },
      onMove: (from, to) => {
       moveHeadboardPanel(from, to);
       viewport.current?.focus({preventScroll:true});
      },
      onRemove: removeHeadboardPanel,
     } : undefined}
     bedNightstandInteraction={bedNightstandParts.length ? {
      selected: selectedNightstandSide ? selected : undefined,
      onSelect: side => selectBedNightstand(side, true),
      onDeselect: () => setSelected(undefined),
      onRemove: removeBedNightstand,
     } : undefined}
     onRemove={removeModule} onEditModule={editModule}/>}
    {!parts.length && nightstandPhoto && <img className="rd-saloni-product-photo" src={nightstandPhoto} alt={title}/>}
    {!parts.length && <p className={nightstandPhoto ? 'rd-saloni-product-photo-note' : 'rd-calia-loading'} role="status">
     {t(nightstand ? 'Показано фото модели. 3D для этой комплектации уточняется.' : definition?.modules.length ? 'Выберите модуль в комплектации' : '3D-секции пока не готовы')}
    </p>}
    {parts.length > 0 && !modelReady && !failed && <p className="rd-calia-loading" role="status">{t('Загружаем 3D-модель…')}</p>}
    {failed && <div className="rd-calia-loading" role="alert">
     <p>{t('Не удалось загрузить 3D-модель.')}</p>
     <button type="button" onClick={() => { resetScene(); setRetry(value => value + 1); }}>{t('Повторить')}</button>
    </div>}
    <CabinetPriceFooter price={price} rate={rate} opening={opening} disabled={!ready} onOrder={() => void openOrder()}
     estimateNote={anemone && mixedCategories ? t('Предварительная цена по категории P1') : vankov ? t('Ориентировочно по составу 3D-модели и прайсу фабрики') : undefined}/>
   </div>
  </div>
  {order && <CabinetOrder product={order.product} photo={order.photo} onClose={() => setOrder(undefined)}/>}
 </dialog>;
}
