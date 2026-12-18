import { baseSepolia } from "./base-sepolia";
import type { ZeuraChain } from "./types";

export type { ZeuraChain };

/** Every chain Zeura has settings for. Add new ones here. */
export const CHAINS: ZeuraChain[] = [baseSepolia];

const key = process.env.NEXT_PUBLIC_CHAIN ?? "base-sepolia";
const found = CHAINS.find((c) => c.key === key);
if (!found) throw new Error(`NEXT_PUBLIC_CHAIN is "${key}", but there are no settings for it in src/chains.`);

/** The chain this copy of Zeura runs on. */
export const here: ZeuraChain = found;
