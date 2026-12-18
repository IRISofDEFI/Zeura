"use client";
import { useConnection } from "wagmi";
import { CHAIN, LAUNCHER } from "@/lib/onchain";
import { chain } from "@/lib/wagmi";
import { Empty, Retry } from "./bits";
import { LaunchRow, LedgerHead } from "./launch-card";
import { useEthUsd, useMine, useNow } from "./use-zeura";
import { WalletButton } from "./wallet";

export function Mine() {
  const { address, chainId } = useConnection();
  const { data, isPending, isError, refetch } = useMine();
  const { data: ethUsd } = useEthUsd();
  const now = useNow(30_000);

  if (!LAUNCHER) return <Empty title="Not live yet" text={`Zeura's contracts aren't on ${CHAIN.name} yet.`} />;
  if (!address || chainId !== chain.id)
    return (
      <div className="max-w-sm">
        <p className="mb-4 text-mute">Connect the wallet you launched with to see your tokens and manage their locks.</p>
        <WalletButton wide />
      </div>
    );
  if (isError && !data) return <Retry what={CHAIN.name} onRetry={() => void refetch()} />;
  if (isPending) return <div aria-busy className="border-t border-line">{[0, 1].map((i) => <div key={i} className="h-[82px] animate-pulse border-b border-line bg-panel/60" />)}</div>;
  if (!data.length) return <Empty title="Nothing launched yet" text="Tokens you launch from this wallet will show up here." action={{ href: "/launch", label: "Launch a token" }} />;
  return (
    <>
      <LedgerHead />
      <ul className="border-t border-line md:border-t-0">
        {data.map((l) => <LaunchRow key={l.token} l={l} now={now} ethUsd={ethUsd} />)}
      </ul>
    </>
  );
}
