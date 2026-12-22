import {useFurnitureLanguage} from './furniture-language';
import {useId} from 'react';
import type {ReactNode} from 'react';
import {cabinetRateLabel,cabinetRubles,formatCabinetEuro,type CabinetEuroRate} from './cabinet-currency';

export type FurnitureQuote={priceInCents:number;estimated?:boolean}|{priceRubles:number;priceInCents?:number;estimated?:boolean}|{reason:string;unavailable?:true}|{pending:true}|{retry:()=>void};

type Props={
 price?:FurnitureQuote|false|null;
 rate:CabinetEuroRate|null;
 opening:boolean;
 disabled:boolean;
 onOrder:()=>void;
 note?:ReactNode;
 estimateNote?:ReactNode;
};

export function CabinetPriceFooter({price,rate,opening,disabled,onOrder,note,estimateNote}:Props){
 const {t,language}=useFurnitureLanguage();
 const noteId=useId();
 if(!price)return null;
 const euroCents='priceInCents' in price?price.priceInCents:undefined;
 const rublePrice='priceRubles' in price?`${price.priceRubles.toLocaleString('ru-RU')} ₽`:cabinetRubles(euroCents,rate);
 const unavailable='reason' in price&&!!price.unavailable;
 const waiting='pending' in price||'retry' in price;
 return <footer className="rd-cabinet-view-footer">
  <div className="rd-cabinet-order-actions">
   {note&&<small id={noteId} className="rd-cabinet-order-note">{note}</small>}
   <button type="button" className="rd-cabinet-order" aria-describedby={note?noteId:undefined} disabled={opening||disabled||unavailable||waiting}
    onClick={onOrder}>{opening?t('Открываем…'):t('Заказать')}</button>
  </div>
  <output aria-live="polite" className="rd-cabinet-price">
   {'priceInCents' in price||'priceRubles' in price?<>
    <small>{t('Стоимость комплектации')}</small>
    <strong>{rublePrice??t(rate?'Курс ЦБ недоступен':'Рассчитываем цену…')}</strong>
    {rate?.quote&&<small>{euroCents!==undefined&&`${formatCabinetEuro(euroCents,language)} · `}{t(cabinetRateLabel(rate,euroCents!==undefined))}</small>}
    {'estimated' in price&&price.estimated&&estimateNote&&<small>{estimateNote}</small>}
   </>
   :'pending' in price?<strong className="rd-cabinet-price-on-request">{t("Рассчитываем цену…")}</strong>
   :'retry' in price?<><strong className="rd-cabinet-price-on-request">{t("Не удалось загрузить цену")}</strong>
    <button className="rd-cabinet-price-retry" type="button" onClick={price.retry}>{t("Повторить")}</button></>
   :<><strong className="rd-cabinet-price-on-request">{unavailable?t(price.reason):t('Цена по запросу')}</strong>
    {!unavailable&&<small>{t(price.reason)}</small>}</>}
  </output>
 </footer>;
}
