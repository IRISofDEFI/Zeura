"use client";
import { useConnection } from "wagmi";
import { LAUNCHER } from "@/lib/onchain";
import { chain } from "@/lib/wagmi";
import { Empty } from "./bits";
import { LaunchCard } from "./launch-card";
import { useEthUsd, useMine, useNow } from "./use-zeura";
import { WalletButton } from "./wallet";

export function Mine() {
  const { address, chainId } = useConnection();
  const { data, isPending, isError, refetch } = useMine();
  const { data: ethUsd } = useEthUsd();
  const now = useNow(30_000);

  if (!LAUNCHER) return <Empty title="Not live yet" text="Zeura's contracts haven't been deployed on Base Sepolia yet." />;
  if (!address || chainId !== chain.id)
    return (
      <div className="max-w-sm">
        <p className="mb-4 text-mute">Connect the wallet you launched with to see your tokens and manage their locks.</p>
        <WalletButton wide />
      </div>
    );
  if (isError && !data)
    return <p className="text-mute">Couldn&apos;t reach Base Sepolia. <button type="button" onClick={() => void refetch()} className="text-lime underline">Try again</button></p>;
  if (isPending) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy>{[0, 1].map((i) => <div key={i} className="h-60 animate-pulse rounded-2xl bg-panel" />)}</div>;
  if (!data.length) return <Empty title="Nothing launched yet" text="Tokens you launch from this wallet will show up here." action={{ href: "/launch", label: "Launch a token" }} />;
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {data.map((l) => <li key={l.token}><LaunchCard l={l} now={now} ethUsd={ethUsd} /></li>)}
    </ul>
  );
}
