import 'server-only';

import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';

const priceFiles = {
  armchairs: 'calia-armchair-prices.json',
  sofas: 'calia-sofa-prices.json',
  factorySofas: 'calia-factory-sofa-prices.json',
} as const;

type PriceTable = Record<string,Record<string,unknown>>;
type PriceGroup = keyof typeof priceFiles;
let productionPrices: Record<PriceGroup,PriceTable> | undefined;

export async function caliaConfiguratorPrices(group: PriceGroup): Promise<PriceTable | null> {
  const packed = process.env.ROOM_DESIGN_CALIA_CONFIGURATOR_PRICES;
  if (packed) {
    try {
      productionPrices ??= JSON.parse(gunzipSync(Buffer.from(packed, 'base64')).toString('utf8'));
      return productionPrices?.[group] ?? null;
    } catch {
      return null;
    }
  }

  const directory = process.env.ROOM_DESIGN_DATA_DIR || process.env.DATA_DIR || 'data';
  return readFile(resolve(directory,'storage',priceFiles[group]),'utf8')
    .then(source=>JSON.parse(source) as PriceTable).catch(()=>null);
}
