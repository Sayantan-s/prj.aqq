export function formatMoney(amount: number): string {
  return Math.abs(amount).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatSignedMoney(amount: number): string {
  const formatted = formatMoney(amount);
  return amount < 0 ? `-$${formatted}` : `+$${formatted}`;
}
