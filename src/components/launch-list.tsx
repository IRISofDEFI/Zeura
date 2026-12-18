"use client";
import { LAUNCHER } from "@/lib/onchain";
import { Empty } from "./bits";
import { LaunchCard } from "./launch-card";
import { useEthUsd, useLaunches, useNow } from "./use-zeura";

export function LaunchList() {
  const { data, isPending, isError, refetch } = useLaunches();
  const { data: ethUsd } = useEthUsd();
  const now = useNow(30_000);

  if (!LAUNCHER) return <div className="mt-6"><Empty title="Not live yet" text="Zeura's contracts haven't been deployed on Base Sepolia yet. Check back soon." /></div>;
  if (isError && !data)
    return (
      <p className="mt-6 text-mute">
        Couldn&apos;t reach Base Sepolia.{" "}
        <button type="button" onClick={() => void refetch()} className="text-lime underline">Try again</button>
      </p>
    );
  if (isPending)
    return (
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy>
        {[0, 1, 2].map((i) => <div key={i} className="h-60 animate-pulse rounded-2xl bg-panel" />)}
      </div>
    );
  if (!data.launches.length)
    return <div className="mt-6"><Empty title="No launches yet" text="Be the first. It takes one transaction and a little test ETH." action={{ href: "/launch", label: "Launch a token" }} /></div>;

  return (
    <>
      <p className="mt-2 text-mute">{data.count.toString()} token{data.count === 1n ? "" : "s"} launched so far.</p>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.launches.map((l) => (
          <li key={l.token}><LaunchCard l={l} now={now} ethUsd={ethUsd} /></li>
        ))}
      </ul>
    </>
  );
}
