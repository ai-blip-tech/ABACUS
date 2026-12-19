import {useFurnitureLanguage} from './furniture-language';
import type {ReactNode} from 'react';

export function FurnitureViewTools({product,showDimensions,canMeasure,onMeasure,selected,canFavorite,onFavorite,count,children}:{
 product:'стол'|'комод'|'диван'|'кресло'|'товар'|'стул'|'кровать'|'пуф'|'банкетку'|'консоль'|'стеллаж';showDimensions:boolean;canMeasure:boolean;onMeasure:()=>void;
 selected:boolean;canFavorite:boolean;onFavorite:()=>void;count:number;children?:ReactNode;
}){
 const {t,language}=useFurnitureLanguage();
 const productGenitive={стол:'стола',комод:'комода',диван:'дивана',кресло:'кресла',товар:'товара',стул:'стула',кровать:'кровати',пуф:'пуфа',банкетку:'банкетки',консоль:'консоли',стеллаж:'стеллажа'}[product];
 const dimensionsLabel=language==='en'? `${showDimensions?'Hide':'Show'} ${t(product).toLowerCase()} dimensions`
  :language==='it'?(showDimensions?'Nascondi le ':'Mostra le ')+t('Размеры '+productGenitive).toLowerCase()
  :(showDimensions?'Скрыть размеры ':'Показать размеры ')+productGenitive;
 return <div className="rd-cabinet-view-tools">
  <button type="button" className="rd-cabinet-ruler" aria-label={dimensionsLabel}
   title={showDimensions?t('Скрыть размеры'):t('Показать размеры')} aria-pressed={showDimensions} disabled={!canMeasure} onClick={onMeasure}>
   <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 16 13-13 5 5L8 21zM7 12l2 2m2-6 2 2"/></svg>
  </button>
  <div className="rd-cabinet-specification-tools">
   <button type="button" className="rd-cabinet-favorite" aria-label={selected?t(`Удалить ${product} из избранного и спецификации`):t(`Добавить ${product} в избранное и спецификацию`)}
    title={selected?t('Удалить из избранного и спецификации'):t('Добавить в избранное и спецификацию')} aria-pressed={selected} disabled={!canFavorite} onClick={onFavorite}>
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" strokeWidth="1.5" strokeLinejoin="round"><path d="M12 21 3.8 13a5.3 5.3 0 0 1 7.5-7.5l.7.7.7-.7a5.3 5.3 0 0 1 7.5 7.5Z"/></svg>
   </button>
   {!!count&&<span className="rd-cabinet-specification-count" role="status" aria-label={t(`Товаров в спецификации: ${count}`)}>{count}</span>}
  </div>
  {showDimensions&&children}
 </div>;
}

export function FurnitureMotionButton({label,description,raised,onToggle}:{label:string;description?:string;raised:boolean;onToggle:()=>void}){
 return <button type="button" className="rd-cabinet-ruler"
  title={description?`${label} · ${description}`:label} aria-label={label} aria-description={description}
  onPointerDown={event=>event.stopPropagation()} onPointerUp={event=>event.stopPropagation()} onClick={onToggle}>
  <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
   strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
   <path d={raised?'M12 5v14m-5-5 5 5 5-5':'M12 19V5m-5 5 5-5 5 5'}/>
  </svg>
 </button>;
}
