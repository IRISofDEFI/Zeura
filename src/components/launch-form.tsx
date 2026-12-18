"use client";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { parseEventLogs } from "viem";
import { useConnection } from "wagmi";
import { launcherAbi } from "@/lib/abi";
import { date, eth, small, usd } from "@/lib/format";
import { parseAmount } from "@/lib/math";
import { FAUCET, LAUNCHER, LOCKS } from "@/lib/onchain";
import { chain } from "@/lib/wagmi";
import { Empty, StepNote, panel } from "./bits";
import { useEthUsd, useFunds, useNow, useSteps } from "./use-zeura";
import { WalletButton } from "./wallet";

const SUPPLIES = [
  { label: "1M", value: "1000000" },
  { label: "100M", value: "100000000" },
  { label: "1B", value: "1000000000" },
  { label: "1T", value: "1000000000000" },
];
const ETHS = ["0.001", "0.005", "0.01"];
const MIN_SUPPLY = 1000n * 10n ** 18n;
const MAX_SUPPLY = 10n ** 12n * 10n ** 18n;
const MIN_ETH = 10n ** 14n;
const field = "min-h-12 w-full rounded-xl border border-line bg-raised px-4 text-base outline-none placeholder:text-mute/70 focus:border-lime";
const pick = (on: boolean) => `min-h-10 flex-1 rounded-lg px-3 text-[14px] font-medium ${on ? "bg-ink text-black" : "text-mute hover:text-ink"}`;

