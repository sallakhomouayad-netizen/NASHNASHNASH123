/** Nash prices are shown as `18,000 S.P` across the menu. */
export function formatPrice(price: number): string {
  return `${price.toLocaleString("en-US")} S.P`;
}
