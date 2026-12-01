export const tableConfiguratorKinds = {
  dining_table: "Обеденные столы",
  coffee_table: "Журнальные столы",
} as const;

export type TableConfiguratorKind = keyof typeof tableConfiguratorKinds;

export function isTableConfiguratorKind(value: string | null): value is TableConfiguratorKind {
  return value === "dining_table" || value === "coffee_table";
}

export const tableConfiguratorOptions = Object.entries(tableConfiguratorKinds).map(([value, label]) => ({value,label}));
