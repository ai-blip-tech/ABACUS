export function rublesWithCurrencyMarkup(cents: number, rublesPerUnit: number, multiplier = 1) {
  const rate = BigInt(Math.round(rublesPerUnit * 10_000));
  const scaledMultiplier = BigInt(Math.round(multiplier * 10_000));
  const divisor = BigInt(1_000_000_000_000);
  return Number((BigInt(cents) * scaledMultiplier * rate * BigInt(105) + divisor / BigInt(2)) / divisor);
}
