import 'server-only';

import {saloniPreview, saloniPublished} from './saloni-brand';

export function saloniConfiguratorEnabled() {
  return saloniPublished() || saloniPreview();
}
