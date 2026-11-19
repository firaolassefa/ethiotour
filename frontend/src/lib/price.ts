/**
 * Price formatting utilities for API prices stored in USD and tourist-facing ETB.
 * Set NEXT_PUBLIC_USD_TO_ETB_RATE to the deployment's current indicative rate.
 * The bundled default is an estimate, not a live exchange quote.
 */

const configuredRate = Number(process.env["NEXT_PUBLIC_USD_TO_ETB_RATE"]);

export const USD_TO_ETB =
  Number.isFinite(configuredRate) && configuredRate > 0 ? configuredRate : 161;

export function formatEtb(usd: number): string {
  const etb = Math.round((Number.isFinite(usd) ? usd : 0) * USD_TO_ETB);
  return `ETB ${etb.toLocaleString("en-ET")}`;
}

/** Convert a tourist-entered ETB limit to the USD amount expected by the API. */
export function etbToUsd(etb: number): number {
  if (!Number.isFinite(etb)) return 0;
  return Number((etb / USD_TO_ETB).toFixed(2));
}

/** Format a USD price as: $120 / 6,840 ETB */
export function formatPrice(usd: number): string {
  return `${formatEtb(usd)} (approx.)`;
}

/** Format a USD price into two separate strings */
export function splitPrice(usd: number): { usd: string; etb: string } {
  return {
    usd: `$${usd.toLocaleString()}`,
    etb: formatEtb(usd),
  };
}

/** Format a total in both currencies */
export function formatTotal(usd: number): { usd: string; etb: string } {
  return splitPrice(usd);
}
