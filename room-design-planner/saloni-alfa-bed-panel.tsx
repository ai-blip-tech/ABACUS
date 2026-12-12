import type {ReactNode} from 'react';
import {SaloniHeadboardPicker} from './saloni-headboard-picker';
import {alfaBedPanels, alfaPanelLimit, type AlfaPanelId} from '../lib/saloni-alfa-bed';
import {CabinetSelect} from './cabinet-select';
import {useFurnitureLanguage} from './furniture-language';
import {alfaBedLayout, alfaPresets, alfaWoodFinishes, type AlfaHeadboard} from './saloni-alfa-bed';
import type {SaloniGeometry} from './saloni-configurator-scene';

const pictures = '/saloni-configurator/models/alfa-bedstead/diagrams';
const panelGroups: {label: string; ids: AlfaPanelId[]}[] = [
  {label: 'Гладкие панели', ids: ['fabric-25', 'fabric-80', 'fabric-90', 'fabric-140']},
  {label: 'Стёганые панели', ids: ['quilted-80', 'quilted-90', 'quilted-140']},
  {label: 'Деревянные панели', ids: ['wood-25', 'wood-80', 'light-25']},
];

export type AlfaConfigurationChange = {variant?: string; headboard?: AlfaHeadboard; selectPanel?: number};

export function SaloniAlfaBedPanel({variant, variants, layout, draft, bedActions, materialType, materialLabel, leatherCleared, selectedPanel, onSelectPanel, onMovePanel, onChange}: {
  variant: SaloniGeometry;
  variants: SaloniGeometry[];
  layout: ReturnType<typeof alfaBedLayout>;
  draft: AlfaHeadboard;
  bedActions: ReactNode;
  materialType: 'Ткань' | 'Кожа';
  materialLabel?: string;
  leatherCleared?: boolean;
  selectedPanel?: number;
  onSelectPanel: (index?: number) => void;
  onMovePanel: (from: number, to: number) => void;
  onChange: (value: AlfaConfigurationChange) => void;
}) {
  const {t} = useFurnitureLanguage();
  const kind = variant.id.startsWith('wide') ? 'wide' : 'slim';
  const sizeOptions = variants.filter(item => item.id.startsWith(kind)).map(item => ({
    value: item.id,
    label: `${item.dimensions[0] / 10} × ${item.dimensions[2] / 10} ${t('см')}`,
  }));

  const bedWidth = layout.bedWidth / 10;
  const baseOptions = [
    {value: `slim-${bedWidth}`, label: 'Slim'},
    {value: `wide-${bedWidth}`, label: 'Wide'},
  ].filter(option => variants.some(item => item.id === option.value));

  const onVariant = (variant: string) => onChange({variant});
  const onHeadboard = (headboard: AlfaHeadboard) => onChange({headboard});

  return <section className="rd-saloni-bed-panel">
    <p className="rd-cabinet-model-code">Alfa</p>
    <h3>{t('Комплектация')}</h3>
    <div className="rd-cabinet-finish-field rd-calia-field">
      <span>{t('Спальное место')}</span>
      <CabinetSelect label="Спальное место" value={variant.id} options={sizeOptions} onChange={onVariant}/>
    </div>
    <div className="rd-cabinet-finish-field rd-calia-field">
      <span>{t('Основание')}</span>
      <CabinetSelect label="Основание" value={variant.id} options={baseOptions} onChange={onVariant}/>
    </div>
    <p className="rd-saloni-bed-upholstery">{t('Обивка')} · {t(materialType)} · {materialLabel ?? t('Базовая цена')}</p>
    {leatherCleared && <p className="rd-saloni-bed-width" role="status">
      {t('После смены комплектации обивка сброшена на базовую ткань.')}
    </p>}
    {layout.bedWidth === 1200 && <div className="rd-cabinet-finish-field rd-calia-field">
      <span>{t('Количество оснований')}</span>
      <CabinetSelect label="Количество оснований" value={layout.twin ? 'two' : 'one'}
        options={[{value:'one', label:'Одно'}, {value:'two', label:'Два'}]}
        onChange={value => onHeadboard({...draft, twin:value === 'two'})}/>
    </div>}
    <SaloniHeadboardPicker width={layout.headboardWidth} limit={alfaPanelLimit}
      panels={layout.panelIds.map(id => ({...alfaBedPanels[id], image: `${pictures}/${id}.webp`}))}
      groups={panelGroups.map(({label, ids}) => ({
        label,
        choices: ids.map(id => ({id, ...alfaBedPanels[id], detail: id === 'light-25' ? 'С бра и розеткой' : undefined})),
        note: label === 'Стёганые панели' && materialType === 'Ткань' ? `80 ${t('см')} · ${t('Цена в ткани уточняется')}` : undefined,
      }))}
      selected={selectedPanel} onSelect={onSelectPanel} onMove={onMovePanel}
      onAdd={id => onHeadboard({...draft, panels: [...layout.panelIds, id]})}/>
    {layout.parts.some(part => part.fixedWoodFinish) && <div className="rd-cabinet-finish-field rd-calia-field">
      <span>{t('Отделка изголовья')}</span>
      <CabinetSelect label="Отделка изголовья" value={draft.wood ?? alfaWoodFinishes[0].id}
        options={alfaWoodFinishes.map(({id, label}) => ({value:id, label}))} onChange={wood => onHeadboard({...draft, wood})}/>
    </div>}
    <details className="rd-saloni-bed-presets">
      <summary>{t('Заводские схемы')}</summary>
      <div className="rd-saloni-bed-preset-list">
        {alfaPresets.map(({number, width, panels, offset, twin, twinGap}) => <button key={number} type="button"
          onClick={() => onChange({variant: `${kind}-${width}`, headboard: {...draft, panels, offset, twin, twinGap}})}>
          <img src={`${pictures}/option-${number}.webp`} width="120" height="92" alt="" loading="lazy"/>
          <span>{t('Схема')} {number}</span>
        </button>)}
      </div>
    </details>
    {bedActions}
  </section>;
}
