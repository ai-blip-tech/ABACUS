export const tableConfiguratorKinds = {
  dining_table: "Обеденные столы",
  coffee_table: "Журнальные столы",
  mirror: "Зеркала",
  nightstand: "Прикроватные тумбы",
  console: "Консоли",
  shelving: "Стеллажи",
} as const;

export type TableConfiguratorKind = keyof typeof tableConfiguratorKinds;

export function isTableConfiguratorKind(value: string | null): value is TableConfiguratorKind {
  return value !== null && Object.hasOwn(tableConfiguratorKinds, value);
}

export const tableConfiguratorOptions = Object.entries(tableConfiguratorKinds).map(([value, label]) => ({value,label}));
