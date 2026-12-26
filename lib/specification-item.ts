import {vankovCloudSofaName, vankovFurnitureFactory} from './planning-plan/furniture-configurator-factories.ts';

export type Finish = {material: string; article?: string};
export type ModuleFinish = Finish & {surface: string};

export const catalogSpecificationScope='catalog';
export const saloniSpecificationScope='saloni-furniture';

export type CabinetSpecification = {
  scope: string;
  fingerprint: string;
  catalogDetail?: { dimensions: string; finish: string; unit?: string };
  createdAt: number;
  name: string;
  factory?: string;
  factoryName?: string;
  size: {width: number; height: number; depth: number};
  modules: {article: string; type: string; size: CabinetSpecification['size']; finishes?: ModuleFinish[]}[];
  support?: string;
  table?: {
    article?: string;
    shape?: {code:string;label:string};
    support?: {name:string;article:string};
    factoryCode?: string;
    finishes: ModuleFinish[];
  };
  price: string;
  priceInCents?: number;
  priceNote?: string;
  photos: {front: Blob; view: Blob};
};

export function withCurrentVankovNames<T extends Pick<CabinetSpecification, 'factory' | 'factoryName' | 'name'>>(item: T): T {
  if (item.factory !== vankovFurnitureFactory.value) return item;
  const factoryName = vankovFurnitureFactory.label;
  const name = item.name
    .replace(/^(Диван )?Саймон(?= · |$)/i, (_, prefix: string | undefined) => (prefix ?? '') + vankovCloudSofaName)
    .replace(/ · VANKOV$/i, ` · ${factoryName}`);
  return {...item, name, factoryName};
}

export function isCaliaSpecification(item:Pick<CabinetSpecification, "factory" | "fingerprint" | "name">):boolean {
  if (item.factory) return item.factory === 'calia-italia';
  // Favorites saved before the factory field was introduced already carry a model fingerprint.
  try {
    const fingerprint:unknown = JSON.parse(item.fingerprint);
    if (Array.isArray(fingerprint) && ['calia','calia-chair','calia-factory-sofa'].includes(fingerprint[0])) return true;
  } catch { /* Older records can have an opaque fingerprint. */ }
  return / · Calia Italia$/i.test(item.name);
}
