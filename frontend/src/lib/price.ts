/**
 * Price formatting utilities — shows both USD and ETB (Ethiopian Birr).
 * Exchange rate: 1 USD ≈ 57 ETB (fixed dev rate; production should fetch live rate)
 */

export const USD_TO_ETB = 57;

/** Format a USD price as: $120 / 6,840 ETB */
export function formatPrice(usd: number): string {
  const etb = Math.round(usd * USD_TO_ETB);
  return `$${usd.toLocaleString()} / ${etb.toLocaleString()} ETB`;
}

/** Format a USD price into two separate strings */
export function splitPrice(usd: number): { usd: string; etb: string } {
  return {
    usd: `$${usd.toLocaleString()}`,
    etb: `${Math.round(usd * USD_TO_ETB).toLocaleString()} ETB`,
  };
}

/** Format a total in both currencies */
export function formatTotal(usd: number): { usd: string; etb: string } {
  return splitPrice(usd);
}
