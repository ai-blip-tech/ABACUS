import type {SaloniPart} from './saloni-configurator-scene';

const bedsWithTuckedLinen = new Set(['bibendum-bedstead', 'eliot-bedstead', 'tonfo-bedstead']);

export function saloniBedPartsWithLinen(parts: readonly SaloniPart[], model?: string): SaloniPart[] {
  const tucked = model !== undefined && bedsWithTuckedLinen.has(model);
  return parts.flatMap(mattress => {
    if (mattress.geometry.id !== 'mattress') return [mattress];
    const [width, height, length] = mattress.geometry.dimensions;
    const type = width <= 1200 ? 'single' : 'double';
    const asset = tucked ? `inset-${type}.glb?v=2` : `${type}.glb?v=5`;
    const linen: SaloniPart = {
      ...mattress,
      id: `${mattress.id}-linen`,
      elevation: (mattress.elevation ?? 0) + height / 1000,
      geometry: {
        id: 'bed-linen',
        file: `/saloni-configurator/models/regular-bed-linen/${asset}`,
        dimensions: tucked ? [width, 410, length]
          : [Math.round(width * 1.35), 635, Math.round(length * 1.1)],
        module: false,
        supports: false,
      },
    };
    return tucked ? [linen] : [mattress, linen];
  });
}
