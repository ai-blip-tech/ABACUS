import React, { useEffect, useRef, type ReactNode } from 'react';
import { giovannettiFurnitureFactory, caliaFurnitureFactory, furnitureConfiguratorFactories, saloniFurnitureFactory, vankovFurnitureFactory } from '../lib/planning-plan/furniture-configurator-factories';
import { mountFurnitureLanguagePicker } from '../public/in-my-room/language-picker.mjs';
import { FurnitureAccount } from './furniture-account';
import { CabinetSelect } from './cabinet-select';
import { FurnitureInMyRoom, type FurnitureRoomAction } from './furniture-in-my-room';
import { useFurnitureLanguage, type FurnitureLanguage } from './furniture-language';
import '../public/in-my-room/language-picker.css';

function FurnitureLanguagePicker(){
  const {language,setLanguage}=useFurnitureLanguage();
  const host=useRef<HTMLDivElement>(null);
  const picker=useRef<ReturnType<typeof mountFurnitureLanguagePicker>|null>(null);

  useEffect(()=>{
    if(!host.current)return;
    const control=mountFurnitureLanguagePicker(host.current,'ru',(code:FurnitureLanguage)=>setLanguage(code));
    picker.current=control;
    return ()=>{control.dispose();picker.current=null;};
  },[setLanguage]);

  useEffect(()=>{picker.current?.setLanguage(language);},[language]);
  return <div ref={host}/>;
}

export function FurnitureConfiguratorHeader({
  productType,
  onProductTypeChange,
  planner = false,
  factory = 'norr-mobler',
  inMyRoom,
  saveAction,
  children,
}: {
  productType: string;
  onProductTypeChange: (value: string) => void;
  planner?: boolean;
  factory?: 'norr-mobler' | 'calia-italia' | 'saloni' | 'vankov' | 'giovannetti';
  inMyRoom?: FurnitureRoomAction;
  saveAction: ReactNode;
  children: ReactNode;
}) {
  const {t,language}=useFurnitureLanguage();
  const byLabel = new Intl.Collator(language, {sensitivity: 'base', numeric: true});
  const norr = furnitureConfiguratorFactories[0];
  const caliaAvailable = !planner && new URLSearchParams(location.search).get('calia') === '1';
  const saloniAvailable = !planner && document.documentElement.dataset.saloniConfigurator === '1';
  const vankovAvailable = !planner && document.documentElement.dataset.vankovConfigurator === '1';
  const factories = [norr, ...(vankovAvailable ? [vankovFurnitureFactory] : []), ...(caliaAvailable ? [caliaFurnitureFactory] : []), ...(!planner && document.documentElement.dataset.giovannettiConfigurator === '1' ? [giovannettiFurnitureFactory] : []), ...(saloniAvailable ? [{...saloniFurnitureFactory, label: document.documentElement.dataset.saloniBrand === 'mega' ? 'MEGA' : saloniFurnitureFactory.label}] : [])];
  const productTypes = planner ? norr.plannerProductTypes : factories.find(option => option.value === factory)?.productTypes ?? norr.productTypes;

  function changeFactory(value: string) {
    const nextFactory = factories.find(option => option.value === value);
    if (nextFactory && nextFactory.value !== factory) window.top?.location.assign(nextFactory.href);
  }

  return (
    <header className="rd-cabinet-header">
      <div className="rd-cabinet-bar">
        <span className="rd-cabinet-wordmark">ROOM DESIGN</span>
        <div className="rd-cabinet-actions">
          {children}
          {!planner&&<FurnitureLanguagePicker/>}
          {saveAction}
          {!planner && <FurnitureAccount t={t} configurator />}
        </div>
      </div>
      <div className="rd-cabinet-context">
        <h2>{t('Конфигуратор мебели')}</h2>
        {!planner && inMyRoom && <FurnitureInMyRoom action={inMyRoom} />}
        <div className="rd-cabinet-filters">
          <div className="rd-cabinet-category">
            <span>{t('Фабрика')}</span>
            <CabinetSelect label={t('Фабрика')} value={factory} options={factories} onChange={changeFactory} />
          </div>
          <div className="rd-cabinet-category">
            <span>{t('Тип товара')}</span>
            <CabinetSelect label={t('Тип товара')} value={productType} options={[...productTypes].sort((a,b) => byLabel.compare(t(a.label), t(b.label)))} onChange={onProductTypeChange} showAllOptions />
          </div>
        </div>
      </div>
    </header>
  );
}
