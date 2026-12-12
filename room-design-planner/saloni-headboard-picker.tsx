import {useLayoutEffect, useRef} from 'react';
import {useFurnitureLanguage} from './furniture-language';

type PanelChoice<Id extends string> = {id: Id; width: number; label: string; detail?: string};

export function SaloniHeadboardPicker<Id extends string>({width, panels, groups, limit, limitNote, selected, onSelect, onMove, onAdd}: {
  width: number;
  panels: {width: number; label: string; image?: string; fixed?: boolean}[];
  groups: {label: string; choices: PanelChoice<Id>[]; note?: string}[];
  limit: number;
  limitNote?: string;
  selected?: number;
  onSelect: (index?: number) => void;
  onMove: (from: number, to: number) => void;
  onAdd: (id: Id) => void;
}) {
  const {t} = useFurnitureLanguage();
  const panelRow = useRef<HTMLOListElement>(null);
  const revealAddedPanel = useRef(false);
  const panelCount = panels.length;
  const atLimit = panels.filter(panel => !panel.fixed).length >= limit;
  const selectedPanel = selected === undefined ? undefined : panels[selected];

  useLayoutEffect(() => {
    if (!revealAddedPanel.current) return;
    revealAddedPanel.current = false;
    const row = panelRow.current;
    if (row) row.scrollLeft = row.scrollWidth;
  }, [panelCount]);

  return <>
    <div className="rd-saloni-bed-headboard-title">
      <h3>{t('Изголовье')}</h3>
      {panelCount > 0 && <span className="rd-saloni-bed-width" aria-label={t('Ширина изголовья')}>{width} {t('см')}</span>}
    </div>
    {panelCount > 0 ? <ol className="rd-saloni-bed-panels" ref={panelRow} aria-label={t('Панели изголовья')}>
      {panels.map(({width, label, image, fixed}, index) => {
        const card = <>{image && <img src={image} width="42" height="42" alt=""/>}<span>{width} {t('см')}</span></>;
        return <li key={index}>
          {fixed ? <span className="rd-saloni-bed-panel-fixed" title={t(label)} aria-label={t(label)}>
            {card}<small>{t('По центру')}</small>
          </span> : <button type="button" aria-pressed={selected === index} aria-label={`${index + 1}. ${t(label)}`}
            title={t(label)} onClick={() => onSelect(selected === index ? undefined : index)}>{card}</button>}
        </li>;
      })}
    </ol> : <p className="rd-saloni-bed-width">{t('Без изголовья')}</p>}
    {selected !== undefined && selectedPanel && <div className="rd-saloni-bed-panel-edit">
      <span>{t(selectedPanel.label)}</span>
      <div className="rd-saloni-bed-panel-actions">
        <button type="button" aria-label={t('Переместить панель влево')} disabled={selected === 0}
          onClick={() => onMove(selected, selected - 1)}>←</button>
        <button type="button" aria-label={t('Переместить панель вправо')} disabled={selected === panelCount - 1}
          onClick={() => onMove(selected, selected + 1)}>→</button>
      </div>
    </div>}
    <details className="rd-saloni-bed-panel-add">
      <summary>
        <span className="rd-saloni-bed-add-label">{t('Добавить панель')}</span>
        <span className="rd-saloni-bed-collapse-label">{t('Свернуть список')}</span>
      </summary>
      <div className="rd-saloni-bed-panel-picker">
        {atLimit && limitNote && <small>{t(limitNote)}</small>}
        {groups.map(({label, choices, note}) => <div key={label} role="group" aria-label={t(label)}>
          <h4>{t(label)}</h4>
          <div className="rd-saloni-bed-panel-sizes">
            {choices.map(({id, width, label: choice, detail}) => <button key={id} type="button"
              aria-label={t('Добавить панель') + ' · ' + t(choice)} disabled={atLimit}
              onClick={() => {revealAddedPanel.current = true; onAdd(id);}}>
              {width} {t('см')}{detail && ` · ${t(detail)}`}
            </button>)}
          </div>
          {note && <small>{note}</small>}
        </div>)}
      </div>
    </details>
  </>;
}
