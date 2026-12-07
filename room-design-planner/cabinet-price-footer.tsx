import {useId} from 'react';
import type {ReactNode} from 'react';
import {cabinetEuro,cabinetRateLabel,cabinetRubles,type CabinetEuroRate} from './cabinet-currency';

export type FurnitureQuote={priceInCents:number;estimated?:boolean}|{priceRubles:number}|{reason:string;unavailable?:true}|{pending:true}|{retry:()=>void};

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
 const noteId=useId();
 if(!price)return null;
 const rublePrice='priceInCents' in price?cabinetRubles(price.priceInCents,rate):undefined;
 const unavailable='reason' in price&&!!price.unavailable;
 const waiting='pending' in price||'retry' in price;
 return <footer className="rd-cabinet-view-footer">
  <div className="rd-cabinet-order-actions">
   {note&&<small id={noteId} className="rd-cabinet-order-note">{note}</small>}
   <button type="button" className="rd-cabinet-order" aria-describedby={note?noteId:undefined} disabled={opening||disabled||unavailable||waiting}
    onClick={onOrder}>{opening?'Открываем…':'Заказать'}</button>
  </div>
  <output aria-live="polite" className="rd-cabinet-price">
   {'priceInCents' in price?<>
    <small>{price.estimated?'Предварительная цена':'Стоимость композиции'}</small>
    <strong>{rublePrice||cabinetEuro.format(price.priceInCents/100)}</strong>
    {rublePrice?<small>{cabinetEuro.format(price.priceInCents/100)} · {cabinetRateLabel(rate)}</small>
     :rate&&<small>{cabinetRateLabel(rate)}</small>}
    {price.estimated&&estimateNote&&<small>{estimateNote}</small>}
   </>:'priceRubles' in price?<><small>Стоимость комплектации</small><strong>{price.priceRubles.toLocaleString('ru-RU')} ₽</strong></>
   :'pending' in price?<strong className="rd-cabinet-price-on-request">Рассчитываем цену…</strong>
   :'retry' in price?<><strong className="rd-cabinet-price-on-request">Не удалось загрузить цену</strong>
    <button className="rd-cabinet-price-retry" type="button" onClick={price.retry}>Повторить</button></>
   :<><strong className="rd-cabinet-price-on-request">{unavailable?price.reason:'Цена по запросу'}</strong>
    {!unavailable&&<small>{price.reason}</small>}</>}
  </output>
 </footer>;
}
