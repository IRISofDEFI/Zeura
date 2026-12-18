/** Chain reads done on the server, for the badge, share cards, pictures and extra checks. */
import { createPublicClient, erc20Abi, fallback, getAddress, http, isAddress, zeroAddress, type Address } from "viem";
import { here } from "@/chains";
import { launcherAbi, lockerAbi, profilesAbi } from "./abi";
import { FACTORY, LAUNCHER, LOCKER, PROFILES, WETH, factoryAbi, pairAbi } from "./onchain";
import { pictureType } from "./picture";

const local = process.env.NEXT_PUBLIC_RPC;
export const reader = createPublicClient({
  chain: here.viem,
  transport: local ? http(local) : fallback(here.rpcs.map((u) => http(u, { timeout: 8_000 }))),
  batch: { multicall: true },
});

export const DEAD = "0x000000000000000000000000000000000000dEaD" as Address;

/** Tokens whose pictures this site won't show, for pictures reported as abusive. */
const hidden = new Set((process.env.HIDDEN_TOKENS ?? "").split(",").map((a) => a.trim().toLowerCase()).filter(Boolean));
export const isHidden = (token: Address) => hidden.has(token.toLowerCase());

export function parseToken(raw: string): Address | null {
  return isAddress(raw) ? getAddress(raw) : null;
}

export type Summary = {
  token: Address;
  name: string;
  symbol: string;
  zeura: boolean;
  /** Share of LP tokens burned or in Zeura's locker, or null with no pool. */
  lockedPct: number | null;
  unlockAt: number | null;
  withdrawn: boolean;
  createdAt: number | null;
  picture: Address | null;
};

/** The few facts a badge or link preview needs. Null if it isn't a token. */
export async function summary(token: Address): Promise<Summary | null> {
  const [name, symbol] = await Promise.all([
    reader.readContract({ address: token, abi: erc20Abi, functionName: "name" }).catch(() => null),
    reader.readContract({ address: token, abi: erc20Abi, functionName: "symbol" }).catch(() => null),
  ]);
  if (name === null && symbol === null) return null;
  const base = { token, name: name ?? "Unknown", symbol: symbol ?? "?", unlockAt: null, withdrawn: false, createdAt: null, picture: null };

  const launch = LAUNCHER
    ? await reader.readContract({ address: LAUNCHER, abi: launcherAbi, functionName: "launchOf", args: [token] }).catch(() => null)
    : null;
  const pair = launch ? launch[1].pair : await reader.readContract({ address: FACTORY, abi: factoryAbi, functionName: "getPair", args: [token, WETH] }).catch(() => zeroAddress);
  if (pair === zeroAddress) return { ...base, zeura: false, lockedPct: null };

  const [lpSupply, burned, dead, locked] = await Promise.all([
    reader.readContract({ address: pair, abi: pairAbi, functionName: "totalSupply" }),
    reader.readContract({ address: pair, abi: pairAbi, functionName: "balanceOf", args: [zeroAddress] }),
    reader.readContract({ address: pair, abi: pairAbi, functionName: "balanceOf", args: [DEAD] }),
    LOCKER ? reader.readContract({ address: LOCKER, abi: lockerAbi, functionName: "totalLocked", args: [pair] }) : 0n,
  ]);
  const lockedPct = lpSupply ? (Number(burned + dead + locked) / Number(lpSupply)) * 100 : 0;
  if (!launch) return { ...base, zeura: false, lockedPct };

  const [, l] = launch;
  const lock = await reader.readContract({ address: LOCKER!, abi: lockerAbi, functionName: "getLock", args: [l.lockId] });
  const profile = PROFILES ? await reader.readContract({ address: PROFILES, abi: profilesAbi, functionName: "getProfile", args: [token] }).catch(() => null) : null;
  return {
    ...base,
    zeura: true,
    lockedPct,
    unlockAt: Number(lock.unlockAt),
    withdrawn: lock.withdrawn,
    createdAt: Number(l.createdAt),
    picture: profile && profile.image !== zeroAddress && !isHidden(token) ? profile.image : null,
  };
}

/** A token's picture bytes and type, if it has one we can show. */
export async function picture(token: Address): Promise<{ bytes: Uint8Array; type: string } | null> {
  if (!PROFILES || isHidden(token)) return null;
  const hex = await reader.readContract({ address: PROFILES, abi: profilesAbi, functionName: "imageOf", args: [token] }).catch(() => "0x" as const);
  if (hex === "0x") return null;
  const bytes = Uint8Array.from(Buffer.from(hex.slice(2), "hex"));
  const type = pictureType(bytes);
  return type ? { bytes, type } : null;
}

/** Turns text from a token's contract into safe XML or HTML text. */
export const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
