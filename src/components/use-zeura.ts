"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { erc20Abi, zeroAddress, type Abi, type Address, type Hash, type TransactionReceipt } from "viem";
import { useConnection } from "wagmi";
import { getBalance, readContract, readContracts, simulateContract, waitForTransactionReceipt, writeContract } from "wagmi/actions";
import { launcherAbi, lockerAbi, profilesAbi } from "@/lib/abi";
import { CHAIN, LAUNCHER, LOCKER, PROFILES, USD_FEED, errorText, feedAbi, pairAbi, revertName } from "@/lib/onchain";
import { chain, wagmi } from "@/lib/wagmi";

const chainId = chain.id;
const LIST = 48;

export type Launch = {
  id: bigint;
  token: Address;
  pair: Address;
  creator: Address;
  createdAt: number;
  creatorShare: number;
  supply: bigint;
  ethToPool: bigint;
  lockId: bigint;
  name: string;
  symbol: string;
  reserveToken: bigint;
  reserveEth: bigint;
  lpSupply: bigint;
  lpBurned: bigint;
  locked: bigint;
  lock: { owner: Address; unlockAt: number; withdrawn: boolean; amount: bigint };
  /** Where the token's picture is stored, or null. Its URL is /img/<token>?v=<picture>. */
  picture: Address | null;
  about: { description: string; website: string; x: string } | null;
};

type Raw = Pick<Launch, "id" | "token" | "pair" | "creator" | "createdAt" | "creatorShare" | "supply" | "ethToPool" | "lockId">;

const ok = <T>(r: { status: string; result?: unknown } | undefined, fallback: T): T => (r?.status === "success" ? (r.result as T) : fallback);

/** Adds names, pool reserves and lock details to launches, in one batch of reads. */
async function enrich(raw: Raw[]): Promise<Launch[]> {
  if (!raw.length || !LOCKER) return [];
  const calls = raw.flatMap((l) => [
    { address: l.token, abi: erc20Abi, functionName: "name" },
    { address: l.token, abi: erc20Abi, functionName: "symbol" },
    { address: l.pair, abi: pairAbi, functionName: "getReserves" },
    { address: l.pair, abi: pairAbi, functionName: "token0" },
    { address: l.pair, abi: pairAbi, functionName: "totalSupply" },
    { address: l.pair, abi: pairAbi, functionName: "balanceOf", args: [zeroAddress] },
    { address: LOCKER, abi: lockerAbi, functionName: "totalLocked", args: [l.pair] },
    { address: LOCKER, abi: lockerAbi, functionName: "getLock", args: [l.lockId] },
    ...(PROFILES ? [{ address: PROFILES, abi: profilesAbi, functionName: "getProfile", args: [l.token] }] : []),
  ]);
  const per = PROFILES ? 9 : 8;
  const r = await readContracts(wagmi, { contracts: calls.map((c) => ({ ...c, chainId })) as never, allowFailure: true });
  return raw.map((l, i) => {
    const at = (k: number) => r[i * per + k] as { status: string; result?: unknown };
    const [r0, r1] = ok<readonly [bigint, bigint, number]>(at(2), [0n, 0n, 0]);
    const tokenFirst = ok<Address>(at(3), l.token).toLowerCase() === l.token.toLowerCase();
    const lock = ok<{ owner: Address; unlockAt: bigint | number; withdrawn: boolean; amount: bigint }>(at(7), {
      owner: l.creator, unlockAt: 0, withdrawn: false, amount: 0n,
    });
    return {
      ...l,
      name: ok(at(0), "Unknown"),
      symbol: ok(at(1), "?"),
      reserveToken: tokenFirst ? r0 : r1,
      reserveEth: tokenFirst ? r1 : r0,
      lpSupply: ok(at(4), 0n),
      lpBurned: ok(at(5), 0n),
      locked: ok(at(6), 0n),
      lock: { ...lock, unlockAt: Number(lock.unlockAt) },
      ...profileOf(PROFILES ? at(8) : undefined),
    };
  });
}

function profileOf(r: { status: string; result?: unknown } | undefined): Pick<Launch, "picture" | "about"> {
  const p = ok<{ image: Address; description: string; website: string; x: string } | null>(r, null);
  if (!p) return { picture: null, about: null };
  const about = p.description || p.website || p.x ? { description: p.description, website: p.website, x: p.x } : null;
  return { picture: p.image === zeroAddress ? null : p.image, about };
}

const toRaw = (id: bigint, l: { token: Address; pair: Address; creator: Address; createdAt: bigint | number; creatorShare: number; supply: bigint; ethToPool: bigint; lockId: bigint }): Raw => ({
  id, token: l.token, pair: l.pair, creator: l.creator, createdAt: Number(l.createdAt),
  creatorShare: Number(l.creatorShare), supply: l.supply, ethToPool: l.ethToPool, lockId: l.lockId,
});

async function byIds(ids: bigint[]): Promise<Launch[]> {
  if (!LAUNCHER || !ids.length) return [];
  const r = await readContracts(wagmi, {
    contracts: ids.map((id) => ({ address: LAUNCHER!, abi: launcherAbi, functionName: "getLaunch" as const, args: [id] as const, chainId })),
    allowFailure: false,
  });
  return enrich(r.map((l, i) => toRaw(ids[i]!, l)));
}

