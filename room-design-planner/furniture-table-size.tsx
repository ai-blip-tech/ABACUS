import {useId} from 'react';
import {useFurnitureLanguage} from './furniture-language';

type TableSizes = {min: number; max: number; step: number} | readonly number[];

export function FurnitureTableSize({label, sizes, value, onChange}: {
 label: string;
 sizes: TableSizes;
 value: number;
 onChange: (value: number) => void;
}) {
 const id = useId();
 const {t} = useFurnitureLanguage();
 const range = 'min' in sizes ? sizes : {min: sizes[0], max: sizes[sizes.length - 1], step: 1};
 const choices = 'min' in sizes ? undefined : sizes;
 if (range.min === range.max) return null;
 const mm = t(' мм');
 return <div className="rd-table-size">
  <div className="rd-table-size-label"><label htmlFor={id}>{t(label)}</label><strong>{value}{mm}</strong></div>
  <input id={id} type="range" min={choices ? 0 : range.min} max={choices ? choices.length - 1 : range.max}
   step={range.step} value={choices ? choices.indexOf(value) : value} aria-valuetext={`${value}${mm}`}
   onChange={event => {
    const selected = event.currentTarget.valueAsNumber;
    onChange(choices ? choices[selected] : selected);
   }}/>
  <div className="rd-table-size-limits" aria-hidden="true"><span>{range.min}{mm}</span><span>{range.max}{mm}</span></div>
 </div>;
}
