/** Display helpers. */

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 });
const plain = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const SUB = "₀₁₂₃₄₅₆₇₈₉";

/** Small numbers keep their meaning: 0.00000123 becomes 0.0₅123. */
export function small(n: number, digits = 4): string {
  if (!Number.isFinite(n) || n === 0) return "0";
  if (n >= 1) return n >= 1e6 ? compact.format(n) : plain.format(n);
  const zeros = Math.ceil(-Math.log10(n)) - 1; // zeros between the point and the first digit
  if (zeros < 4) return n.toPrecision(digits).replace(/0+$/, "");
  const sig = Math.round(n * 10 ** (zeros + digits)).toString().slice(0, digits).replace(/0+$/, "");
  return `0.0${String(zeros).split("").map((d) => SUB[Number(d)]).join("")}${sig}`;
}

/** An 18-decimal amount as a short number: 1.25M, 0.05, 0.0₄12. */
export function amount(wei: bigint, decimals = 18): string {
  const n = Number(wei) / 10 ** decimals;
  return n >= 1000 ? compact.format(n) : small(n);
}

export const eth = (wei: bigint) => `${amount(wei)} ETH`;
export const usd = (n: number) => (n >= 1 ? `$${n >= 1e5 ? compact.format(n) : plain.format(n)}` : `$${small(n, 3)}`);
export const cut = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export const date = (s: number) =>
  new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Time left until `to`, in words: "5 months", "12 days", "3 hours". */
export function left(to: number, now: number): string {
  const s = to - now;
  if (s <= 0) return "Unlocked";
  const units: [number, string][] = [[365 * 86400, "year"], [30 * 86400, "month"], [86400, "day"], [3600, "hour"], [60, "minute"]];
  for (const [size, name] of units) {
    if (s < size) continue;
    const n = Math.round(s / size); // nearest, so a fresh 6-month lock reads "6 months", not "5"
    return `${n} ${name}${n === 1 ? "" : "s"}`;
  }
  return "under a minute";
}

export const ago = (from: number, now: number) => {
  const s = now - from;
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
