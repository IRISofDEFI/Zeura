/** Pure sums for prices and trades. No imports, so the tests can run them directly. */

const WAD = 10n ** 18n;

/** What a Uniswap V2 swap pays out, after its 0.3% fee. */
export function amountOut(amountIn: bigint, reserveIn: bigint, reserveOut: bigint): bigint {
  if (amountIn <= 0n || reserveIn <= 0n || reserveOut <= 0n) return 0n;
  const inWithFee = amountIn * 997n;
  return (inWithFee * reserveOut) / (reserveIn * 1000n + inWithFee);
}

/** The least to accept, allowing the price to move by `bps` (1% = 100) before the trade lands. */
export const withSlippage = (amount: bigint, bps: bigint) => (amount * (10_000n - bps)) / 10_000n;

/** Price of one whole token in ETH, as a number for display. */
export function priceInEth(reserveToken: bigint, reserveEth: bigint, decimals = 18): number {
  if (reserveToken <= 0n) return 0;
  return (Number((reserveEth * WAD) / reserveToken) / 1e18) * 10 ** (decimals - 18);
}

/** How much a trade moves the price, in percent. */
export function priceImpact(amountIn: bigint, reserveIn: bigint): number {
  if (amountIn <= 0n || reserveIn <= 0n) return 0;
  // In a constant-product pool the price falls by the square of how much the input side grew.
  const grew = Number(reserveIn) / Number(reserveIn + amountIn);
  return (1 - grew * grew) * 100;
}

/** Share of a pool's LP tokens that can't be pulled out: locked, or burned by Uniswap. */
export function lockedPercent(locked: bigint, burned: bigint, totalSupply: bigint): number {
  if (totalSupply <= 0n) return 0;
  return Number(((locked + burned) * 10_000n) / totalSupply) / 100;
}

/** How far through its lock a pool is, from 0 to 1. */
export function lockProgress(start: number, unlockAt: number, now: number): number {
  if (unlockAt <= start) return 1;
  return Math.min(1, Math.max(0, (now - start) / (unlockAt - start)));
}

/** Turns typed text like "1,000.5" into an amount with 18 decimals, or null if it isn't a number. */
export function parseAmount(text: string, decimals = 18): bigint | null {
  const t = text.replace(/[,\s_]/g, "");
  if (!/^\d*\.?\d*$/.test(t) || t === "" || t === ".") return null;
  const [whole = "0", frac = ""] = t.split(".");
  if (frac.length > decimals) return null;
  return BigInt(whole || "0") * 10n ** BigInt(decimals) + BigInt((frac + "0".repeat(decimals)).slice(0, decimals) || "0");
}
