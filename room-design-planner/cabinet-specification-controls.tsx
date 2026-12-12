import {useFurnitureLanguage} from './furniture-language';
import type {ReactNode} from 'react';

export function FurnitureProposalButton({ready,busy,onPrint}:{ready:boolean;busy:boolean;onPrint:()=>void}){
 const {t}=useFurnitureLanguage();
 return <button type="button" className="rd-cabinet-print" aria-label={t("Печать спецификации")}
  title={ready?t('Печать спецификации · предпросмотр PowerPoint'):t('Спецификация станет доступна после загрузки комплектации.')} disabled={!ready||busy} onClick={onPrint}>
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
   <path d="M6 9V3h12v6M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/>
   <path d="M6 14h12v7H6zM17 12h2"/>
  </svg>
 </button>;
}

export function FurnitureViewTools({product,showDimensions,canMeasure,onMeasure,selected,canFavorite,onFavorite,count,children}:{
 product:'стол'|'комод'|'диван'|'кресло'|'товар'|'стул'|'кровать';showDimensions:boolean;canMeasure:boolean;onMeasure:()=>void;
 selected:boolean;canFavorite:boolean;onFavorite:()=>void;count:number;children?:ReactNode;
}){
 const {t,language}=useFurnitureLanguage();
 const productGenitive={стол:'стола',комод:'комода',диван:'дивана',кресло:'кресла',товар:'товара',стул:'стула',кровать:'кровати'}[product];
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
