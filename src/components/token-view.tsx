"use client";
import Link from "next/link";
import { useState } from "react";
import { erc20Abi, isAddressEqual, type Address } from "viem";
import { useConnection } from "wagmi";
import { getBlock, readContract } from "wagmi/actions";
import { lockerAbi } from "@/lib/abi";
import { amount, cut, date, eth, left, small, usd } from "@/lib/format";
import { amountOut, lockProgress, parseAmount, priceImpact, withSlippage } from "@/lib/math";
import { CODE, LAUNCHER, LOCKER, ROUTER, SCAN, WETH, routerAbi } from "@/lib/onchain";
import { chain, wagmi } from "@/lib/wagmi";
import { Avatar, Chip, CopyButton, Empty, LockBar, LockIcon, StepNote, panel } from "./bits";
import { facts } from "./launch-card";
import { useEthUsd, useFunds, useLaunch, useNow, useSteps, type Launch } from "./use-zeura";
import { WalletButton } from "./wallet";

export function TokenView({ token }: { token: Address }) {
  const { data: l, isPending, isError, refetch } = useLaunch(token);
  const { data: ethUsd } = useEthUsd();
  const now = useNow();

  if (!LAUNCHER) return <Empty title="Not live yet" text="Zeura's contracts haven't been deployed on Base Sepolia yet." />;
  if (isError && l === undefined)
    return (
      <p className="py-10 text-mute">
        Couldn&apos;t reach Base Sepolia. <button type="button" onClick={() => void refetch()} className="text-lime underline">Try again</button>
      </p>
    );
  if (isPending) return <div className="my-10 h-96 animate-pulse rounded-2xl bg-panel" aria-busy />;
  if (!l)
    return (
      <div className="py-10">
        <Empty title="Not a Zeura token" text="This address wasn't launched with Zeura, so there's no lock to prove." action={{ href: "/", label: "See Zeura launches" }} />
      </div>
    );

  const f = facts(l, ethUsd);
  const ended = now >= l.lock.unlockAt;
  return (
    <div className="py-8">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar symbol={l.symbol} size="h-14 w-14 text-2xl" />
        <div className="min-w-0">
          <h1 className="font-display text-4xl leading-tight md:text-5xl">
            {l.name} <span className="font-sans text-xl text-mute">{l.symbol}</span>
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-mute">
            <span className="font-mono">{cut(l.token)}</span>
            <CopyButton text={l.token} label="Copy address" />
            <a className="text-lime hover:underline" href={`${SCAN}/token/${l.token}`} target="_blank" rel="noreferrer">Basescan</a>
          </p>
        </div>
      </div>

      <div className="mt-8 grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="grid gap-5">
          <Proof l={l} now={now} pct={f.pct} ended={ended} />
          <section className={panel} aria-labelledby="pool">
            <h2 id="pool" className="font-display text-2xl">The pool</h2>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-[14px] sm:grid-cols-4">
              <Stat k="Price" v={f.priceUsd !== undefined ? usd(f.priceUsd) : `${small(f.price)} ETH`} sub={`${small(f.price)} ETH`} />
              <Stat k="Market cap" v={f.capUsd !== undefined ? usd(f.capUsd) : `${small(f.cap)} ETH`} />
              <Stat k="ETH in pool" v={eth(l.reserveEth)} sub={ethUsd ? usd((Number(l.reserveEth) / 1e18) * ethUsd) : undefined} />
              <Stat k={`${l.symbol} in pool`} v={amount(l.reserveToken)} />
            </dl>
            <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
              <a className="text-lime hover:underline" href={`${SCAN}/address/${l.pair}`} target="_blank" rel="noreferrer">Pool on Basescan</a>
              <a className="text-lime hover:underline" href={`${CODE}/${LOCKER}#code`} target="_blank" rel="noreferrer">Locker code</a>
              <a className="text-lime hover:underline" href={`${CODE}/${LAUNCHER}#code`} target="_blank" rel="noreferrer">Launcher code</a>
            </p>
          </section>
        </div>
        <div className="grid gap-5">
          <Trade l={l} />
          <CreatorPanel l={l} now={now} ended={ended} />
        </div>
      </div>
    </div>
  );
}

