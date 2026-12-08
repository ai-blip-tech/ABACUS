import React, { type ReactNode } from 'react';
import { caliaFurnitureFactory, furnitureConfiguratorFactories } from '../lib/planning-plan/furniture-configurator-factories';
import { CabinetSelect } from './cabinet-select';
import { FurnitureInMyRoom, type FurnitureRoomAction } from './furniture-in-my-room';

export function FurnitureConfiguratorHeader({
  productType,
  onProductTypeChange,
  planner = false,
  factory = 'norr-mobler',
  inMyRoom,
  children,
}: {
  productType: string;
  onProductTypeChange: (value: string) => void;
  planner?: boolean;
  factory?: 'norr-mobler' | 'calia-italia';
  inMyRoom?: FurnitureRoomAction;
  children: ReactNode;
}) {
  const norr = furnitureConfiguratorFactories[0];
  const caliaAvailable = !planner && new URLSearchParams(location.search).get('calia') === '1';
  const factories = caliaAvailable ? [norr, caliaFurnitureFactory] : [norr];
  const productTypes = planner ? norr.plannerProductTypes : factory === 'calia-italia' ? caliaFurnitureFactory.productTypes : norr.productTypes;

  function changeFactory(value: string) {
    const nextFactory = factories.find(option => option.value === value);
    if (nextFactory && nextFactory.value !== factory) window.top?.location.assign(nextFactory.href);
  }

  return (
    <header className="rd-cabinet-header">
      <div className="rd-cabinet-bar">
        <span className="rd-cabinet-wordmark">ROOM DESIGN</span>
        <div className="rd-cabinet-actions">{children}</div>
      </div>
      <div className="rd-cabinet-context">
        <h2>Конфигуратор мебели</h2>
        {!planner && inMyRoom && <FurnitureInMyRoom action={inMyRoom} />}
        <div className="rd-cabinet-filters">
          <div className="rd-cabinet-category">
            <span>Фабрика</span>
            <CabinetSelect label="Фабрика" value={factory} options={factories} onChange={changeFactory} />
          </div>
          <div className="rd-cabinet-category">
            <span>Тип товара</span>
            <CabinetSelect label="Тип товара" value={productType} options={productTypes} onChange={onProductTypeChange} />
          </div>
        </div>
      </div>
    </header>
  );
}
