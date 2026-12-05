import React, { useState, type ReactNode } from 'react';
import { furnitureConfiguratorFactories } from '../lib/planning-plan/furniture-configurator-factories';
import { CabinetSelect } from './cabinet-select';

export function FurnitureConfiguratorHeader({
  productType,
  onProductTypeChange,
  planner = false,
  children,
}: {
  productType: string;
  onProductTypeChange: (value: string) => void;
  planner?: boolean;
  children: ReactNode;
}) {
  const [factory, setFactory] = useState(furnitureConfiguratorFactories[0]);
  const productTypes = planner ? factory.plannerProductTypes : factory.productTypes;

  function changeFactory(value: string) {
    const nextFactory = furnitureConfiguratorFactories.find(option => option.value === value);
    if (!nextFactory) return;
    const nextTypes = planner ? nextFactory.plannerProductTypes : nextFactory.productTypes;
    setFactory(nextFactory);
    if (nextTypes.length && !nextTypes.some(option => option.value === productType)) {
      onProductTypeChange(nextTypes[0].value);
    }
  }

  return (
    <header className="rd-cabinet-header">
      <div className="rd-cabinet-bar">
        <span className="rd-cabinet-wordmark">ROOM DESIGN</span>
        <div className="rd-cabinet-actions">{children}</div>
      </div>
      <div className="rd-cabinet-context">
        <h2>Конфигуратор мебели</h2>
        <div className="rd-cabinet-filters">
          <div className="rd-cabinet-category">
            <span>Фабрика</span>
            <CabinetSelect label="Фабрика" value={factory.value} options={furnitureConfiguratorFactories} onChange={changeFactory} />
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
