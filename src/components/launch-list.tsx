"use client";
import { useState } from "react";
import { CHAIN, LAUNCHER } from "@/lib/onchain";
import { Empty, Retry } from "./bits";
import { LaunchRow, LedgerHead } from "./launch-card";
import { useEthUsd, useLaunches, useNow, type Launch } from "./use-zeura";

const SORTS: { label: string; by: (a: Launch, b: Launch) => number }[] = [
  { label: "Newest", by: (a, b) => b.createdAt - a.createdAt },
  { label: "Longest lock", by: (a, b) => b.lock.unlockAt - a.lock.unlockAt },
  { label: "Biggest pool", by: (a, b) => (b.reserveEth > a.reserveEth ? 1 : b.reserveEth < a.reserveEth ? -1 : 0) },
];

export function LaunchList() {
  const { data, isPending, isError, refetch } = useLaunches();
  const { data: ethUsd } = useEthUsd();
  const now = useNow(30_000);
  const [sort, setSort] = useState(0);

  const head = (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-5">
      <div>
        <h2 className="font-display text-[clamp(40px,4.6vw,60px)] leading-none tracking-[-0.02em]">Recent launches</h2>
        <p className="mt-3 max-w-[34em] text-mute">
          {data?.count ? `${data.count} token${data.count === 1n ? "" : "s"} launched so far. ` : ""}The ring shows how much of each lock is still to run.
        </p>
      </div>
      {!!data?.launches.length && (
        <div role="group" aria-label="Sort launches" className="flex flex-wrap gap-1.5">
          {SORTS.map((s, i) => (
            <button key={s.label} type="button" aria-pressed={sort === i} onClick={() => setSort(i)}
              className={`min-h-10 rounded-full px-4 text-[14px] font-semibold ${sort === i ? "bg-paper text-black" : "text-mute ring-1 ring-line ring-inset hover:text-ink"}`}>
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  if (!LAUNCHER) return <>{head}<Empty title="Not live yet" text={`Zeura's contracts aren't on ${CHAIN.name} yet. Check back soon.`} /></>;
  if (isError && !data) return <>{head}<Retry what={CHAIN.name} onRetry={() => void refetch()} /></>;
  if (isPending)
    return (
      <>
        {head}
        <div aria-busy className="border-t border-line">
          {[0, 1, 2].map((i) => <div key={i} className="h-[82px] animate-pulse border-b border-line bg-panel/60" />)}
        </div>
      </>
    );
  if (!data.launches.length)
    return <>{head}<Empty title="No launches yet" text="Be the first. It takes one transaction and a little test ETH." action={{ href: "/launch", label: "Launch a token" }} /></>;

  return (
    <>
      {head}
      <LedgerHead />
      <ul className="border-t border-line md:border-t-0">
        {[...data.launches].sort(SORTS[sort]!.by).map((l) => <LaunchRow key={l.token} l={l} now={now} ethUsd={ethUsd} />)}
      </ul>
    </>
  );
}
