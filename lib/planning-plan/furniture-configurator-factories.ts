import { cabinetConfiguratorOptions, furnitureConfiguratorOptions } from './cabinet-configurator-kinds.ts';
import type { TableConfiguratorKind } from './table-configurator-kinds';

const diningTables: TableConfiguratorKind = 'dining_table';

export const furnitureConfiguratorFactories = [
  {
    value: 'norr-mobler',
    label: 'NORR Møbler',
    href: `/catalog/configurator/${diningTables}`,
    productTypes: furnitureConfiguratorOptions,
    plannerProductTypes: cabinetConfiguratorOptions,
  },
];

export const caliaFurnitureFactory = {
  value: 'calia-italia',
  label: 'Calia Italia',
  href: '/catalog/configurator/calia-italia',
  productTypes: [{value: 'sofa', label: 'Диваны'}, {value: 'armchair', label: 'Кресла'}],
};

export const giovannettiFurnitureFactory = {
  value: 'giovannetti',
  label: 'Giovannetti',
  href: '/catalog/configurator/giovannetti',
  productTypes: [{value:'sofa',label:'Диваны'},{value:'coffee_table',label:'Журнальные и приставные столики'},
    {value:'armchair',label:'Кресла'},{value:diningTables,label:'Обеденные столы'},
    {value:'pouf',label:'Пуфы'},{value:'chair',label:'Стулья'}],
};

export const vankovFurnitureFactory = {
  value: 'vankov',
  label: 'NORR Russia',
  href: '/catalog/configurator/vankov',
  productTypes: [{value: 'sofa', label: 'Диваны'}, {value: 'armchair', label: 'Кресла'},
    {value: 'bed', label: 'Кровати'}, {value: 'pouf', label: 'Пуфы'}, {value: 'chair', label: 'Стулья'}],
};

export const vankovCloudSofaName = 'LEMME';

export const saloniFurnitureFactory = {
  value: 'saloni',
  label: 'Saloni',
  href: '/catalog/configurator/saloni',
  productTypes: [{value: 'sofa', label: 'Диваны'}, {value: diningTables, label: 'Обеденные столы'},
    {value: 'coffee_table', label: 'Журнальные и приставные столики'}, {value: 'armchair', label: 'Кресла'},
    {value: 'pouf', label: 'Пуфы и банкетки'}, {value: 'chair', label: 'Стулья'}, {value: 'bed', label: 'Спальни'},
    {value: 'console', label: 'Консоли'}, {value: 'shelving', label: 'Стеллажи'}],
};