function Stat({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div>
      <dt className="text-mute">{k}</dt>
      <dd className="text-lg font-semibold">{v}</dd>
      {sub && <dd className="text-[13px] text-mute">{sub}</dd>}
    </div>
  );
}

/** The checks a buyer cares about, each read from the chain. */
function Proof({ l, now, pct, ended }: { l: Launch; now: number; pct: number; ended: boolean }) {
  const pctText = pct >= 99.99 ? "100%" : `${pct.toFixed(1)}%`;
  const checks: { k: string; v: string; good: boolean; why: string }[] = [
    { k: "Made with Zeura", v: "Yes", good: true, why: "Zeura's launcher created this token, so it runs Zeura's plain token code." },
    {
      k: "Liquidity locked",
      v: l.lock.withdrawn ? "Taken out" : ended ? "Lock ended" : pctText,
      good: !l.lock.withdrawn && !ended && pct >= 99,
      why: l.lock.withdrawn ? "The creator has taken the liquidity back out." : "Share of the pool's LP tokens that nobody can pull out. Uniswap burns a tiny amount forever; that counts too.",
    },
    {
      k: "Creator can take the liquidity",
      v: l.lock.withdrawn ? "Taken" : ended ? "Yes, now" : "Not yet",
      good: !l.lock.withdrawn && !ended,
      why: l.lock.withdrawn
        ? `The lock ended on ${date(l.lock.unlockAt)} and the creator took the liquidity out.`
        : ended
          ? `The lock ended on ${date(l.lock.unlockAt)}, so the creator can take it out at any time.`
          : `The locker only releases it to the creator after ${date(l.lock.unlockAt)}.`,
    },
    { k: "Creator can make more tokens", v: "No", good: true, why: `All ${amount(l.supply)} tokens were made at launch. The code has no way to make more.` },
    { k: "Fees or blocked wallets", v: "None", good: true, why: "Transfers are plain: no tax, no pause and no blocklist." },
    { k: "Creator kept", v: `${l.creatorShare}%`, good: l.creatorShare <= 10, why: "Of the supply, at launch. The rest went into the pool." },
  ];
  return (
    <section className={panel} aria-labelledby="proof">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="proof" className="font-display text-2xl">Proof for buyers</h2>
          <p className="text-[13px] text-mute">Read live from Base Sepolia, not typed in by anyone.</p>
        </div>
        {l.lock.withdrawn ? <Chip tone="bad">Liquidity taken out</Chip> : ended ? <Chip tone="bad"><LockIcon open /> Lock ended</Chip> : <Chip tone="lime"><LockIcon /> Liquidity locked</Chip>}
      </div>
      {!l.lock.withdrawn && (
        <div className="mt-5">
          <p className="mb-2 text-[14px]">Locked until <strong>{date(l.lock.unlockAt)}</strong></p>
          <LockBar progress={lockProgress(l.createdAt, l.lock.unlockAt, now)} unlockAt={l.lock.unlockAt} now={now} />
        </div>
      )}
      <ul className="mt-5 divide-y divide-line">
        {checks.map((c) => (
          <li key={c.k} className="flex items-start justify-between gap-4 py-3">
            <div>
              <p>{c.k}</p>
              <p className="text-[13px] text-mute">{c.why}</p>
            </div>
            <p className={`shrink-0 font-semibold ${c.good ? "text-lime" : "text-bad"}`}>{c.v}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const SLIPPAGE = 200n; // 2%

function Trade({ l }: { l: Launch }) {
  const { address, chainId } = useConnection();
  const { data: funds } = useFunds(l.token);
  const steps = useSteps();
  const [buy, setBuy] = useState(true);
  const [text, setText] = useState("");

  const value = parseAmount(text);
  const [rIn, rOut] = buy ? [l.reserveEth, l.reserveToken] : [l.reserveToken, l.reserveEth];
  const out = value ? amountOut(value, rIn, rOut) : 0n;
  const impact = value ? priceImpact(value, rIn) : 0;
  const have = buy ? funds?.eth : funds?.tokens;
  const problem =
    value === null && text ? "Type a number." :
    value && have !== undefined && value > have ? `You have ${buy ? eth(have) : `${amount(have)} ${l.symbol}`}.` :
    value && out === 0n ? "That's too small to trade." : null;
  const connected = !!address && chainId === chain.id;

  async function trade() {
    if (!value || !out || problem) return;
    const min = withSlippage(out, SLIPPAGE);
    const done = buy ? `Bought about ${amount(out)} ${l.symbol}.` : `Sold for about ${eth(out)}.`;
    const ok = await steps.run(async () => {
      // The chain's own clock, so a wrong clock on this computer can't make the trade expire.
      const deadline = (await getBlock(wagmi, { chainId: chain.id })).timestamp + 1200n;
      if (buy) {
        return [{ label: `Buy ${l.symbol}`, address: ROUTER, abi: routerAbi, functionName: "swapExactETHForTokens", args: [min, [WETH, l.token], address!, deadline], value }];
      }
      const allowed = await readContract(wagmi, { address: l.token, abi: erc20Abi, functionName: "allowance", args: [address!, ROUTER], chainId: chain.id });
      const sell = { label: `Sell ${l.symbol}`, address: ROUTER, abi: routerAbi, functionName: "swapExactTokensForETH", args: [value, min, [l.token, WETH], address!, deadline], afterApproval: allowed < value };
      // Approves this sale only, never an unlimited amount.
      return allowed < value ? [{ label: `Allow ${amount(value)} ${l.symbol}`, address: l.token, abi: erc20Abi, functionName: "approve", args: [ROUTER, value] }, sell] : [sell];
    }, done);
    if (ok) setText("");
  }

  return (
    <section className={panel} aria-labelledby="trade">
      <h2 id="trade" className="font-display text-2xl">Trade</h2>
      <div className="mt-4 flex gap-1 rounded-xl bg-raised p-1">
        {[true, false].map((b) => (
          <button key={String(b)} type="button" aria-pressed={buy === b} onClick={() => { setBuy(b); setText(""); steps.clear(); }}
            className={`min-h-10 flex-1 rounded-lg font-semibold ${buy === b ? "bg-ink text-black" : "text-mute hover:text-ink"}`}>
            {b ? "Buy" : "Sell"}
          </button>
        ))}
      </div>
      <label htmlFor="trade-amount" className="mt-4 block text-mute">{buy ? "Pay with ETH" : `Sell ${l.symbol}`}</label>
      <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-line bg-raised pr-2 focus-within:border-lime">
        <input id="trade-amount" value={text} onChange={(e) => { setText(e.target.value); steps.clear(); }} inputMode="decimal" placeholder="0.0" autoComplete="off"
          className="min-h-12 w-full min-w-0 bg-transparent px-4 text-lg outline-none" aria-describedby="trade-note" />
        {have !== undefined && have > 0n && (
          <button type="button" onClick={() => setText(buy ? (Number(have) / 1e18 * 0.95).toFixed(6) : (Number(have) / 1e18).toString())}
            className="min-h-8 rounded-full border border-line px-3 text-[13px] text-mute hover:text-ink">Max</button>
        )}
      </div>
      <p id="trade-note" className={`mt-2 min-h-5 text-[13px] ${problem ? "text-bad" : "text-mute"}`}>
        {problem ?? (out ? `You get about ${buy ? `${amount(out)} ${l.symbol}` : eth(out)}${impact >= 1 ? `, moving the price ${impact.toFixed(1)}%` : ""}.` : have !== undefined ? `You have ${buy ? eth(have) : `${amount(have)} ${l.symbol}`}.` : "")}
      </p>
      {impact >= 10 && !problem && <p className="text-[13px] text-bad">That&apos;s a big trade for this pool, so you&apos;ll get a worse price.</p>}
      <div className="mt-3">
        {connected ? (
          <button type="button" disabled={!value || !out || !!problem || !!steps.busy} onClick={() => void trade()}
            className="min-h-12 w-full rounded-full bg-lime text-base font-semibold text-black hover:bg-lime-up disabled:bg-raised disabled:text-mute">
            {steps.busy ? "Working…" : buy ? `Buy ${l.symbol}` : `Sell ${l.symbol}`}
          </button>
        ) : <WalletButton wide />}
      </div>
      <StepNote {...steps} />
      <p className="mt-3 text-[12px] text-mute">Trades go through Uniswap V2 and stop if the price moves more than 2% before they land.</p>
    </section>
  );
}

const EXTEND = [
  { label: "+1 month", s: 30 * 86_400 },
  { label: "+3 months", s: 90 * 86_400 },
  { label: "+1 year", s: 365 * 86_400 },
];

/** Only the wallet that launched the token sees this. */
function CreatorPanel({ l, now, ended }: { l: Launch; now: number; ended: boolean }) {
  const { address } = useConnection();
  const steps = useSteps();
  const [sure, setSure] = useState(false);
  if (!address || !isAddressEqual(address, l.lock.owner) || !LOCKER) return null;

  const call = (label: string, functionName: string, args: readonly unknown[], done: string) =>
    void steps.run(() => [{ label, address: LOCKER!, abi: lockerAbi, functionName, args }], done);

  return (
    <section className={panel} aria-labelledby="yours">
      <h2 id="yours" className="font-display text-2xl">You launched this</h2>
      {l.lock.withdrawn ? (
        <p className="mt-2 text-mute">You took the liquidity out. There&apos;s nothing left to manage.</p>
      ) : (
        <>
          <p className="mt-2 text-mute">
            {ended ? "The lock has ended. You can take the LP tokens back, and buyers will see that you did." : `Your LP tokens unlock in ${left(l.lock.unlockAt, now)}. A longer lock builds more trust.`}
          </p>
          <p className="mt-4 text-[14px] text-mute">Make the lock longer</p>
          <div className="mt-2 flex gap-2">
            {EXTEND.map((x) => (
              <button key={x.label} type="button" disabled={!!steps.busy}
                onClick={() => call("Extend the lock", "extend", [l.lockId, BigInt(Math.max(l.lock.unlockAt, now) + x.s)], "Lock extended.")}
                className="min-h-10 flex-1 rounded-full border border-line text-[14px] font-medium hover:border-mute disabled:opacity-60">
                {x.label}
              </button>
            ))}
          </div>
          {ended && (
            <div className="mt-4">
              {!sure ? (
                <button type="button" onClick={() => setSure(true)} className="min-h-11 w-full rounded-full border border-bad/60 font-semibold text-bad hover:bg-bad/10">Take out liquidity</button>
              ) : (
                <div className="rounded-xl bg-bad/10 p-4">
                  <p className="text-[14px] text-bad">This removes the pool&apos;s locked liquidity to your wallet. The proof page will show it was taken out.</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" disabled={!!steps.busy} onClick={() => call("Take out liquidity", "withdraw", [l.lockId], "Liquidity sent to your wallet.")}
                      className="min-h-10 flex-1 rounded-full bg-bad font-semibold text-black disabled:opacity-60">Yes, take it out</button>
                    <button type="button" onClick={() => setSure(false)} className="min-h-10 flex-1 rounded-full border border-line">Cancel</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
      <StepNote {...steps} />
      <p className="mt-3 text-[13px]"><Link className="text-lime hover:underline" href="/mine">All your launches</Link></p>
    </section>
  );
}
