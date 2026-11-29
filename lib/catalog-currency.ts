export function rublesWithCurrencyMarkup(cents: number, rublesPerUnit: number, multiplier = 1) {
  const rate = BigInt(Math.round(rublesPerUnit * 10_000));
  const multiplierHundredths = BigInt(Math.round(multiplier * 100));
  const divisor = BigInt(10_000_000_000);
  return Number((BigInt(cents) * multiplierHundredths * rate * BigInt(105) + divisor / BigInt(2)) / divisor);
}
