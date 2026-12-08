import {useFurnitureLanguage} from './furniture-language';
import React, {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {CABINET_ORDER_RECIPIENT,cabinetOrderTopics,isCabinetOrderPhone,type CabinetOrderProduct} from '../lib/cabinet-order';
import './cabinet-order.css';

function OrderSection({title,hint,children}:{title:string;hint:string;children:ReactNode}){
 return <details className="rd-order-section">
  <summary><span>{title}</span><small>{hint}</small><i aria-hidden="true"/></summary>
  <div className="rd-order-section-content">{children}</div>
 </details>;
}

type OrderProps = {product: CabinetOrderProduct; onClose: () => void} & (
 {photo: Blob; catalog?: never} |
 {photo?: never; catalog: {source: string; id: string; variant?: string; finishes?: string; image: string}}
);

export function CabinetOrder({product,photo,catalog,onClose}:OrderProps){
 const {t}=useFurnitureLanguage();
 const dialog=useRef<HTMLDialogElement>(null);
 const [photoUrl,setPhotoUrl]=useState('');
 const [mode,setMode]=useState<'manual'|'ai'>('manual');
 const [sectionSummary,setSectionSummary]=useState({wishes:false,questions:0});
 const [sending,setSending]=useState(false);
 const [sent,setSent]=useState<{preview:boolean}|null>(null);
 const [error,setError]=useState('');

 useEffect(()=>{
  const element=dialog.current;
  element?.showModal();
  return()=>element?.close();
 },[]);
 useEffect(()=>{
  if(!photo)return;
  const url=URL.createObjectURL(photo);
  setPhotoUrl(url);
  return()=>URL.revokeObjectURL(url);
 },[photo]);

 function updateSummary(form:HTMLFormElement){
  const fields=new FormData(form);
  const has=(key:string)=>String(fields.get(key)||'').trim().length>0;
  setSectionSummary({wishes:['deadline','budget','city','note'].some(has),questions:fields.getAll('topics').length+Number(has('extra'))});
 }

 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(sending||sent)return;
  const fields=new FormData(event.currentTarget);
  const name=String(fields.get('name')||'').trim();
  const phone=String(fields.get('phone')||'').trim();
  if(!name||!isCabinetOrderPhone(phone)){
   setError(!name?'Укажите имя.':'Проверьте номер телефона.');
   const field=event.currentTarget.elements.namedItem(!name?'name':'phone') as HTMLInputElement|null;
   field?.focus();
   return;
  }
  fields.set('name',name);
  fields.set('phone',phone);
  if(catalog){
   fields.set('catalogSource',catalog.source);
   fields.set('catalogId',catalog.id);
   if(catalog.variant)fields.set('catalogVariant',catalog.variant);
   if(catalog.finishes)fields.set('catalogFinishes',catalog.finishes);
  }else{
   fields.set('productName',product.name);
   for(const key of ['dimensions','finish','construction','price'] as const)fields.set(key,product[key]);
   fields.set('photo',photo,'room-design-cabinet.jpg');
  }
  setSending(true);
  setError('');
  try{
   const response=await fetch('/api/cabinet-order',{method:'POST',body:fields});
   const result=await response.json();
   if(!response.ok||!result.ok)throw Error(result.error||'Не удалось отправить заявку.');
   setSent({preview:result.preview===true});
  }catch(cause){
   setError(cause instanceof Error?cause.message:'Не удалось отправить заявку.');
  }finally{
   setSending(false);
  }
 }

 return <dialog ref={dialog} className="rd-order-page" aria-labelledby="rd-order-title" onCancel={event=>{
  event.preventDefault();
  event.stopPropagation();
  if(!sending)onClose();
 }}>
  <header className="rd-order-masthead"><div>
   <span className="rd-cabinet-wordmark">ROOM DESIGN</span>
   <button type="button" className="rd-order-back" disabled={sending} onClick={onClose}>{catalog?t('Назад к товару'):t('Назад к конфигуратору')}</button>
  </div></header>
  <main className="rd-order-main">
   <h1 id="rd-order-title">{catalog?t('Заявка на заказ'):t('Заказ товара')}</h1>
   {catalog&&<p className="rd-order-lead">{t("Оставьте контакты. Команда Room Design уточнит цену, наличие и условия заказа и свяжется с вами")}</p>}
   <div className="rd-order-layout">
    <section className="rd-order-panel">
     <div className="rd-order-modes" role="group" aria-label={t("Способ оформления заказа")}>
      <button type="button" className="rd-order-button" aria-pressed={mode==='manual'} onClick={()=>setMode('manual')}>{t("Самостоятельно")}</button>
      <button type="button" className="rd-order-button" aria-pressed={mode==='ai'} onClick={()=>setMode('ai')}>{t("С помощью AI")}</button>
     </div>
     <form className="rd-order-form" hidden={mode!=='manual'} onSubmit={submit} onChange={event=>{updateSummary(event.currentTarget);setError('');}}>
      {!catalog&&<div><h2>{t("Как оформить заказ самостоятельно")}</h2><p className="rd-order-subtitle">{t("Оставьте контакт для связи по заказу.")}</p></div>}
      <div className="rd-order-fields">
       <label className="rd-order-field rd-order-full">{t("Имя ")}<input name="name" autoComplete="name" maxLength={80} required/></label>
       <label className="rd-order-field">{t("Телефон ")}<input name="phone" type="tel" autoComplete="tel" maxLength={35} placeholder="+7 999 000-00-00" required/></label>
       <label className="rd-order-field">{t("Электронная почта ")}<input name="email" type="email" autoComplete="email" maxLength={120} placeholder="name@example.com"/></label>
      </div>
      <p className="rd-order-hint">{t("Имя и телефон обязательны.")}</p>
      <div className="rd-order-options">
       <OrderSection title={t("Пожелания")} hint={sectionSummary.wishes?t('Заполнено'):t('Добавить при необходимости')}>
        <div className="rd-order-fields">
         <label className="rd-order-field">{t("Желаемый срок ")}<input name="deadline" maxLength={80} placeholder={t("Например, до 15 января")}/></label>
         <label className="rd-order-field">{t("Ориентировочный бюджет ")}<input name="budget" maxLength={100} placeholder={t("Сумма и валюта")}/></label>
         <label className="rd-order-field">{t("Город доставки ")}<input name="city" maxLength={100}/></label>
         <label className="rd-order-field rd-order-full">{t("Комментарий ")}<textarea name="note" maxLength={800}/></label>
        </div>
       </OrderSection>
       <OrderSection title={t("Вопросы к фабрике")} hint={sectionSummary.questions?t('Выбрано')+' · '+sectionSummary.questions:t('Выбрать вопросы')}>
        {cabinetOrderTopics.map(topic=><label className="rd-order-check" key={topic}><input type="checkbox" name="topics" value={topic}/>{t(topic)}</label>)}
        <label className="rd-order-field rd-order-extra">{t("Свой вопрос фабрике ")}<textarea name="extra" maxLength={500}/></label>
       </OrderSection>
      </div>
      {error&&<p className="rd-order-error" role="alert">{t(error)}</p>}
      <div><button type="submit" className="rd-order-button rd-order-primary" disabled={sending||!!sent}>{sending?t('Отправляем…'):catalog?t('Отправить заявку'):t('Отправить заказ')}</button></div>
      {sent&&<p className="rd-order-status" role="status">
       {catalog?t('Заявка принята. Команда Room Design свяжется с вами.'):!sent.preview&&t('Заявка отправлена. Свяжемся с вами по указанному телефону.')}
       {sent.preview&&<span>{catalog?' ':''}{t("Тестовая заявка сохранена в превью. Получатель — ")}{CABINET_ORDER_RECIPIENT}.</span>}
      </p>}
     </form>
     {mode==='ai'&&<section className="rd-order-assistant"><h2>{t("Оформление с помощью AI")}</h2><p className="rd-order-subtitle">{t("Помощник скоро появится.")}</p>
      <button type="button" className="rd-order-button" onClick={()=>setMode('manual')}>{t("Оформить самостоятельно")}</button>
     </section>}
    </section>
    <aside className="rd-order-product" aria-label={t("Выбранный товар")}>
     {(catalog?.image||photoUrl)&&<img src={catalog?.image||photoUrl} alt={t(product.name)}/>}
     <div className="rd-order-product-body">
      <p>{t("Товар")}</p><h2>{t(product.name)}</h2>
      <dl>{([
       ['Бренд',product.brand],[product.articleLabel||'Артикул',product.article],['Ш × Г × В',product.dimensions],
       ['Отделка',product.finish],['Конструкция',product.construction],['Стоимость',product.price],
      ] as const).map(([label,value])=>value?<React.Fragment key={label}><dt>{t(label)}</dt><dd>{t(value)}</dd></React.Fragment>:null)}</dl>
     </div>
    </aside>
   </div>
  </main>
 </dialog>;
}
