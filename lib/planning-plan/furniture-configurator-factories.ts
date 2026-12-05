import { cabinetConfiguratorOptions, furnitureConfiguratorOptions } from './cabinet-configurator-kinds';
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
