import 'server-only';

export const caliaConfiguratorHref = '/catalog/configurator/calia-italia';

export function isNorrConfiguratorHost(host: string | null) {
  const hostname = host?.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
  return hostname === 'configurator.norrmobler.ru' || hostname === 'configurator.normobler.ru';
}

export function caliaConfiguratorEnabled(host: string | null) {
  return !isNorrConfiguratorHost(host) && (
    process.env.ROOM_DESIGN_CALIA_CONFIGURATOR_ENABLED === '1'
    || (process.env.NODE_ENV !== 'production' && process.env.ROOM_DESIGN_CALIA_CONFIGURATOR_PREVIEW === '1')
  );
}
