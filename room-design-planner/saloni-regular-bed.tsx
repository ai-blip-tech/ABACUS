import type {ReactNode} from 'react';
import {CabinetSelect} from './cabinet-select';
import {useFurnitureLanguage} from './furniture-language';
import type {SaloniGeometry, SaloniPart} from './saloni-configurator-scene';

export function saloniRegularBedLayout(geometry: SaloniGeometry, accessories: SaloniPart[] = []) {
  const size = geometry.bedSize;
  if (!size) return;
  const [bedWidth, length] = size;
  const bed: SaloniPart = {id: geometry.id, geometry, offset: [0, 0], rotationY: 0, scale: geometry.bedScale};
  const mattress = geometry.bedMattress;
  const [mattressWidth, mattressLength] = mattress?.fittedSize ?? size;
  const parts: SaloniPart[] = [bed, ...accessories];
  if (mattress) parts.push({
    id: `${geometry.id}-mattress`, offset: [0, mattress.offset / 1000], elevation: mattress.elevation / 1000, rotationY: 0,
    scale: [mattressWidth / 1600, 1, mattressLength / 2000],
    geometry: {
      id: 'mattress', file: mattress.file ?? '/saloni-configurator/models/alfa-bedstead/mattress.glb?v=2',
      dimensions: [bedWidth, 230, length], module: false, supports: false,
    },
  });
  const [width, height, depth] = geometry.dimensions;
  const left = Math.min(-width / 2, ...accessories.map(part => part.offset[0] * 1000 - part.geometry.dimensions[0] / 2));
  const right = Math.max(width / 2, ...accessories.map(part => part.offset[0] * 1000 + part.geometry.dimensions[0] / 2));
  const center = (left + right) / 2000;
  const dimensions: SaloniGeometry['dimensions'] = [Math.round(right - left), height, depth];
  return {parts: parts.map(part => ({...part, offset: [part.offset[0] - center, part.offset[1]] as const})),
    beds: [bed], panels: accessories, dimensions, bedWidth, length, twin: false};
}

export function SaloniRegularBedPanel({variant, variants, name, bedActions, onVariant, children}: {
  variant: SaloniGeometry;
  variants: SaloniGeometry[];
  name: string;
  bedActions: ReactNode;
  onVariant: (id: string) => void;
  children?: ReactNode;
}) {
  const {t} = useFurnitureLanguage();
  const baseOptions = [...new Set(variants.map(item => item.bedBase))].flatMap(base => {
    const next = variants.find(item => item.bedBase === base && item.bedSize?.every((value, i) => value === variant.bedSize?.[i]))
      ?? variants.find(item => item.bedBase === base);
    return base && next ? [{value: next.id, label: base}] : [];
  });
  const sizes = variants.filter(item => item.bedBase === variant.bedBase && item.bedSize).map(item => ({
    value: item.id, label: `${item.bedSize![0] / 10} × ${item.bedSize![1] / 10} ${t('см')}`,
  }));

  return <section className="rd-saloni-bed-panel">
    <p className="rd-cabinet-model-code">{name}</p>
    <h3>{t('Комплектация')}</h3>
    <div className="rd-cabinet-finish-field rd-calia-field">
      <span>{t('Спальное место')}</span>
      <CabinetSelect label="Спальное место" value={variant.id} options={sizes} onChange={onVariant}/>
    </div>
    {baseOptions.length > 1 && <div className="rd-cabinet-finish-field rd-calia-field">
      <span>{t('Основание')}</span>
      <CabinetSelect label="Основание" value={baseOptions.find(option => option.label === variant.bedBase)?.value ?? variant.id}
        options={baseOptions} onChange={onVariant}/>
    </div>}
    {children}
    {bedActions}
  </section>;
}