/** The newest launches, newest first. */
export function useLaunches() {
  return useQuery({
    queryKey: ["chain", "launches"],
    enabled: !!LAUNCHER,
    refetchInterval: 20_000,
    placeholderData: (old) => old,
    queryFn: async () => {
      const count = await readContract(wagmi, { address: LAUNCHER!, abi: launcherAbi, functionName: "launchCount", chainId });
      const ids: bigint[] = [];
      for (let i = count; i > 0n && ids.length < LIST; i--) ids.push(i - 1n);
      return { count, launches: await byIds(ids) };
    },
  });
}

/** One launch by its token address, or null if Zeura didn't make it. */
export function useLaunch(token: Address) {
  return useQuery({
    queryKey: ["chain", "launch", token],
    enabled: !!LAUNCHER,
    refetchInterval: 15_000,
    placeholderData: (old) => old,
    queryFn: async () => {
      try {
        const [id, l] = await readContract(wagmi, { address: LAUNCHER!, abi: launcherAbi, functionName: "launchOf", args: [token], chainId });
        return (await enrich([toRaw(id, l)]))[0] ?? null;
      } catch (e) {
        if (revertName(e) === "NotAZeuraToken") return null;
        throw e;
      }
    },
  });
}

/** Launches made by the connected wallet. */
export function useMine() {
  const { address } = useConnection();
  return useQuery({
    queryKey: ["chain", "mine", address],
    enabled: !!LAUNCHER && !!address,
    refetchInterval: 20_000,
    queryFn: async () => {
      const ids = await readContract(wagmi, { address: LAUNCHER!, abi: launcherAbi, functionName: "launchesOf", args: [address!], chainId });
      return byIds([...ids].reverse());
    },
  });
}

/** The connected wallet's ETH, and its balance of one token. */
export function useFunds(token?: Address) {
  const { address } = useConnection();
  return useQuery({
    queryKey: ["chain", "funds", address, token],
    enabled: !!address,
    refetchInterval: 15_000,
    queryFn: async () => {
      const eth = (await getBalance(wagmi, { address: address!, chainId })).value;
      const tokens = token ? await readContract(wagmi, { address: token, abi: erc20Abi, functionName: "balanceOf", args: [address!], chainId }) : 0n;
      return { eth, tokens };
    },
  });
}

/** The chain's coin in dollars, from Chainlink, where the chain has a feed. */
export function useEthUsd() {
  return useQuery({
    queryKey: ["ethusd"],
    enabled: !!USD_FEED,
    refetchInterval: 60_000,
    staleTime: 60_000,
    queryFn: async () => {
      const r = await readContract(wagmi, { address: USD_FEED!, abi: feedAbi, functionName: "latestRoundData", chainId });
      return Number(r[1]) / 1e8;
    },
  });
}

/** The time now in seconds, ticking each `ms`. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export type Step = { label: string; address: Address; abi: Abi; functionName: string; args?: readonly unknown[]; value?: bigint; afterApproval?: boolean };
type State = { busy: string | null; error: string | null; done: string | null; hash: Hash | null };
const IDLE: State = { busy: null, error: null, done: null, hash: null };

/** Runs wallet steps in order. Each is tried against the chain first, so a doomed one costs nothing. */
export function useSteps() {
  const { address } = useConnection();
  const queries = useQueryClient();
  const [state, setState] = useState<State>(IDLE);

  async function run(prepare: () => Promise<Step[]> | Step[], done: string): Promise<TransactionReceipt | null> {
    if (state.busy || !address) return null;
    setState({ ...IDLE, busy: "Getting ready…" });
    let hash: Hash | null = null;
    try {
      const steps = await prepare();
      let receipt: TransactionReceipt | null = null;
      for (const [i, s] of steps.entries()) {
        const n = steps.length > 1 ? `Step ${i + 1} of ${steps.length}: ` : "";
        setState({ ...IDLE, busy: `${n}${s.label}. Check your wallet…` });
        const call = { address: s.address, abi: s.abi, functionName: s.functionName, args: s.args, value: s.value, account: address, chainId };
        for (let tries = 0; ; tries++) {
          try {
            await simulateContract(wagmi, call as never);
            break;
          } catch (e) {
            // Public nodes can lag a moment behind the approval that was just confirmed.
            const lag = revertName(e) === "ERC20InsufficientAllowance" || /TRANSFER_FROM_FAILED/.test(String(e));
            if (!s.afterApproval || tries >= 6 || !lag) throw e;
            await new Promise((r) => setTimeout(r, 1500));
          }
        }
        hash = await writeContract(wagmi, call as never);
        setState({ ...IDLE, busy: `${n}Waiting for ${CHAIN.name} to confirm…`, hash });
        receipt = await waitForTransactionReceipt(wagmi, { hash, chainId });
        if (receipt.status !== "success") throw new Error("Transaction failed");
      }
      setState({ ...IDLE, done, hash });
      void queries.invalidateQueries({ queryKey: ["chain"] });
      setTimeout(() => void queries.invalidateQueries({ queryKey: ["chain"] }), 4000);
      return receipt;
    } catch (e) {
      setState({ ...IDLE, error: errorText(e), hash });
      return null;
    }
  }
  return { ...state, run, clear: () => setState(IDLE) };
}
