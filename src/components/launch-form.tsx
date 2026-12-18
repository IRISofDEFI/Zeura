"use client";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { erc20Abi, parseEventLogs } from "viem";
import { useConnection } from "wagmi";
import { launcherAbi, lockerAbi, profilesAbi } from "@/lib/abi";
import { amount, date, small, usd } from "@/lib/format";
import { parseAmount } from "@/lib/math";
import { CHAIN, COIN, FAUCET, LAUNCHER, LOCKER, LOCKS, PROFILES, TEST } from "@/lib/onchain";
import { getBlock, readContract } from "wagmi/actions";
import { chain, wagmi } from "@/lib/wagmi";
import { Empty, StepNote } from "./bits";
import { wrap } from "@/lib/ui";
import { Fig } from "./pic";
import { DetailsFields, NO_DETAILS, PictureField, cleanDetails, detailProblems, type Details, type Picked } from "./profile-fields";
import { Seal } from "./seal";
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
const box = "flex min-h-[62px] items-center gap-3 rounded-2xl bg-panel px-4 ring-1 ring-line ring-inset focus-within:ring-2 focus-within:ring-lime";
const input = "w-full min-w-0 bg-transparent text-[20px] font-medium outline-none placeholder:text-soft";
const chip = (on: boolean) => `min-h-10 rounded-full px-4 text-[14px] font-semibold ${on ? "bg-paper text-black" : "text-[#ccc] ring-1 ring-line ring-inset hover:ring-mute"}`;

