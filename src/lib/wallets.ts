import { getAddress, isAddress, isAddressEqual, type Address } from "viem";

/** Reads wallet addresses out of pasted text: one per line, or separated by commas or spaces. */
export function walletList(text: string, creator: Address) {
  const words = text.split(/[\s,;]+/).filter(Boolean);
  const seen = new Map<string, Address>();
  const bad: string[] = [];
  let self = false;
  for (const w of words) {
    if (!isAddress(w, { strict: false })) { bad.push(w); continue; }
    const a = getAddress(w);
    if (isAddressEqual(a, creator)) { self = true; continue; }
    seen.set(a.toLowerCase(), a);
  }
  // The contract wants them in increasing order, which also proves there are no repeats.
  const wallets = [...seen.values()].sort((x, y) => (BigInt(x) < BigInt(y) ? -1 : 1));
  return { wallets, bad, repeats: words.length - bad.length - wallets.length - (self ? 1 : 0), self };
}