export function LaunchForm() {
  const router = useRouter();
  const ids = useId();
  const { address, chainId } = useConnection();
  const { data: funds } = useFunds();
  const { data: ethUsd } = useEthUsd();
  const steps = useSteps();
  const now = useNow(60_000);

  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [supplyText, setSupplyText] = useState("1000000000");
  const [ethText, setEthText] = useState("0.001");
  const [share, setShare] = useState(5);
  const [lock, setLock] = useState(2);
  const [tried, setTried] = useState(false);

  if (!LAUNCHER) return <Empty title="Not live yet" text="Zeura's contracts haven't been deployed on Base Sepolia yet." />;

  const supply = parseAmount(supplyText);
  const value = parseAmount(ethText);
  const problems: Record<string, string> = {};
  if (!name.trim() || name.trim().length > 32) problems.name = "Use 1 to 32 characters.";
  if (!symbol.trim() || symbol.trim().length > 11) problems.symbol = "Use 1 to 11 characters.";
  if (supply === null || supply < MIN_SUPPLY || supply > MAX_SUPPLY) problems.supply = "Between 1,000 and 1 trillion.";
  if (value === null || value < MIN_ETH) problems.eth = "At least 0.0001 ETH.";
  else if (funds && funds.eth < value) problems.eth = "That's more test ETH than your wallet has.";
  const ready = !Object.keys(problems).length;
  const shown = (k: string) => (tried || k === "eth" ? problems[k] : undefined);

  const toPool = supply ? supply - (supply * BigInt(share)) / 100n : 0n;
  const price = supply && value && toPool ? Number(value) / Number(toPool) : 0;
  const cap = supply ? price * (Number(supply) / 1e18) : 0;
  const choice = LOCKS[lock]!;
  const connected = !!address && chainId === chain.id;

  async function launch() {
    setTried(true);
    if (!ready || !supply || !value) return;
    const receipt = await steps.run(
      () => [{
        label: "Launch your token",
        address: LAUNCHER!,
        abi: launcherAbi,
        functionName: "launch",
        args: [name.trim(), symbol.trim().toUpperCase(), supply, share, BigInt(choice.seconds)],
        value,
      }],
      "Launched. Opening its page…",
    );
    const made = receipt && parseEventLogs({ abi: launcherAbi, logs: receipt.logs, eventName: "Launched" })[0];
    if (made) router.push(`/token/${made.args.token}`);
  }

  const err = (k: string) => shown(k) && <p id={`${ids}-${k}`} className="mt-1.5 text-[13px] text-bad">{shown(k)}</p>;
  const described = (k: string) => (shown(k) ? `${ids}-${k}` : undefined);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
      <form
        className={`${panel} min-w-0`}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void launch();
        }}
      >
        <div className="grid gap-5">
          <div>
            <label htmlFor={`${ids}-name`} className="mb-1.5 block text-mute">Name</label>
            <input id={`${ids}-name`} className={field} value={name} maxLength={32} placeholder="Moon Cat" autoComplete="off"
              aria-invalid={!!shown("name")} aria-describedby={described("name")} onChange={(e) => setName(e.target.value)} />
            {err("name")}
          </div>
          <div className="grid gap-5 sm:grid-cols-[1fr_1.4fr]">
            <div>
              <label htmlFor={`${ids}-symbol`} className="mb-1.5 block text-mute">Symbol</label>
              <input id={`${ids}-symbol`} className={`${field} uppercase`} value={symbol} maxLength={11} placeholder="MCAT" autoComplete="off"
                aria-invalid={!!shown("symbol")} aria-describedby={described("symbol")} onChange={(e) => setSymbol(e.target.value.replace(/\s/g, ""))} />
              {err("symbol")}
            </div>
            <div>
              <label htmlFor={`${ids}-supply`} className="mb-1.5 block text-mute">Total supply</label>
              <input id={`${ids}-supply`} className={field} value={supplyText} inputMode="numeric" autoComplete="off"
                aria-invalid={!!shown("supply")} aria-describedby={described("supply")} onChange={(e) => setSupplyText(e.target.value)} />
              <div className="mt-2 flex gap-1.5">
                {SUPPLIES.map((s) => (
                  <button key={s.label} type="button" onClick={() => setSupplyText(s.value)} className="min-h-9 flex-1 rounded-lg bg-raised text-[13px] text-mute hover:text-ink">{s.label}</button>
                ))}
              </div>
              {err("supply")}
            </div>
          </div>

          <div>
            <label htmlFor={`${ids}-eth`} className="mb-1.5 block text-mute">Test ETH to start the pool</label>
            <input id={`${ids}-eth`} className={field} value={ethText} inputMode="decimal" autoComplete="off"
              aria-invalid={!!shown("eth")} aria-describedby={`${ids}-ethhint${shown("eth") ? ` ${ids}-eth` : ""}`} onChange={(e) => setEthText(e.target.value)} />
            <div className="mt-2 flex gap-1.5">
              {ETHS.map((v) => (
                <button key={v} type="button" onClick={() => setEthText(v)} className="min-h-9 flex-1 rounded-lg bg-raised text-[13px] text-mute hover:text-ink">{v}</button>
              ))}
            </div>
            <p id={`${ids}-ethhint`} className="mt-1.5 text-[13px] text-mute">
              Sets the starting price. {funds ? `You have ${eth(funds.eth)}.` : ""}
            </p>
            {err("eth")}
          </div>

          <div>
            <div className="mb-1.5 flex items-baseline justify-between">
              <label htmlFor={`${ids}-share`} className="text-mute">You keep</label>
              <span className="font-semibold">{share}% of the supply</span>
            </div>
            <input id={`${ids}-share`} type="range" min={0} max={20} step={1} value={share} onChange={(e) => setShare(Number(e.target.value))}
              aria-valuetext={`${share} percent`} className="h-11 w-full accent-[#CCFF00]" />
            <p className="text-[13px] text-mute">The rest goes into the pool. Buyers will see how much you kept. The most is 20%.</p>
          </div>

          <fieldset>
            <legend className="mb-1.5 text-mute">Lock the liquidity for</legend>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-raised p-1 sm:grid-cols-4">
              {LOCKS.map((l, i) => (
                <button key={l.label} type="button" aria-pressed={lock === i} onClick={() => setLock(i)} className={pick(lock === i)}>{l.label}</button>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="mt-6">
          {!connected ? (
            <WalletButton wide />
          ) : (
            <button type="submit" disabled={!!steps.busy} className="min-h-12 w-full rounded-full bg-lime text-base font-semibold text-black hover:bg-lime-up disabled:opacity-60">
              {steps.busy ? "Working…" : "Launch token"}
            </button>
          )}
          <StepNote {...steps} />
          {connected && funds && funds.eth === 0n && (
            <p className="mt-3 text-[14px] text-mute">
              You need a little Base Sepolia test ETH. Get some free from a{" "}
              <a className="text-lime hover:underline" href={FAUCET} target="_blank" rel="noreferrer">faucet</a>.
            </p>
          )}
        </div>
      </form>

      <aside className={`${panel} min-w-0 lg:sticky lg:top-24`} aria-label="Summary">
        <h2 className="font-display text-2xl">{name.trim() || "Your token"} <span className="font-sans text-base text-mute">{symbol.trim().toUpperCase() || "SYMBOL"}</span></h2>
        <dl className="mt-4 divide-y divide-line text-[14px]">
          <Row k="Starting price" v={price ? `${small(price)} ETH` : "–"} sub={price && ethUsd ? usd(price * ethUsd) : undefined} />
          <Row k="Starting market cap" v={cap ? `${small(cap)} ETH` : "–"} sub={cap && ethUsd ? usd(cap * ethUsd) : undefined} />
          <Row k="Into the pool" v={supply ? `${small(Number(toPool) / 1e18)} tokens` : "–"} sub={value ? `with ${eth(value)}` : undefined} />
          <Row k="You keep" v={supply ? `${small(Number(supply - toPool) / 1e18)} tokens` : "–"} />
          <Row k="Liquidity locked until" v={date(now + choice.seconds)} sub={choice.label} />
        </dl>
        <p className="mt-4 text-[13px] text-mute">
          One transaction creates the token, opens a Uniswap pool and locks all of its LP tokens. You can make the lock longer later, but never shorter.
        </p>
      </aside>
    </div>
  );
}

function Row({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="text-mute">{k}</dt>
      <dd className="text-right font-semibold">
        {v}
        {sub && <span className="block text-[13px] font-normal text-mute">{sub}</span>}
      </dd>
    </div>
  );
}
