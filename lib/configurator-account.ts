import { isCabinetConfiguratorKind } from './planning-plan/cabinet-configurator-kinds.ts';
import { isTableConfiguratorKind } from './planning-plan/table-configurator-kinds.ts';

export function isNorrConfiguratorHost(host: string | null) {
  const hostname = host?.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
  return hostname === 'configurator.norrmobler.ru' || hostname === 'configurator.normobler.ru';
}

export function configuratorAccountReturnPath(value: string | null, norr: boolean) {
  if (!value?.startsWith('/') || value.startsWith('//') || /^[^?#]*\\/.test(value)) return null;

  const base = 'https://configurator.invalid';
  const url = new URL(value, base);
  if (url.origin !== base) return null;

  const kind = /^\/catalog\/configurator\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? null;
  if (
    (norr && url.pathname === '/') ||
    (!norr && (url.pathname === '/catalog/configurator' || kind === 'calia-italia')) ||
    isCabinetConfiguratorKind(kind) ||
    isTableConfiguratorKind(kind)
  ) {
    return url.pathname + url.search + url.hash;
  }
  return null;
}

export function accountInitial(firstName: string, lastName: string, email: string) {
  return Array.from(firstName.trim() || lastName.trim() || email.trim())[0]?.toLocaleUpperCase() || '?';
}
