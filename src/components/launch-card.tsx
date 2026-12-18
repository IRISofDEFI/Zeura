"use client";
import Link from "next/link";
import { CHAIN, COIN } from "@/lib/onchain";
import { ago, amount, date, left, small, usd } from "@/lib/format";
import { lockedPercent, priceInEth } from "@/lib/math";
import { sinceLaunch } from "@/lib/ui";
import { Fig, TokenPic } from "./pic";
import { MiniRing } from "./seal";
import type { Launch } from "./use-zeura";

/** Facts about a launch that every page shows the same way. */
export function facts(l: Launch, ethUsd: number | undefined) {
  const price = priceInEth(l.reserveToken, l.reserveEth);
  const cap = price * (Number(l.supply) / 1e18);
  const start = l.ethToPool && l.supply ? Number(l.ethToPool) / (Number(l.supply) * (1 - l.creatorShare / 100)) : 0;
  const pct = lockedPercent(l.locked, l.lpBurned, l.lpSupply);
  return {
    price, cap, pct,
    change: start ? (price / start - 1) * 100 : 0,
    capUsd: ethUsd ? cap * ethUsd : undefined,
    priceUsd: ethUsd ? price * ethUsd : undefined,
  };
}

/** How much of the lock is still to run, from 1 at launch to 0 at the end. */
export const lockLeft = (l: Launch, now: number) =>
  l.lock.withdrawn || now >= l.lock.unlockAt ? 0 : (l.lock.unlockAt - now) / Math.max(1, l.lock.unlockAt - l.createdAt);

/** What the seal shows for a launch. */
export function sealOf(l: Launch, now: number) {
  const pct = lockedPercent(l.locked, l.lpBurned, l.lpSupply);
  const ended = now >= l.lock.unlockAt;
  return {
    fill: lockLeft(l, now),
    top: `${l.name}   ${l.symbol}`.slice(0, 40),
    bottom: `Read live from ${CHAIN.name}`,
    big: l.lock.withdrawn ? "Out" : ended ? "Ended" : pct >= 99.995 ? "100%" : `${pct.toFixed(1)}%`,
    end: l.lock.withdrawn ? undefined : l.lock.unlockAt,
    under: l.lock.withdrawn ? "The creator took it out" : ended ? `Ended ${date(l.lock.unlockAt)}` : `until ${date(l.lock.unlockAt)}`,
    bad: l.lock.withdrawn || ended,
    label: l.lock.withdrawn
      ? `${l.name}: liquidity taken out`
      : `${l.name}: ${pct >= 99.995 ? "100" : pct.toFixed(1)}% of liquidity locked until ${date(l.lock.unlockAt)}`,
  };
}

export const priceText = (f: ReturnType<typeof facts>) => (f.priceUsd !== undefined ? usd(f.priceUsd) : `${small(f.price)} ${COIN}`);

/** One launch as a row in a list. */
export function LaunchRow({ l, now, ethUsd }: { l: Launch; now: number; ethUsd?: number }) {
  const f = facts(l, ethUsd);
  const ended = l.lock.withdrawn || now >= l.lock.unlockAt;
  const since = sinceLaunch(f.change);
  return (
    <li>
      <Link
        href={`/token/${l.token}`}
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 border-b border-line px-1 py-4 transition-colors hover:bg-panel md:grid-cols-[auto_minmax(0,2.2fr)_repeat(4,minmax(0,1fr))_20px] md:gap-5 md:px-2"
      >
        <MiniRing fill={lockLeft(l, now)} bad={ended}>
          <TokenPic token={l.token} picture={l.picture} symbol={l.symbol} className="size-full text-xl" />
        </MiniRing>
        <div className="min-w-0">
          <p className="truncate font-display text-[24px] leading-tight">{l.name}</p>
          <p className="truncate text-[14px] text-mute">{l.symbol}, launched {ago(l.createdAt, now)}</p>
        </div>
        <div className="hidden md:block">
          <p className={`font-semibold ${ended ? "text-bad" : ""}`}>{l.lock.withdrawn ? "Taken out" : ended ? "Lock ended" : `${f.pct >= 99.995 ? "100" : f.pct.toFixed(1)}%`}</p>
          <p className="text-[13px] text-mute">of the liquidity</p>
        </div>
        <div className="hidden md:block">
          <p className="font-semibold">{date(l.lock.unlockAt).replace(/ (\w{3})\w* /, " $1 ")}</p>
          <p className="text-[13px] text-mute">{ended ? "unlocked" : `in ${left(l.lock.unlockAt, now)}`}</p>
        </div>
        <div className="text-right md:text-left">
          <p className="font-semibold"><Fig text={priceText(f)} /></p>
          <p className={`text-[13px] ${since.tone}`}>{since.text}</p>
        </div>
        <div className="hidden md:block">
          <p className="font-semibold">{amount(l.reserveEth)} {COIN}</p>
          <p className="text-[13px] text-mute">in the pool</p>
        </div>
        <svg viewBox="0 0 24 24" className="hidden size-5 text-soft md:block" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m9 6 6 6-6 6" /></svg>
      </Link>
    </li>
  );
}

/** Column names above a list of launches, on wide screens. */
export function LedgerHead() {
  return (
    <div aria-hidden className="hidden grid-cols-[auto_minmax(0,2.2fr)_repeat(4,minmax(0,1fr))_20px] gap-5 border-b border-line px-2 py-2.5 text-[13px] text-soft md:grid">
      <span className="w-13" />
      <span>Token</span>
      <span>Locked</span>
      <span>Unlocks</span>
      <span>Price</span>
      <span>Pool</span>
      <span />
    </div>
  );
}
