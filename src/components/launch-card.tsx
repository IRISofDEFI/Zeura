"use client";
import Link from "next/link";
import { ago, eth, left, small, usd } from "@/lib/format";
import { lockedPercent, priceInEth } from "@/lib/math";
import { Avatar, Chip, LockIcon } from "./bits";
import type { Launch } from "./use-zeura";

/** Facts about a launch that every page shows the same way. */
export function facts(l: Launch, ethUsd: number | undefined) {
  const price = priceInEth(l.reserveToken, l.reserveEth);
  const cap = price * (Number(l.supply) / 1e18);
  const pct = lockedPercent(l.locked, l.lpBurned, l.lpSupply);
  return { price, cap, pct, capUsd: ethUsd ? cap * ethUsd : undefined, priceUsd: ethUsd ? price * ethUsd : undefined };
}

export function LaunchCard({ l, now, ethUsd }: { l: Launch; now: number; ethUsd?: number }) {
  const f = facts(l, ethUsd);
  const open = now >= l.lock.unlockAt || l.lock.withdrawn;
  return (
    <Link href={`/token/${l.token}`} className="group block rounded-2xl border border-line bg-panel p-5 transition-colors hover:border-mute">
      <div className="flex items-center gap-3">
        <Avatar symbol={l.symbol} />
        <div className="min-w-0">
          <p className="truncate font-display text-xl leading-tight">{l.name}</p>
          <p className="text-[13px] text-mute">
            {l.symbol} · {ago(l.createdAt, now)}
          </p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-[14px]">
        <div>
          <dt className="text-mute">Price</dt>
          <dd className="font-semibold">{f.priceUsd !== undefined ? usd(f.priceUsd) : `${small(f.price)} ETH`}</dd>
        </div>
        <div>
          <dt className="text-mute">Market cap</dt>
          <dd className="font-semibold">{f.capUsd !== undefined ? usd(f.capUsd) : `${small(f.cap)} ETH`}</dd>
        </div>
        <div>
          <dt className="text-mute">In the pool</dt>
          <dd className="font-semibold">{eth(l.reserveEth)}</dd>
        </div>
        <div>
          <dt className="text-mute">Unlocks</dt>
          <dd className="font-semibold">{open ? "Unlocked" : `in ${left(l.lock.unlockAt, now)}`}</dd>
        </div>
      </dl>
      <div className="mt-4">
        {l.lock.withdrawn ? (
          <Chip tone="bad">Liquidity taken out</Chip>
        ) : open ? (
          <Chip tone="bad"><LockIcon open /> Lock ended</Chip>
        ) : (
          <Chip tone="lime"><LockIcon /> {f.pct >= 99.99 ? "100" : f.pct.toFixed(1)}% liquidity locked</Chip>
        )}
      </div>
    </Link>
  );
}
