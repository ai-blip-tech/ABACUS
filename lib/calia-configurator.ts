import 'server-only';
import { isNorrConfiguratorHost } from './configurator-account';

export { isNorrConfiguratorHost };

export const caliaConfiguratorHref = '/catalog/configurator/calia-italia';

export function caliaConfiguratorEnabled(host: string | null) {
  return !isNorrConfiguratorHost(host) && (
    process.env.ROOM_DESIGN_CALIA_CONFIGURATOR_ENABLED === '1'
    || (process.env.NODE_ENV !== 'production' && process.env.ROOM_DESIGN_CALIA_CONFIGURATOR_PREVIEW === '1')
  );
}
