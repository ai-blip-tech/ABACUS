import {bedNightstandPartId, bedNightstandSides, romaNightstandModel, type BedNightstands} from './saloni-bed-nightstands';
import type {SaloniGeometry, SaloniPart} from './saloni-configurator-scene';

export const saloniRomaBedId = 'roma-bedstead';

const aral = {label: 'Aral', color: '#4d3a2f', image: '/saloni-configurator/models/alfa-bedstead/aral.webp'};
const nightstandDimensions: SaloniGeometry['dimensions'] = [739, 1003, 514];
const nightstandInset = 100;
// The factory price list identifies the right unit. Both sides have the same confirmed price.
const rightNightstandArticle = '100000006467';

export function romaBedNightstandParts(geometry: SaloniGeometry, nightstands: BedNightstands): SaloniPart[] {
  return bedNightstandSides.flatMap(side => {
    const choice = nightstands[side];
    if (choice?.model !== romaNightstandModel) return [];
    const direction = side === 'left' ? -1 : 1;
    const id = bedNightstandPartId(side, choice);
    const x = direction * (geometry.dimensions[0] / 2 + nightstandDimensions[0] / 2 - nightstandInset) / 1000;
    const z = (nightstandDimensions[2] - geometry.dimensions[2]) / 2000;
    return [{
      id, offset: [x,z], rotationY: 0, fixedWoodFinish: aral, bedNightstand: side,
      geometry: {
        id, file: `/saloni-configurator/models/roma-bedstead/nightstand-${side}.glb`,
        article: side === 'right' ? rightNightstandArticle : undefined,
        priceReferenceArticle: side === 'left' ? rightNightstandArticle : undefined,
        label: side === 'left' ? 'Тумба Roma слева' : 'Тумба Roma справа', module: false, supports: false, dimensions: nightstandDimensions,
      },
    }];
  });
}
