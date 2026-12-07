export const roomDesignOrigin = 'https://roomdesign.com.ru';
export const norrConfiguratorOrigin = 'https://configurator.norrmobler.ru';
export const roomReadyMessage = 'room-design:in-my-room-ready';
export const roomTransferMessage = 'room-design:in-my-room-transfer';

export function configuratorReturnUrl(value) {
  const url = new URL(value, location.origin);
  const fromRoomDesign = url.origin === location.origin && url.pathname.startsWith('/catalog/configurator');
  const fromNorr = url.origin === norrConfiguratorOrigin &&
    (url.pathname === '/' || url.pathname.startsWith('/catalog/configurator/'));
  if (!fromRoomDesign && !fromNorr) throw Error('Open In My Room from a furniture configurator.');
  return url;
}
