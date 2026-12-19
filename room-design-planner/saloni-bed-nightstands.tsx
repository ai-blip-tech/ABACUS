import {ModelPreviewButton,modelPreview} from './model-preview-button';
import {saloniModelName} from '../lib/saloni-mega-model-names';
import {saloniNightstands, saloniNightstandSelection} from './saloni-nightstands';
import {useFurnitureLanguage} from './furniture-language';
import type {SaloniGeometry, SaloniPart} from './saloni-configurator-scene';

export const bedNightstandSides = ['left', 'right'] as const;
export type BedNightstandSide = typeof bedNightstandSides[number];
export const bedNightstandSideLabels = {left: 'Слева', right: 'Справа'} as const;
export const romaNightstandModel = 'roma-nightstand';
export type BedNightstandChoice = {model: string; variant: string};
export type BedNightstands = Partial<Record<BedNightstandSide, BedNightstandChoice>>;

export function readBedNightstands(input: unknown, roma: boolean, legacy?: Partial<Record<BedNightstandSide, boolean>>): BedNightstands {
  const choices = input && typeof input === 'object' ? input as Record<string, unknown> : {};
  const result: BedNightstands = {};
  for (const side of bedNightstandSides) {
    const value = choices[side];
    if (value && typeof value === 'object' && 'model' in value && typeof value.model === 'string') {
      if (roma && value.model === romaNightstandModel) {
        result[side] = {model: romaNightstandModel, variant: ''};
      } else {
        const model = saloniNightstands.get(value.model);
        const variant = model?.variants.find(item => 'variant' in value && item.id === value.variant) ?? model?.variants[0];
        if (variant?.file) result[side] = {model: value.model, variant: variant.id};
      }
    } else if (roma && legacy?.[side] === true) {
      result[side] = {model: romaNightstandModel, variant: ''};
    }
  }
  return result;
}

export function bedNightstandName(choice: BedNightstandChoice) {
  return choice.model === romaNightstandModel ? saloniModelName(romaNightstandModel, 'Roma', document.documentElement.dataset.saloniBrand === 'mega') : saloniNightstands.get(choice.model)?.name ?? '';
}

export function bedNightstandPartId(side: BedNightstandSide, choice: BedNightstandChoice) {
  return `bed-nightstand-${side}:${choice.model}:${choice.variant}`;
}

export function layoutBedNightstands(layout: {
  parts: SaloniPart[];
  beds: SaloniPart[];
  panels: SaloniPart[];
  dimensions: SaloniGeometry['dimensions'];
}, choices: BedNightstands) {
  const beds = layout.parts.filter(part => layout.beds.some(bed => bed.id === part.id));
  const leftEdge = Math.min(...beds.map(part => part.offset[0] - part.geometry.dimensions[0] / 2000));
  const rightEdge = Math.max(...beds.map(part => part.offset[0] + part.geometry.dimensions[0] / 2000));
  const headEdge = Math.min(...beds.map(part => part.offset[1] - part.geometry.dimensions[2] / 2000));
  const accessories = bedNightstandSides.flatMap(side => {
    const choice = choices[side];
    const model = choice && saloniNightstands.get(choice.model);
    if (!choice || !model) return [];
    const {variant, finishes} = saloniNightstandSelection(model, choice.variant);
    if (!variant.file) return [];
    const [width, , depth] = variant.dimensions;
    const direction = side === 'left' ? -1 : 1;
    const edge = side === 'left' ? leftEdge : rightEdge;
    const rear = headEdge + .14;
    const farEdge = layout.parts.reduce((furthest, part) => {
      if (beds.includes(part) || part.geometry.id === 'mattress') return furthest;
      const partDepth = part.geometry.dimensions[2] / 2000;
      if (part.offset[1] + partDepth <= rear || part.offset[1] - partDepth >= rear + depth / 1000) return furthest;
      return Math.max(furthest, direction * part.offset[0] + part.geometry.dimensions[0] / 2000);
    }, direction * edge);
    const part: SaloniPart = {
      id: bedNightstandPartId(side, choice), geometry: variant, nightstandFinishes: finishes, bedNightstand: side,
      offset: [direction * (farEdge + .025 + width / 2000), rear + depth / 2000], rotationY: 0,
    };
    return [part];
  });
  if (!accessories.length) return {parts: layout.parts, dimensions: layout.dimensions};
  const [width, height, depth] = layout.dimensions;
  const left = Math.min(-width / 2000, ...accessories.map(part => part.offset[0] - part.geometry.dimensions[0] / 2000));
  const right = Math.max(width / 2000, ...accessories.map(part => part.offset[0] + part.geometry.dimensions[0] / 2000));
  const center = (left + right) / 2;
  const parts = [...layout.parts, ...accessories].map(part => ({
    ...part, offset: [part.offset[0] - center, part.offset[1]] as const,
  }));
  const dimensions: SaloniGeometry['dimensions'] = [
    Math.round((right - left) * 1000), Math.max(height, ...accessories.map(part => part.geometry.dimensions[1])), depth,
  ];
  return {parts, dimensions};
}

export function BedNightstandPicker({roma, onPick, onBack}: {
  roma: boolean;
  onPick: (model: string) => void;
  onBack: () => void;
}) {
  const {t} = useFurnitureLanguage();
  return <section>
    <button type="button" className="rd-saloni-bed-nightstand-back" onClick={onBack}>{t('К комплектации кровати')}</button>
    <h3>{t('Прикроватные тумбы')}</h3>
    <div className="rd-table-model-list">
      {roma && <ModelPreviewButton preview={modelPreview('saloni','roma-nightstand')} type="button" onClick={() => onPick(romaNightstandModel)}>{document.documentElement.dataset.saloniBrand === 'mega'
        ? `${t('Тумба')} ${bedNightstandName({model: romaNightstandModel, variant: ''})}` : t('Штатная тумба Roma')}</ModelPreviewButton>}
      {[...saloniNightstands.values()].filter(model => model.variants.some(variant => variant.file)).map(model =>
        <ModelPreviewButton preview={modelPreview('saloni',model.id)} key={model.id} type="button" onClick={() => onPick(model.id)}>{model.name}</ModelPreviewButton>)}
    </div>
  </section>;
}
