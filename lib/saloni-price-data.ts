import 'server-only';

import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';

export type SaloniPriceEntry = {
  id: string;
  label: string;
  cents: number;
  article?: string;
  fabricPriced?: false;
  dimensions?: [number | null, number | null, number | null];
};

type SaloniPriceTables = {
  factory: Record<string, SaloniPriceEntry[]>;
  module: Record<string, Record<string, number>>;
};

let productionPrices: SaloniPriceTables | null | undefined;

export async function readSaloniPrices<Group extends keyof SaloniPriceTables>(group: Group): Promise<SaloniPriceTables[Group] | null> {
  const packed = process.env.ROOM_DESIGN_SALONI_PRICES;
  if (packed) {
    if (productionPrices === undefined) {
      try {
        productionPrices = JSON.parse(gunzipSync(Buffer.from(packed, 'base64')).toString('utf8'));
      } catch {
        productionPrices = null;
      }
    }
    return productionPrices?.[group] ?? null;
  }

  const storage = process.env.ROOM_DESIGN_DATA_DIR || process.env.DATA_DIR || 'data';
  return readFile(resolve(storage, 'storage', `saloni-${group}-prices.json`), 'utf8')
    .then(source => JSON.parse(source) as SaloniPriceTables[Group])
    .catch(() => null);
}
