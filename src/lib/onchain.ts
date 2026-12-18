import { BaseError, ContractFunctionRevertedError, parseAbi, type Address } from "viem";

import { here } from "@/chains";

const env = (v: string | undefined) => (v && /^0x[0-9a-fA-F]{40}$/.test(v) ? (v as Address) : null);

/** The chain Zeura runs on. All of its settings live in src/chains. */
export const CHAIN = here;
export const COIN = here.native.symbol;
export const TEST = here.testnet ? "test " : "";

// Zeura's contracts. The variables only override them, for testing against a local chain.
export const LAUNCHER = env(process.env.NEXT_PUBLIC_LAUNCHER) ?? here.contracts.launcher;
export const LOCKER = env(process.env.NEXT_PUBLIC_LOCKER) ?? here.contracts.locker;
export const PROFILES = env(process.env.NEXT_PUBLIC_PROFILES) ?? here.contracts.profiles;
export const DROP = env(process.env.NEXT_PUBLIC_DROP) ?? here.contracts.drop;

export const ROUTER = env(process.env.NEXT_PUBLIC_ROUTER) ?? here.dex.router;
export const FACTORY = env(process.env.NEXT_PUBLIC_FACTORY) ?? here.dex.factory;
export const WETH = env(process.env.NEXT_PUBLIC_WETH) ?? here.native.wrapped;
export const USD_FEED = env(process.env.NEXT_PUBLIC_USD_FEED) ?? here.usdFeed ?? null;

export const SCAN = here.explorer.url;
/** Where verified source code can be read. */
export const CODE = here.blockscout ? `${here.blockscout}/address` : `${SCAN}/address`;
export const FAUCET = here.faucet;

export const DAY = 86_400;
export const LOCKS = [
  { label: "1 month", seconds: 30 * DAY },
  { label: "3 months", seconds: 90 * DAY },
  { label: "6 months", seconds: 180 * DAY },
  { label: "1 year", seconds: 365 * DAY },
] as const;

export const pairAbi = parseAbi([
  "function getReserves() view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)",
  "function token0() view returns (address)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
]);

export const factoryAbi = parseAbi(["function getPair(address, address) view returns (address)"]);

export const ownerAbi = parseAbi(["function owner() view returns (address)"]);

export const routerAbi = parseAbi([
  "function swapExactETHForTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) payable returns (uint256[] amounts)",
  "function swapExactTokensForETH(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
]);

export const feedAbi = parseAbi(["function latestRoundData() view returns (uint80, int256, uint256, uint256, uint80)"]);

/** Plain-language reasons for every way the contracts can refuse. */
const REASONS: Record<string, string> = {
  BadName: "Give the token a name of 1 to 32 characters.",
  BadSymbol: "Give the token a symbol of 1 to 11 characters.",
  BadSupply: "The supply must be between 1,000 and 1 trillion tokens.",
  ShareTooHigh: "You can keep at most 20% of the supply.",
  BadLockTime: "Pick a lock between 1 month and 5 years.",
  NotEnoughEth: `Put at least 0.0001 ${here.native.symbol} into the pool.`,
  NotAZeuraToken: "This token wasn't launched with Zeura.",
  StillLocked: "The liquidity is still locked.",
  NotOwner: "Only the wallet that launched this token can do that.",
  AlreadyWithdrawn: "This liquidity has already been taken out.",
  BadUnlockTime: "The new date must be later than the current one.",
  NotTheCreator: "Only the wallet that launched this token can do that.",
  ImageTooBig: "That picture is too big. Try a smaller one.",
  NotAnImage: "Use a PNG, JPG, GIF or WebP picture.",
  DescriptionTooLong: "Keep the description to 280 characters.",
  BadWebsite: "The website must start with https:// and have no spaces.",
  BadXHandle: "Use the X username only: letters, numbers and _, without the @.",
  NoWallets: "Add at least one wallet.",
  TooManyWallets: "Send to at most 500 wallets at a time.",
  ZeroAmount: "Each wallet needs to get more than nothing.",
  BadWalletList: "Remove repeated wallets, and your own wallet, from the list.",
  ERC20InsufficientBalance: "You don't have that many tokens.",
  ERC20InsufficientAllowance: "Approve the tokens first.",
};

export const revertName = (e: unknown) => {
  const r = e instanceof BaseError ? e.walk((x) => x instanceof ContractFunctionRevertedError) : null;
  return r instanceof ContractFunctionRevertedError ? (r.data?.errorName ?? null) : null;
};

export function errorText(e: unknown): string {
  const name = revertName(e);
  if (name && REASONS[name]) return REASONS[name];
  const all = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  if (/INSUFFICIENT_OUTPUT_AMOUNT/.test(all)) return "The price moved before your trade landed. Try again.";
  if (/EXPIRED/.test(all)) return "That took too long. Try again.";
  if (/INSUFFICIENT_(INPUT|LIQUIDITY)/.test(all)) return "That amount is too small or too large for this pool.";
  if (/user rejected|user denied|UserRejected/i.test(all)) return "You cancelled it in your wallet.";
  if (/insufficient funds|exceeds the balance/i.test(all)) return `Your wallet doesn't have enough ${here.native.symbol} for this and the network fee.`;
  if (/already pending/i.test(all)) return "Your wallet has a request waiting. Open it to continue.";
  return name ? "The contract refused that." : "That didn't go through. Please try again.";
}
