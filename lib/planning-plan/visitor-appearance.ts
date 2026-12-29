export const visitorSliders = [
  {field:"height", label:"Рост персонажа", unit:"см", min:140, max:210, step:1},
  {field:"cameraDistance", label:"Расстояние камеры", unit:"м", min:0.65, max:3, step:0.05},
  {field:"walkSpeed", label:"Скорость ходьбы", unit:"м/с", min:0.5, max:2.4, step:0.1},
] as const;

export const defaultVisitor = {
  shirt: "#c77b89",
  jeans: "#536d7d",
  hair: "#ae9069",
  height: 170,
  cameraDistance: 1.65,
  walkSpeed: 1.4,
};
export type VisitorAppearance = typeof defaultVisitor;
export function readVisitorAppearance(value: unknown): VisitorAppearance {
  const result = { ...defaultVisitor };
  if (!value || typeof value !== "object") return result;
  for (const field of ["shirt", "jeans", "hair"] as const) {
    const color = (value as Partial<VisitorAppearance>)[field];
    if (typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)) result[field] = color;
  }
  for (const {field, min, max, step} of visitorSliders) {
    const number = (value as Partial<VisitorAppearance>)[field];
    if (typeof number !== "number" || !Number.isFinite(number)) continue;
    const clamped = Math.max(min, Math.min(max, number));
    result[field] = Number((min + Math.round((clamped - min) / step) * step).toFixed(2));
  }
  return result;
}
