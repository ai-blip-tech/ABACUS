import {saloniModelName} from '../lib/saloni-mega-model-names';
import {CabinetSelect} from './cabinet-select';
import {FurnitureBaseFinishPicker} from './calia-base-finish-picker';
import {useFurnitureLanguage} from './furniture-language';
import type {SaloniGeometry, SaloniSample} from './saloni-configurator-scene';
import catalog from './saloni-nightstands.json';

type Surface = 'body' | 'front' | 'top' | 'feet' | 'plinth';
export type NightstandFinish = Omit<SaloniSample, 'image'> & {image?: string; roughness: number; metalness?: number; textured?: boolean};
export type NightstandFinishes = Partial<Record<Surface, NightstandFinish>>;
type Option = {value: string; label: string; finish?: NightstandFinish};
type Field = {id: string; label: string; surface?: Surface; options: Option[]};
type Variant = SaloniGeometry & {choices: string[]; extraArticles?: string[]; photo?: string};
type Nightstand = {
  id: string;
  name: string;
  photo: string;
  fields: Field[];
  variants: Variant[];
};

const mega = document.documentElement.dataset.saloniBrand === 'mega';
const nightstandCatalog = (catalog as unknown as Nightstand[]).map(model => ({
  ...model, name: saloniModelName(model.id, model.name, mega),
}));
export const saloniNightstandModels = nightstandCatalog.map(model => ({
  ...model, type: 'nightstand' as const, upholstery: [], legs: [],
}));
export const saloniNightstands = new Map(nightstandCatalog.map(model => [model.id, model]));

export function saloniNightstandSelection(model: Nightstand, id: string) {
  const variant = model.variants.find(item => item.id === id) ?? model.variants[0];
  const selected = model.fields.map((field, index) => field.options.find(option => option.value === variant.choices[index]));
  const finishes: NightstandFinishes = {};
  for (const [index, field] of model.fields.entries()) {
    if (field.surface && selected[index]?.finish) finishes[field.surface] = selected[index].finish;
  }
  if (model.id === 'lazio-nightstand') finishes.front = finishes.body;
  if (model.id === 'shiny-nightstand' && variant.choices[0] === 'metal') finishes.top = finishes.body;
  return {variant, finishes, label: selected.flatMap(option => option && option.value !== '-' ? [option.label] : []).join(' · ')};
}

export function SaloniNightstandPanel({model, variant, onSelect, heading}: {
  model: Nightstand; variant: Variant; onSelect: (id: string) => void; heading?: string;
}) {
  const {t} = useFurnitureLanguage();
  return <section>
    <p className="rd-cabinet-model-code">{model.name}</p>
    <h3>{t(heading ?? 'Комплектация')}</h3>
    {model.fields.map((field, index) => {
      const current = variant.choices[index];
      // Earlier fields determine which options are offered, such as feet for a given width.
      const matching = model.variants.filter(item => item.choices.slice(0, index).every((value, i) => value === variant.choices[i]));
      const options = field.options.filter(option => matching.some(item => item.choices[index] === option.value));
      const variantFor = (value: string) => {
        const score = (item: Variant) => item.choices.filter((choice, i) => i > index && choice === variant.choices[i]).length;
        return matching.filter(item => item.choices[index] === value)
          .reduce<Variant | undefined>((best, item) => !best || score(item) > score(best) ? item : best, undefined);
      };
      const change = (value: string) => {
        const choice = variantFor(value);
        if (choice) onSelect(choice.id);
      };
      if (options.length === 1 && options[0].value === '-') return null;
      if (options.length === 1) {
        return <p key={field.id}>{t(field.label)} · {t(options[0].label)}</p>;
      }
      if (field.surface && options.every(option => option.finish)) {
        const swatches = options.map(option => ({
          id: option.value, label: option.label, image: option.finish?.image,
          colorSample: option.finish?.image ? undefined : option.finish?.color,
          onRequest: !variantFor(option.value)?.article,
        }));
        return <FurnitureBaseFinishPicker key={field.id} label={field.label} current={swatches.find(option => option.id === current)}
          options={swatches} onSelect={change}/>;
      }
      return <div key={field.id} className="rd-cabinet-finish-field rd-calia-field">
        <span>{t(field.label)}</span>
        <CabinetSelect label={field.label} value={current} options={options} onChange={change}/>
      </div>;
    })}
    {variant.dimensions.every(Boolean) && <p>{[variant.dimensions[0], variant.dimensions[2], variant.dimensions[1]].join(' × ')} {t('мм')}</p>}
    {variant.article && <p>{t('Артикул')} {variant.article}</p>}
    <a className="rd-calia-link" href={`/catalog/products/saloni/${model.id}`} target="_top">{t('Карточка товара')}</a>
  </section>;
}
