import type { Address, Chain } from "viem";

/**
 * Everything Zeura needs to know about one chain. To bring Zeura to another EVM chain that has a
 * Uniswap V2-style exchange, copy base-sepolia.ts, fill in that chain's values, deploy the four
 * contracts from /deploy, and add the file to the list in index.ts. See docs/PORTING.md.
 */
export type ZeuraChain = {
  /** Used in NEXT_PUBLIC_CHAIN to pick this chain. */
  key: string;
  /** Shown to people: "Base Sepolia". */
  name: string;
  viem: Chain;
  /** Public RPC endpoints, tried in order. */
  rpcs: string[];
  testnet: boolean;
  /** The chain's coin and its wrapped ERC-20 version, which pools pair against. */
  native: { symbol: string; wrapped: Address };
  /** A Uniswap V2-style exchange: the factory makes pools, the router trades. */
  dex: { name: string; factory: Address; router: Address };
  /** A Chainlink feed of the coin's price in dollars. Leave it out and prices show in the coin only. */
  usdFeed?: Address;
  /** Zeura's contracts here. Null until deployed. */
  contracts: { launcher: Address | null; locker: Address | null; profiles: Address | null; drop: Address | null };
  /** Block explorer pages: `${url}/address/…`, `${url}/tx/…`, `${url}/token/…`. */
  explorer: { name: string; url: string };
  /** A Blockscout instance: shows verified code, and its API lists a token's holders. */
  blockscout?: string;
  /** Where to get free coins, on a test network. */
  faucet?: string;
};
