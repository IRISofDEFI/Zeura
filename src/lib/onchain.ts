import { BaseError, ContractFunctionRevertedError, parseAbi, type Address } from "viem";

const env = (v: string | undefined) => (v && /^0x[0-9a-fA-F]{40}$/.test(v) ? (v as Address) : null);

/** Zeura's own contracts on Base Sepolia. The variables only override them for local testing. */
export const LAUNCHER = env(process.env.NEXT_PUBLIC_LAUNCHER) ?? ("0xfdecf9e5f93593abfc0bcb852837bb68be21756b" as Address);
export const LOCKER = env(process.env.NEXT_PUBLIC_LOCKER) ?? ("0xf072041463b4c0ffcd681f8c3353aa76ecb392fe" as Address);

/** Uniswap V2 on Base Sepolia, and Base's WETH. */
export const ROUTER = env(process.env.NEXT_PUBLIC_ROUTER) ?? ("0x1689E7B1F10000AE47eBfE339a4f69dECd19F602" as Address);
export const FACTORY = env(process.env.NEXT_PUBLIC_FACTORY) ?? ("0x7Ae58f10f7849cA6F5fB71b7f45CB416c9204b1e" as Address);
export const WETH = env(process.env.NEXT_PUBLIC_WETH) ?? ("0x4200000000000000000000000000000000000006" as Address);
/** Chainlink ETH/USD on Base Sepolia, for showing dollar values. */
export const ETH_USD = env(process.env.NEXT_PUBLIC_ETH_USD) ?? ("0x4aDC67696bA383F43DD60A9e78F2C97Fbbfc7cb1" as Address);

export const SCAN = "https://sepolia.basescan.org";
export const CODE = "https://base-sepolia.blockscout.com/address";
export const FAUCET = "https://docs.base.org/get-started/get-funds";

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
  NotEnoughEth: "Put at least 0.0001 ETH into the pool.",
  NotAZeuraToken: "This token wasn't launched with Zeura.",
  StillLocked: "The liquidity is still locked.",
  NotOwner: "Only the wallet that launched this token can do that.",
  AlreadyWithdrawn: "This liquidity has already been taken out.",
  BadUnlockTime: "The new date must be later than the current one.",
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
  if (/insufficient funds|exceeds the balance/i.test(all)) return "Your wallet doesn't have enough test ETH for this and the network fee.";
  if (/already pending/i.test(all)) return "Your wallet has a request waiting. Open it to continue.";
  return name ? "The contract refused that." : "That didn't go through. Please try again.";
}
