import 'server-only';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {giovannettiFurnitureFactory} from './planning-plan/furniture-configurator-factories';

export function giovannettiConfiguratorEnabled(host: string | null) {
  const name = host?.trim().toLowerCase().replace(/:\d+$/, '');
  if (process.env.NODE_ENV === 'production') {
    return Boolean(process.env.ROOM_DESIGN_GIOVANNETTI_DATA_DIR)
      && (name === 'roomdesign.com.ru' || name === 'www.roomdesign.com.ru');
  }
  return process.env.NODE_ENV === 'development' && process.env.ROOM_DESIGN_GIOVANNETTI_PREVIEW === '1'
    && (name === '127.0.0.1' || name === 'localhost' || name === 'roomdesign.com.ru' || name === 'www.roomdesign.com.ru');
}
export function giovannettiProductType(type?: string | null) {
  return giovannettiFurnitureFactory.productTypes.find(item => item.value === type)?.value ?? 'sofa';
}
export const giovannettiAssetDirectory = () => process.env.ROOM_DESIGN_GIOVANNETTI_DATA_DIR
  ?? join(process.cwd(), 'data', 'giovannetti');
export const readGiovannettiCatalog = () => readFile(join(giovannettiAssetDirectory(), 'catalog.json'), 'utf8');
