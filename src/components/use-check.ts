"use client";
import { useQuery } from "@tanstack/react-query";
import { erc20Abi, getAddress, zeroAddress, type Address, type Hex } from "viem";
import { getBytecode, getStorageAt, readContracts } from "wagmi/actions";
import { checks, OWNER, UPGRADE, powersIn, selectors, type Facts } from "@/lib/check";
import { amount } from "@/lib/format";
import { lockedPercent } from "@/lib/math";
import { CHAIN, COIN, FACTORY, LOCKER, WETH, factoryAbi, ownerAbi, pairAbi } from "@/lib/onchain";
import { lockerAbi } from "@/lib/abi";
import { chain, wagmi } from "@/lib/wagmi";
import type { Launch } from "./use-zeura";

const chainId = chain.id;
const DEAD = "0x000000000000000000000000000000000000dEaD" as Address;
/** Where proxies keep the address of their real code: EIP-1967, and the older ZeppelinOS slot (USDC uses it). */
const IMPL_SLOTS = [
  "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc",
  "0x7050c9e0f4ca769c69bd3a8ef740bc37934f8e2c036e5a723fd8ee048ed3f8c3",
] as const;

export type TokenInfo = {
  name: string;
  symbol: string;
  decimals: number;
  supply: bigint;
  pair: Address | null;
  reserveToken: bigint;
  reserveEth: bigint;
};

const ok = <T>(r: { status: string; result?: unknown } | undefined, fallback: T): T => (r?.status === "success" ? (r.result as T) : fallback);

/** Basic facts about any token, and its pool with the chain's coin. Null if it isn't a token. */
export function useTokenInfo(token: Address, enabled = true) {
  return useQuery({
    queryKey: ["chain", "info", token],
    enabled,
    refetchInterval: 20_000,
    placeholderData: (old) => old,
    queryFn: async (): Promise<TokenInfo | null> => {
      const code = await getBytecode(wagmi, { address: token, chainId });
      if (!code || code === "0x") return null;
      const r = await readContracts(wagmi, {
        allowFailure: true,
        contracts: [
          { address: token, abi: erc20Abi, functionName: "name", chainId },
          { address: token, abi: erc20Abi, functionName: "symbol", chainId },
          { address: token, abi: erc20Abi, functionName: "decimals", chainId },
          { address: token, abi: erc20Abi, functionName: "totalSupply", chainId },
          { address: FACTORY, abi: factoryAbi, functionName: "getPair", args: [token, WETH], chainId },
        ],
      });
      if (r[3]?.status !== "success") return null; // no totalSupply: not a token
      const pair = ok<Address>(r[4], zeroAddress);
      let reserveToken = 0n;
      let reserveEth = 0n;
      if (pair !== zeroAddress) {
        const p = await readContracts(wagmi, {
          allowFailure: true,
          contracts: [
            { address: pair, abi: pairAbi, functionName: "getReserves", chainId },
            { address: pair, abi: pairAbi, functionName: "token0", chainId },
          ],
        });
        const [r0, r1] = ok<readonly [bigint, bigint, number]>(p[0], [0n, 0n, 0]);
        const first = ok<Address>(p[1], token).toLowerCase() === token.toLowerCase();
        [reserveToken, reserveEth] = first ? [r0, r1] : [r1, r0];
      }
      return {
        name: ok(r[0], "Unknown"),
        symbol: ok(r[1], "?"),
        decimals: Number(ok(r[2], 18)),
        supply: ok(r[3], 0n),
        pair: pair === zeroAddress ? null : pair,
        reserveToken,
        reserveEth,
      };
    },
  });
}

/** Everything a buyer should know, checked from the token's code, its pool and an explorer. */
export function useChecks(token: Address, info: TokenInfo | null | undefined, launch: Launch | null | undefined, now: number) {
  const ready = info !== undefined && launch !== undefined;
  const q = useQuery({
    queryKey: ["chain", "checks", token, !!launch],
    enabled: ready && !!info,
    refetchInterval: 60_000,
    placeholderData: (old) => old,
    queryFn: async () => {
      // The code: a proxy's real code sits at the address in its EIP-1967 slot.
      const own = (await getBytecode(wagmi, { address: token, chainId })) ?? "0x";
      const slots = await Promise.all(IMPL_SLOTS.map((slot) => getStorageAt(wagmi, { address: token, slot, chainId }).catch(() => undefined)));
      const slot = slots.find((s) => s && BigInt(s) !== 0n);
      const impl = slot ? getAddress(`0x${slot.slice(-40)}`) : null;
      const code = impl ? ((await getBytecode(wagmi, { address: impl, chainId })) ?? "0x") : own;
      const ownSelectors = selectors(own as Hex);
      const upgradeable = !!impl || UPGRADE.some((s) => ownSelectors.has(s));
      const hasOwner = selectors(code as Hex).has(OWNER) || ownSelectors.has(OWNER);

      // The pool: how much of it is burned or in Zeura's locker.
      const pair = launch?.pair ?? info?.pair ?? null;
      const r = (await readContracts(wagmi, {
        allowFailure: true,
        contracts: [
          { address: token, abi: ownerAbi, functionName: "owner", chainId },
          ...(pair
            ? [
                { address: pair, abi: pairAbi, functionName: "totalSupply", chainId },
                { address: pair, abi: pairAbi, functionName: "balanceOf", args: [zeroAddress], chainId },
                { address: pair, abi: pairAbi, functionName: "balanceOf", args: [DEAD], chainId },
                ...(LOCKER ? [{ address: LOCKER, abi: lockerAbi, functionName: "totalLocked", args: [pair], chainId }] : []),
              ]
            : []),
        ] as never,
      })) as { status: string; result?: unknown }[];
      const owner = !hasOwner && r[0]?.status !== "success" ? null : ok<Address>(r[0], zeroAddress);
      const lp = pair ? ok<bigint>(r[1], 0n) : 0n;
      const burned = pair ? ok<bigint>(r[2], 0n) + ok<bigint>(r[3], 0n) : 0n;
      const locked = pair && LOCKER ? ok<bigint>(r[4], 0n) : 0n;

      const extra = (await fetch(`/api/extra/${token}`).then((x) => (x.ok ? x.json() : null)).catch(() => null)) as { top10: number | null; published: boolean | null } | null;

      return {
        powers: powersIn(code as Hex),
        owner: owner === null ? null : owner === zeroAddress ? ("none" as const) : owner,
        upgradeable,
        lockedPct: pair ? lockedPercent(locked, burned, lp) : null,
        burnedPct: pair && lp ? (Number(burned) / Number(lp)) * 100 : 0,
        top10: extra?.top10 ?? null,
        published: extra?.published ?? null,
      };
    },
  });

  const facts: Facts | null = q.data
    ? {
        ...q.data,
        zeura: launch
          ? { unlockAt: launch.lock.unlockAt, withdrawn: launch.lock.withdrawn, creatorShare: launch.creatorShare, supply: amount(launch.supply) }
          : null,
        dex: CHAIN.dex.name,
        coin: COIN,
      }
    : null;
  return { ...q, list: facts ? checks(facts, now) : null };
}