export function LaunchForm() {
  const router = useRouter();
  const ids = useId();
  const { address, chainId } = useConnection();
  const { data: funds } = useFunds();
  const { data: ethUsd } = useEthUsd();
  const steps = useSteps();
  const now = useNow();

  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [supplyText, setSupplyText] = useState("1000000000");
  const [ethText, setEthText] = useState("0.001");
  const [share, setShare] = useState(5);
  const [lock, setLock] = useState(2);
  const [pic, setPic] = useState<Picked | null>(null);
  const [details, setDetails] = useState<Details>(NO_DETAILS);
  const [more, setMore] = useState(false);
  const [lockShare, setLockShare] = useState(false);
  const [tried, setTried] = useState(false);

  if (!LAUNCHER) return <div className={`${wrap} py-16`}><Empty title="Not live yet" text={`Zeura's contracts aren't on ${CHAIN.name} yet.`} /></div>;

  const supply = parseAmount(supplyText.replace(/,/g, ""));
  const value = parseAmount(ethText);
  const problems: Record<string, string> = {};
  if (!name.trim() || name.trim().length > 32) problems.name = "Use 1 to 32 characters.";
  if (!symbol.trim() || symbol.trim().length > 11) problems.symbol = "Use 1 to 11 characters.";
  if (supply === null || supply < MIN_SUPPLY || supply > MAX_SUPPLY) problems.supply = "Between 1,000 and 1 trillion.";
  if (value === null || value < MIN_ETH) problems.eth = `At least 0.0001 ${COIN}.`;
  else if (funds && funds.eth < value) problems.eth = `That's more ${COIN} than your wallet has.`;
  const extra = detailProblems(details);
  const ready = !Object.keys(problems).length && !Object.keys(extra).length;
  const shown = (k: string) => (tried || k === "eth" ? problems[k] : undefined);

  const toPool = supply ? supply - (supply * BigInt(share)) / 100n : 0n;
  const price = supply && value && toPool ? Number(value) / Number(toPool) : 0;
  const choice = LOCKS[lock]!;
  const end = now + choice.seconds;
  const connected = !!address && chainId === chain.id;
  const sym = symbol.trim().toUpperCase() || "TKN";
  const title = name.trim() || "Your token";
  const d = cleanDetails(details);
  const withProfile = !!PROFILES && (!!pic || !!d.description || !!d.website || !!d.x);
  const withShareLock = lockShare && share > 0 && !!LOCKER;
  const total = 1 + (withProfile ? 1 : 0) + (withShareLock ? 2 : 0);
  const of = (n: number) => (total > 1 ? ` (${n} of ${total})` : "");

  async function launch() {
    setTried(true);
    if (!ready || !supply || !value) return;
    const receipt = await steps.run(
      () => [{
        label: `Launch your token${of(1)}`,
        address: LAUNCHER!,
        abi: launcherAbi,
        functionName: "launch",
        args: [name.trim(), sym, supply, share, BigInt(choice.seconds)],
        value,
      }],
      "Launched. Opening its page…",
    );
    const made = receipt && parseEventLogs({ abi: launcherAbi, logs: receipt.logs, eventName: "Launched" })[0];
    if (!made) return;
    if (withProfile) {
      // A second confirmation: the token has to exist before its picture can be saved. If it's
      // skipped, the creator can add the picture later from the token's page.
      await steps.run(
        () => [{ label: `Save the picture and links${of(2)}`, address: PROFILES!, abi: profilesAbi, functionName: "setProfile", args: [made.args.token, pic?.hex ?? "0x", d.description, d.website, d.x] }],
        "Launched. Opening its page…",
      );
    }
    if (withShareLock && address) {
      // Lock what actually arrived in the wallet, for as long as the liquidity.
      const token = made.args.token;
      const kept = await readContract(wagmi, { address: token, abi: erc20Abi, functionName: "balanceOf", args: [address], chainId: chain.id });
      const n = withProfile ? 3 : 2;
      const approved = kept > 0n && await steps.run(
        () => [{ label: `Allow the locker to hold your ${sym}${of(n)}`, address: token, abi: erc20Abi, functionName: "approve", args: [LOCKER!, kept] }],
        "Allowed.",
      );
      if (approved) {
        await steps.run(async () => {
          const unlockAt = (await getBlock(wagmi, { chainId: chain.id })).timestamp + BigInt(choice.seconds);
          return [{ label: `Lock your share${of(n + 1)}`, address: LOCKER!, abi: lockerAbi, functionName: "lock", args: [token, kept, unlockAt, address], afterApproval: true }];
        }, "Launched. Opening its page…");
      }
    }
    router.push(`/token/${made.args.token}`);
  }

  const err = (k: string) => shown(k) && <p id={`${ids}-${k}-err`} className="mt-1.5 text-[14px] text-bad">{shown(k)}</p>;
  const described = (k: string) => (shown(k) ? `${ids}-${k}-err` : undefined);

  return (
    <div className="grid lg:min-h-[calc(100svh-84px)] lg:grid-cols-2">
      <form
        noValidate
        onSubmit={(e) => { e.preventDefault(); void launch(); }}
        className="w-full px-4 pb-16 pt-4 md:px-[4vw] lg:ml-auto lg:max-w-[680px]"
      >
        <h1 className="font-display text-[clamp(48px,6vw,84px)] leading-[0.95] tracking-[-0.03em]">Launch a token</h1>
        <p className="mt-4 max-w-[32em] text-[17px] text-mute">
          {total === 1 ? "One confirmation" : `${total} confirmations`} in your wallet. It uses {CHAIN.name} {TEST}{COIN}{TEST ? ", so it costs nothing real" : ""}.
        </p>

        <div className="mt-9 grid gap-4 sm:grid-cols-[minmax(0,0.7fr)_minmax(0,1fr)]">
          <div>
            <label htmlFor={`${ids}-symbol`} className="text-[15px] font-semibold">Symbol</label>
            <div className={`${box} mt-2.5`}>
              <input id={`${ids}-symbol`} className={`${input} uppercase`} value={symbol} maxLength={11} placeholder="OCAT" autoComplete="off"
                aria-invalid={!!shown("symbol")} aria-describedby={described("symbol")} onChange={(e) => setSymbol(e.target.value.replace(/\s/g, ""))} />
            </div>
            {err("symbol")}
          </div>
          <div>
            <label htmlFor={`${ids}-name`} className="text-[15px] font-semibold">Name</label>
            <div className={`${box} mt-2.5`}>
              <input id={`${ids}-name`} className={input} value={name} maxLength={32} placeholder="Orbit Cat" autoComplete="off"
                aria-invalid={!!shown("name")} aria-describedby={described("name")} onChange={(e) => setName(e.target.value)} />
            </div>
            {err("name")}
          </div>
        </div>

        {PROFILES && (
          <div className="mt-8">
            <p className="text-[15px] font-semibold">Picture</p>
            <p className="mb-2.5 text-[14px] text-mute">Your meme. Square works best. It&apos;s stored on the chain, so it can&apos;t be taken down by a server.</p>
            <PictureField value={pic} onChange={setPic} />
          </div>
        )}

        <div className="mt-8">
          <label htmlFor={`${ids}-supply`} className="text-[15px] font-semibold">Total supply</label>
          <p className="text-[14px] text-mute">Fixed forever. Nobody can make more later.</p>
          <div className={`${box} mt-2.5`}>
            <input id={`${ids}-supply`} className={input} value={supplyText} inputMode="numeric" autoComplete="off"
              aria-invalid={!!shown("supply")} aria-describedby={described("supply")} onChange={(e) => setSupplyText(e.target.value)} />
            <span className="font-semibold text-mute">{sym}</span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {SUPPLIES.map((s) => <button key={s.label} type="button" aria-pressed={supplyText === s.value} onClick={() => setSupplyText(s.value)} className={chip(supplyText === s.value)}>{s.label}</button>)}
          </div>
          {err("supply")}
        </div>

        <div className="mt-8">
          <label htmlFor={`${ids}-eth`} className="text-[15px] font-semibold">{TEST ? `Test ${COIN}` : COIN} to start the pool</label>
          <p id={`${ids}-eth-hint`} className="text-[14px] text-mute">
            Sets the starting price.{funds ? <> You have <Fig text={`${amount(funds.eth)} ${COIN}`} />.</> : ""}
          </p>
          <div className={`${box} mt-2.5`}>
            <input id={`${ids}-eth`} className={input} value={ethText} inputMode="decimal" autoComplete="off"
              aria-invalid={!!shown("eth")} aria-describedby={`${ids}-eth-hint${shown("eth") ? ` ${ids}-eth-err` : ""}`} onChange={(e) => setEthText(e.target.value)} />
            <span className="font-semibold text-mute">{COIN}</span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {ETHS.map((v) => <button key={v} type="button" aria-pressed={ethText === v} onClick={() => setEthText(v)} className={chip(ethText === v)}>{v}</button>)}
          </div>
          {err("eth")}
          {connected && funds && funds.eth === 0n && FAUCET && (
            <p className="mt-2 text-[14px] text-mute">
              Your wallet has no {COIN}. Get some free from a <a className="font-semibold text-lime underline-offset-4 hover:underline" href={FAUCET} target="_blank" rel="noreferrer">faucet</a>.
            </p>
          )}
        </div>

        <div className="mt-8">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor={`${ids}-share`} className="text-[15px] font-semibold">You keep</label>
            <span className="font-semibold text-lime">{share}% of the supply</span>
          </div>
          <p className="text-[14px] text-mute">The rest goes into the pool. Buyers will see how much you kept. The most is 20%.</p>
          <input id={`${ids}-share`} type="range" min={0} max={20} step={1} value={share} onChange={(e) => setShare(Number(e.target.value))}
            aria-valuetext={`${share} percent`} className="mt-3 h-11 w-full accent-[#CCFF00]" />
          {share > 0 && LOCKER && (
            <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-2xl p-3 ring-1 ring-line ring-inset hover:ring-mute has-[:checked]:ring-lime">
              <input type="checkbox" checked={lockShare} onChange={(e) => setLockShare(e.target.checked)} className="mt-1 size-5 shrink-0 accent-[#CCFF00]" />
              <span>
                <span className="block text-[15px] font-semibold">Lock my share too</span>
                <span className="block text-[14px] text-mute">For as long as the liquidity. Buyers see you can&apos;t sell it before then. Two more confirmations.</span>
              </span>
            </label>
          )}
        </div>

        <fieldset className="mt-7">
          <legend className="text-[15px] font-semibold">Lock the liquidity for</legend>
          <p className="text-[14px] text-mute">You can make it longer later, never shorter.</p>
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {LOCKS.map((l, i) => {
              const [n, unit] = l.label.split(" ");
              return (
                <button key={l.label} type="button" aria-pressed={lock === i} onClick={() => setLock(i)}
                  className={`rounded-[18px] px-3.5 py-4 text-left ${lock === i ? "bg-lime text-black" : "ring-1 ring-line ring-inset hover:ring-mute"}`}>
                  <b className="block font-display text-[30px] font-normal leading-none">{n}</b>
                  <span className={`text-[13px] ${lock === i ? "text-black" : "text-mute"}`}>{unit}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {PROFILES && (
          <div className="mt-8">
            {more ? (
              <DetailsFields value={details} onChange={setDetails} problems={extra} />
            ) : (
              <button type="button" onClick={() => setMore(true)} className="min-h-11 text-[15px] font-semibold text-lime underline-offset-4 hover:underline">
                Add a description and links (optional)
              </button>
            )}
          </div>
        )}

        <div className="mt-10">
          {!connected ? (
            <WalletButton wide />
          ) : (
            <button type="submit" disabled={!!steps.busy} className="min-h-14 w-full rounded-full bg-lime text-[17px] font-semibold text-black hover:bg-lime-up disabled:opacity-60">
              {steps.busy ? "Working…" : `Launch ${title === "Your token" ? "token" : title}`}
            </button>
          )}
          <StepNote {...steps} />
          {tried && !ready && !steps.busy && <p role="alert" className="mt-3 text-[14px] text-bad">Fix the fields marked above, then try again.</p>}
        </div>
      </form>

      <aside aria-label="What buyers will see" className="relative isolate overflow-hidden border-t border-line lg:border-t-0">
        <div aria-hidden className="glow left-[60%] top-[42%] aspect-[0.9] w-[160vw] -translate-x-1/2 -translate-y-1/2 lg:w-[110%]" />
        <div className="px-4 pb-14 pt-10 md:px-[4vw] lg:sticky lg:top-0 lg:max-w-[600px] lg:pt-14">
          <p className="text-[14px] font-semibold text-mute">Buyers will see this</p>
          <div className="mt-3 flex items-center gap-4">
            {pic ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local preview
              <img src={pic.url} alt="" className="size-16 shrink-0 rounded-full object-cover" />
            ) : (
              <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full bg-raised font-display text-3xl text-lime">{sym.slice(0, 1)}</span>
            )}
            <h2 className="min-w-0 break-words font-display text-[clamp(40px,4vw,56px)] leading-none tracking-[-0.02em]">{title}</h2>
          </div>
          <div className="mt-7 w-full max-w-[400px]">
            <Seal fill={1} top={`${title}   ${sym}`.slice(0, 40)} bottom="Locked the moment it launches" big="100%" end={end} under={`until ${date(end)}`} label={`100% of liquidity locked until ${date(end)}`} />
          </div>
          <dl className="mt-8 border-t-[1.5px] border-ink/80 text-[15px]">
            <Row k="Starting price" v={price ? (ethUsd ? usd(price * ethUsd) : `${small(price)} ${COIN}`) : "–"} sub={price && ethUsd ? `${small(price)} ${COIN}` : undefined} />
            <Row k="Into the pool" v={supply ? `${amount(toPool)} ${sym}` : "–"} sub={value ? `with ${amount(value)} ${COIN}` : undefined} />
            <Row k="You keep" v={supply ? `${amount(supply - toPool)} ${sym}` : "–"} sub={withShareLock ? `locked until ${date(end)}` : share > 0 ? "free to sell" : undefined} />
            <Row k="Liquidity locked until" v={date(end)} sub={choice.label} />
          </dl>
        </div>
      </aside>
    </div>
  );
}

function Row({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-3.5">
      <dt className="text-[#cfcfcf]">{k}</dt>
      <dd className="text-right font-semibold">
        <Fig text={v} />
        {sub && <span className="block text-[13px] font-normal text-mute"><Fig text={sub} /></span>}
      </dd>
    </div>
  );
}
