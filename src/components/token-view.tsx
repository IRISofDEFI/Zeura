"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { erc20Abi, isAddressEqual, type Address } from "viem";
import { useConnection } from "wagmi";
import { getBlock, readContract } from "wagmi/actions";
import { lockerAbi, profilesAbi } from "@/lib/abi";
import { tally } from "@/lib/check";
import { ago, amount, cut, date, left, small, usd } from "@/lib/format";
import { amountOut, parseAmount, priceImpact, priceInEth, withSlippage } from "@/lib/math";
import { CHAIN, CODE, COIN, DROP, LAUNCHER, LOCKER, PROFILES, ROUTER, SCAN, WETH, routerAbi } from "@/lib/onchain";
import { chain, wagmi } from "@/lib/wagmi";
import { CopyButton, Retry, StepNote, ToneIcon } from "./bits";
import { Airdrop, ShareLock } from "./creator-tools";
import { sinceLaunch, wrap } from "@/lib/ui";
import { facts, priceText, sealOf } from "./launch-card";
import { Fig, TokenPic } from "./pic";
import { DetailsFields, NO_DETAILS, PictureField, cleanDetails, detailProblems, type Details, type Picked } from "./profile-fields";
import { Seal } from "./seal";
import { useChecks, useTokenInfo, type TokenInfo } from "./use-check";
import { useEthUsd, useFunds, useLaunch, useNow, useSteps, type Launch } from "./use-zeura";
import { WalletButton } from "./wallet";

const shortDate = (s: number) => date(s).replace(/ (\w{3})\w* /, " $1 ");
const pill = "inline-flex min-h-10 items-center rounded-full border border-line px-4 text-[14px] font-semibold hover:border-mute";

export function TokenView({ token }: { token: Address }) {
  const launchQ = useLaunch(token);
  const l = LAUNCHER ? launchQ.data : null;
  const infoQ = useTokenInfo(token, l === null);
  const { data: ethUsd } = useEthUsd();
  const now = useNow();

  const info: TokenInfo | null | undefined = l
    ? { name: l.name, symbol: l.symbol, decimals: 18, supply: l.supply, pair: l.pair, reserveToken: l.reserveToken, reserveEth: l.reserveEth }
    : l === null
      ? infoQ.data
      : undefined;
  const checks = useChecks(token, info, l, now);

  if (LAUNCHER && launchQ.isError && launchQ.data === undefined) return <div className={wrap}><Retry what={CHAIN.name} onRetry={() => void launchQ.refetch()} /></div>;
  if (infoQ.isError && info === undefined) return <div className={wrap}><Retry what={CHAIN.name} onRetry={() => void infoQ.refetch()} /></div>;
  if (info === undefined)
    return (
      <div className={`${wrap} py-10`} aria-busy>
        <div className="h-16 w-2/3 animate-pulse rounded-2xl bg-panel" />
        <div className="mt-8 h-96 animate-pulse rounded-3xl bg-panel" />
      </div>
    );
  if (info === null)
    return (
      <div className={`${wrap} py-16`}>
        <h1 className="font-display text-5xl">Not a token</h1>
        <p className="mt-4 max-w-lg text-mute">
          There&apos;s no token at {cut(token)} on {CHAIN.name}. Check the address, and that the token is on this network.
        </p>
        <Link href="/check" className="mt-7 inline-flex min-h-13 items-center rounded-full bg-lime px-7 font-semibold text-black hover:bg-lime-up">Check another token</Link>
      </div>
    );

  const f = l ? facts(l, ethUsd) : null;
  const price = priceInEth(info.reserveToken, info.reserveEth, info.decimals);
  const cap = price * (Number(info.supply) / 10 ** info.decimals);
  const priceShown = f ? priceText(f) : ethUsd ? usd(price * ethUsd) : `${small(price)} ${COIN}`;
  const capShown = ethUsd ? usd(cap * ethUsd) : `${small(cap)} ${COIN}`;
  const t = checks.list ? tally(checks.list) : null;

  return (
    <>
      <section aria-label={info.name} className="relative isolate overflow-hidden">
        <div aria-hidden className="glow soft left-[72%] top-[50%] aspect-square w-[150vw] -translate-x-1/2 -translate-y-1/2 md:w-[min(72vw,1000px)]" />
        <div className={`${wrap} grid items-center gap-12 pb-16 pt-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]`}>
          <div className="min-w-0">
            <div className="flex items-center gap-4">
              <TokenPic token={token} picture={l?.picture ?? null} symbol={info.symbol} className="size-18 text-4xl" />
              <div className="min-w-0">
                <p className="text-[18px] font-semibold">{info.symbol}</p>
                <p className="truncate text-[15px] text-mute">
                  {l ? (
                    <>Launched {ago(l.createdAt, now)} by <a className="hover:text-ink" href={`${SCAN}/address/${l.creator}`} target="_blank" rel="noreferrer">{cut(l.creator)}</a></>
                  ) : `A token on ${CHAIN.name}`}
                </p>
              </div>
            </div>
            <h1 className="mt-7 break-words font-display text-[clamp(52px,8vw,120px)] leading-[0.92] tracking-[-0.035em]">{info.name}</h1>
            {l?.about?.description && <p className="mt-5 max-w-[34em] whitespace-pre-line text-[18px] text-[#cfcfcf]">{l.about.description}</p>}
            <div className="mt-6 flex flex-wrap items-center gap-2">
              {l ? (
                <span className="inline-flex min-h-10 items-center rounded-full bg-lime px-4 text-[14px] font-semibold text-black">Made with Zeura</span>
              ) : (
                <span className="inline-flex min-h-10 items-center rounded-full px-4 text-[14px] font-semibold ring-1 ring-mute ring-inset">Not made with Zeura</span>
              )}
              <CopyButton text={token} label={`${cut(token)}  Copy`} />
              <a className={pill} href={`${SCAN}/token/${token}`} target="_blank" rel="noreferrer">{CHAIN.explorer.name}</a>
              {l?.about?.x && <a className={pill} href={`https://x.com/${l.about.x}`} target="_blank" rel="noreferrer nofollow">@{l.about.x}</a>}
              {l?.about?.website?.startsWith("https://") && (
                <a className={`${pill} max-w-full truncate`} href={l.about.website} target="_blank" rel="noreferrer nofollow ugc">
                  {l.about.website.replace(/^https:\/\//, "").replace(/\/$/, "")}
                </a>
              )}
            </div>
            {info.pair && (
              <dl className="mt-9 flex flex-wrap gap-x-12 gap-y-5">
                <div>
                  <dt className="text-[14px] text-mute">Price</dt>
                  <dd className="font-display text-[40px] leading-tight"><Fig text={priceShown} /></dd>
                  {f && <dd className={`text-[14px] ${sinceLaunch(f.change).tone}`}>{sinceLaunch(f.change).text}</dd>}
                </div>
                <div>
                  <dt className="text-[14px] text-mute">Market cap</dt>
                  <dd className="font-display text-[40px] leading-tight"><Fig text={capShown} /></dd>
                  {ethUsd !== undefined && <dd className="text-[14px] text-mute"><Fig text={`${small(cap)} ${COIN}`} /></dd>}
                </div>
              </dl>
            )}
          </div>
          <div className="mx-auto w-full max-w-[460px]">
            {l ? <Seal {...sealOf(l, now)} /> : <OtherSeal name={info.name} symbol={info.symbol} pct={checks.data?.lockedPct} />}
          </div>
        </div>
      </section>

      <section className={`${wrap} grid items-start gap-12 pb-12 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-14`}>
        <div className="min-w-0">
          <h2 className="font-display text-[44px] leading-none">{l ? "Proof for buyers" : "What we found"}</h2>
          <p className="mt-3 text-mute">
            {t ? `${t.passed} of ${t.of} checks passed. ` : ""}Read live from {CHAIN.name}{l ? "" : " and its explorer"}. Nobody typed these in.
          </p>
          {!checks.list ? (
            <div aria-busy className="mt-7 border-t border-line">
              {[0, 1, 2, 3].map((i) => <div key={i} className="h-[86px] animate-pulse border-b border-line bg-panel/50" />)}
            </div>
          ) : (
            <ul className="mt-7 border-t border-line">
              {checks.list.map((c) => (
                <li key={c.key} className="grid grid-cols-[32px_minmax(0,1fr)] gap-x-4 gap-y-2 border-b border-line py-5 sm:grid-cols-[32px_minmax(0,1fr)_auto]">
                  <ToneIcon tone={c.tone} />
                  <div>
                    <h3 className="text-[18px] font-semibold">{c.title}</h3>
                    <p className="mt-1 text-[15px] text-mute">{c.why}</p>
                  </div>
                  <p className={`col-start-2 font-display text-[26px] leading-none sm:col-start-3 sm:text-right sm:text-[30px] ${c.tone === "good" ? "text-lime" : c.tone === "bad" ? "text-bad" : c.tone === "warn" ? "text-[#ffb020]" : "text-mute"}`}>
                    {c.answer}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {!l && (
            <p className="mt-5 text-[14px] text-soft">
              These checks read the token&apos;s code for the usual tricks and its pool for burned or locked liquidity. They catch the common traps, not every one. They aren&apos;t an audit.
            </p>
          )}
        </div>
        <div className="grid gap-6 lg:sticky lg:top-6">
          {l ? <Trade l={l} /> : <LaunchYourOwn />}
          {l && <CreatorPanel l={l} now={now} />}
          <Share token={token} name={info.name} symbol={info.symbol} />
        </div>
      </section>

      {info.pair && (
        <section aria-label="The pool" className={`${wrap} pb-20`}>
          <dl className="grid grid-cols-2 border-t border-line md:grid-cols-4">
            <Stat k={`${COIN} in the pool`} v={`${amount(info.reserveEth)} ${COIN}`} sub={ethUsd ? usd((Number(info.reserveEth) / 1e18) * ethUsd) : CHAIN.dex.name} />
            <Stat k={`${info.symbol} in the pool`} v={amount(info.reserveToken, info.decimals)} sub={info.supply ? `${((Number(info.reserveToken) / Number(info.supply)) * 100).toFixed(0)}% of the supply` : undefined} />
            <Stat k="Total supply" v={amount(info.supply, info.decimals)} sub={l ? "fixed forever" : undefined} />
            {l ? <Stat k="Lock started" v={shortDate(l.createdAt)} sub="at launch" /> : <Stat k="Pool" v={cut(info.pair)} sub={CHAIN.dex.name} href={`${SCAN}/address/${info.pair}`} />}
          </dl>
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-mute">
            <a className="hover:text-ink" href={`${SCAN}/address/${info.pair}`} target="_blank" rel="noreferrer">Pool on {CHAIN.explorer.name}</a>
            {l && LOCKER && <a className="hover:text-ink" href={`${CODE}/${LOCKER}#code`} target="_blank" rel="noreferrer">Locker code</a>}
            {l && LAUNCHER && <a className="hover:text-ink" href={`${CODE}/${LAUNCHER}#code`} target="_blank" rel="noreferrer">Launcher code</a>}
          </p>
        </section>
      )}
    </>
  );
}

function Stat({ k, v, sub, href }: { k: string; v: string; sub?: string; href?: string }) {
  return (
    <div className="pr-5 pt-6">
      <dt className="text-[14px] text-mute">{k}</dt>
      <dd className="mt-1.5 font-display text-[clamp(28px,3vw,36px)] leading-tight">
        {href ? <a href={href} target="_blank" rel="noreferrer" className="hover:text-lime">{v}</a> : <Fig text={v} />}
      </dd>
      {sub && <dd className="text-[14px] text-mute">{sub}</dd>}
    </div>
  );
}

/** The seal for a token Zeura didn't launch: how much of its liquidity is burned or in Zeura's locker. */
function OtherSeal({ name, symbol, pct }: { name: string; symbol: string; pct: number | null | undefined }) {
  const p = pct ?? 0;
  const big = pct === undefined ? "…" : pct === null ? "None" : p >= 99.995 ? "100%" : `${p.toFixed(p >= 10 ? 0 : 1)}%`;
  return (
    <Seal
      fill={pct ? p / 100 : 0}
      top={`${name}   ${symbol}`.slice(0, 40)}
      bottom={`Read live from ${CHAIN.name}`}
      big={big}
      under={pct === null ? "No pool found" : pct === undefined ? "Checking…" : p >= 99 ? "burned or locked" : "can be pulled out"}
      bad={pct !== undefined && (pct === null || p < 50)}
      label={pct === undefined ? "Checking the liquidity" : pct === null ? "No pool found" : `${big} of liquidity burned or locked`}
    />
  );
}

function LaunchYourOwn() {
  return (
    <div className="rounded-[28px] bg-paper p-7 text-black">
      <h2 className="font-display text-[34px] leading-none">Launching a token?</h2>
      <p className="mt-3 text-[15px] text-[#444]">With Zeura every LP token is locked from the first second, and buyers get a page like this one that proves it.</p>
      <Link href="/launch" className="mt-6 flex min-h-13 items-center justify-center rounded-full bg-black font-semibold text-lime">Launch a token</Link>
    </div>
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
  const unit = buy ? COIN : l.symbol;
  const problem =
    value === null && text ? "Type a number." :
    value && have !== undefined && value > have ? `You have ${amount(have)} ${unit}.` :
    value && out === 0n ? "That's too small to trade." : null;
  const connected = !!address && chainId === chain.id;
  const quick = buy ? ["0.001", "0.005", "0.01"] : ["25%", "50%", "100%"];

  async function trade() {
    if (!value || !out || problem) return;
    const min = withSlippage(out, SLIPPAGE);
    const done = buy ? `Bought about ${amount(out)} ${l.symbol}.` : `Sold for about ${amount(out)} ${COIN}.`;
    const ok = await steps.run(async () => {
      // The chain's own clock, so a wrong clock on this computer can't make the trade expire.
      const deadline = (await getBlock(wagmi, { chainId: chain.id })).timestamp + 1200n;
      if (buy) return [{ label: `Buy ${l.symbol}`, address: ROUTER, abi: routerAbi, functionName: "swapExactETHForTokens", args: [min, [WETH, l.token], address!, deadline], value }];
      const allowed = await readContract(wagmi, { address: l.token, abi: erc20Abi, functionName: "allowance", args: [address!, ROUTER], chainId: chain.id });
      const sell = { label: `Sell ${l.symbol}`, address: ROUTER, abi: routerAbi, functionName: "swapExactTokensForETH", args: [value, min, [l.token, WETH], address!, deadline], afterApproval: allowed < value };
      // Approves this sale only, never an unlimited amount.
      return allowed < value ? [{ label: `Allow ${amount(value)} ${l.symbol}`, address: l.token, abi: erc20Abi, functionName: "approve", args: [ROUTER, value] }, sell] : [sell];
    }, done);
    if (ok) setText("");
  }

  function pick(q: string) {
    steps.clear();
    if (buy) return setText(q);
    if (!have) return;
    const share = BigInt(parseInt(q));
    const part = (have * share) / 100n;
    setText((Number(part) / 1e18).toString());
  }

  return (
    <section aria-labelledby="trade" className="rounded-[28px] bg-paper p-6 text-black md:p-7">
      <h2 id="trade" className="font-display text-[34px] leading-none">Trade {l.symbol}</h2>
      <div role="group" aria-label="Buy or sell" className="mt-5 grid grid-cols-2 rounded-full bg-[#e2e2e2] p-1">
        {[true, false].map((b) => (
          <button key={String(b)} type="button" aria-pressed={buy === b} onClick={() => { setBuy(b); setText(""); steps.clear(); }}
            className={`min-h-11 rounded-full font-semibold ${buy === b ? "bg-black text-lime" : "text-[#555] hover:text-black"}`}>
            {b ? "Buy" : "Sell"}
          </button>
        ))}
      </div>
      <div className="mt-5 flex justify-between gap-3 text-[14px] text-[#555]">
        <label htmlFor="trade-amount">You pay</label>
        {have !== undefined && <span>You have <Fig text={`${amount(have)} ${unit}`} /></span>}
      </div>
      <div className="mt-2 flex items-center gap-3 rounded-[18px] bg-white px-4 py-3 ring-[1.5px] ring-[#d6d6d6] ring-inset focus-within:ring-2 focus-within:ring-black">
        <input id="trade-amount" value={text} onChange={(e) => { setText(e.target.value); steps.clear(); }} inputMode="decimal" placeholder="0.0" autoComplete="off"
          aria-describedby="trade-note" className="w-full min-w-0 bg-transparent font-display text-[34px] leading-tight outline-none placeholder:text-[#bbb]" />
        <span className="font-semibold">{unit}</span>
      </div>
      <div className="mt-2.5 flex gap-1.5">
        {quick.map((q) => (
          <button key={q} type="button" disabled={!buy && !have} onClick={() => pick(q)}
            className="min-h-10 flex-1 rounded-xl bg-[#e2e2e2] text-[14px] font-semibold hover:bg-[#d6d6d6] disabled:opacity-50">
            {q}
          </button>
        ))}
      </div>
      <div className="mt-5 flex items-baseline justify-between gap-3 border-t-[1.5px] border-dashed border-[#bdbdbd] pt-5">
        <span className="text-[15px]">You get about</span>
        <b className="text-right font-display text-[28px] font-normal leading-none"><Fig text={out ? `${amount(out)} ${buy ? l.symbol : COIN}` : "–"} /></b>
      </div>
      <p id="trade-note" className={`mt-2 min-h-5 text-[14px] ${problem ? "text-[#b3261e]" : "text-[#555]"}`}>
        {problem ?? (impact >= 1 ? `Moves the price ${impact.toFixed(1)}%. Stops if it moves 2% more before it lands.` : "Stops if the price moves more than 2% before it lands.")}
      </p>
      {impact >= 10 && !problem && <p className="text-[14px] font-semibold text-[#b3261e]">That&apos;s a big trade for this pool, so you&apos;ll get a worse price.</p>}
      <div className="mt-4">
        {connected ? (
          <button type="button" disabled={!value || !out || !!problem || !!steps.busy} onClick={() => void trade()}
            className="min-h-14 w-full rounded-full bg-black text-[17px] font-semibold text-lime disabled:opacity-40">
            {steps.busy ? "Working…" : buy ? `Buy ${l.symbol}` : `Sell ${l.symbol}`}
          </button>
        ) : <WalletButton wide />}
      </div>
      <StepNote {...steps} light />
    </section>
  );
}

const EXTEND = [
  { label: "+1 month", s: 30 * 86_400 },
  { label: "+3 months", s: 90 * 86_400 },
  { label: "+1 year", s: 365 * 86_400 },
];

/** Only the wallet that launched the token sees this. */
function CreatorPanel({ l, now }: { l: Launch; now: number }) {
  const { address } = useConnection();
  const steps = useSteps();
  const [sure, setSure] = useState(false);
  const [tool, setTool] = useState<"profile" | "lock" | "drop" | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const finish = (n: string | null) => { setTool(null); setNote(n); };
  const open = (t: "profile" | "lock" | "drop") => { setTool(t); setNote(null); };
  if (!address || !isAddressEqual(address, l.creator) || !LOCKER) return null;
  const ended = now >= l.lock.unlockAt;
  const owner = isAddressEqual(address, l.lock.owner);

  const call = (label: string, functionName: string, args: readonly unknown[], done: string) =>
    void steps.run(() => [{ label, address: LOCKER!, abi: lockerAbi, functionName, args }], done);

  return (
    <section aria-labelledby="yours" className="rounded-[28px] border border-line p-6 md:p-7">
      <h2 id="yours" className="font-display text-[30px] leading-none">You launched this</h2>
      {owner && !l.lock.withdrawn && (
        <>
          <p className="mt-3 text-[15px] text-mute">
            {ended ? "The lock has ended. You can take the LP tokens back, and buyers will see that you did." : `Your LP tokens unlock in ${left(l.lock.unlockAt, now)}. A longer lock builds more trust.`}
          </p>
          <p className="mt-5 text-[14px] font-semibold">Make the lock longer</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {EXTEND.map((x) => (
              <button key={x.label} type="button" disabled={!!steps.busy}
                onClick={() => call("Extend the lock", "extend", [l.lockId, BigInt(Math.max(l.lock.unlockAt, now) + x.s)], "Lock extended.")}
                className="min-h-11 rounded-full border border-line text-[14px] font-semibold hover:border-lime disabled:opacity-60">
                {x.label}
              </button>
            ))}
          </div>
          {ended && (
            <div className="mt-4">
              {!sure ? (
                <button type="button" onClick={() => setSure(true)} className="min-h-12 w-full rounded-full border border-bad/60 font-semibold text-bad hover:bg-bad/10">Take out liquidity</button>
              ) : (
                <div className="rounded-2xl bg-bad/10 p-4">
                  <p className="text-[14px] text-bad">This moves the pool&apos;s locked liquidity to your wallet. The proof page will show it was taken out.</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" disabled={!!steps.busy} onClick={() => call("Take out liquidity", "withdraw", [l.lockId], "Liquidity sent to your wallet.")}
                      className="min-h-11 flex-1 rounded-full bg-bad font-semibold text-black disabled:opacity-60">Yes, take it out</button>
                    <button type="button" onClick={() => setSure(false)} className="min-h-11 flex-1 rounded-full border border-line">Cancel</button>
                  </div>
                </div>
              )}
            </div>
          )}
          <StepNote {...steps} />
        </>
      )}
      {l.lock.withdrawn && <p className="mt-3 text-[15px] text-mute">You took the liquidity out. Buyers can see that on this page.</p>}
      <div className="mt-6 border-t border-line pt-5">
        {tool === "profile" ? (
          <ProfileEditor l={l} onDone={(ok) => finish(ok ? "Saved. Buyers see it now." : null)} />
        ) : tool === "lock" ? (
          <ShareLock token={l.token} symbol={l.symbol} onDone={finish} />
        ) : tool === "drop" ? (
          <Airdrop token={l.token} symbol={l.symbol} creator={l.creator} onDone={finish} />
        ) : (
          <div className="grid gap-2">
            <button type="button" onClick={() => open("lock")} className="min-h-12 w-full rounded-full border border-line font-semibold hover:border-lime">Lock your share</button>
            {DROP && <button type="button" onClick={() => open("drop")} className="min-h-12 w-full rounded-full border border-line font-semibold hover:border-lime">Airdrop to your community</button>}
            {PROFILES && (
              <button type="button" onClick={() => open("profile")} className="min-h-12 w-full rounded-full border border-line font-semibold hover:border-lime">
                {l.picture || l.about ? "Change the picture and links" : "Add a picture and links"}
              </button>
            )}
          </div>
        )}
        {note && !tool && <p role="status" className="mt-3 rounded-2xl bg-raised px-4 py-3 text-[15px]">{note}</p>}
      </div>
      <p className="mt-4 text-[14px]"><Link className="font-semibold text-lime underline-offset-4 hover:underline" href="/mine">All your launches</Link></p>
    </section>
  );
}

function ProfileEditor({ l, onDone }: { l: Launch; onDone: (saved: boolean) => void }) {
  const steps = useSteps();
  const [pic, setPic] = useState<Picked | null>(null);
  const [details, setDetails] = useState<Details>(l.about ?? NO_DETAILS);
  const problems = detailProblems(details);

  async function save() {
    if (Object.keys(problems).length || !PROFILES) return;
    const d = cleanDetails(details);
    const ok = await steps.run(
      () => [{ label: "Save the picture and links", address: PROFILES!, abi: profilesAbi, functionName: "setProfile", args: [l.token, pic?.hex ?? "0x", d.description, d.website, d.x] }],
      "Saved. Buyers see it now.",
    );
    if (ok) onDone(true);
  }

  return (
    <div className="grid gap-5">
      <PictureField value={pic} onChange={setPic} current={l.picture ? `/img/${l.token}?v=${l.picture}` : null} />
      <DetailsFields value={details} onChange={setDetails} problems={problems} />
      <div className="flex gap-2">
        <button type="button" disabled={!!steps.busy} onClick={() => void save()} className="min-h-12 flex-1 rounded-full bg-lime font-semibold text-black hover:bg-lime-up disabled:opacity-60">
          {steps.busy ? "Working…" : "Save"}
        </button>
        <button type="button" onClick={() => onDone(false)} className="min-h-12 flex-1 rounded-full border border-line font-semibold">Cancel</button>
      </div>
      <StepNote {...steps} />
    </div>
  );
}

/** Ways to show this proof somewhere else: a link, a post on X, or a badge on a website. */
function Share({ token, name, symbol }: { token: Address; name: string; symbol: string }) {
  const [origin, setOrigin] = useState("https://zeura.vercel.app");
  const [kind, setKind] = useState<"html" | "md">("html");
  useEffect(() => setOrigin(location.origin), []);
  const page = `${origin}/token/${token}`;
  const badge = `${origin}/badge/${token}`;
  const label = name.replace(/["[\]<>]/g, "");
  const code = kind === "html"
    ? `<a href="${page}"><img src="${badge}" alt="${label} liquidity lock, checked by Zeura" width="420" height="96"></a>`
    : `[![${label} liquidity lock](${badge})](${page})`;
  const post = `https://x.com/intent/post?text=${encodeURIComponent(`$${symbol} liquidity lock, checked live on ${CHAIN.name}:`)}&url=${encodeURIComponent(page)}`;

  return (
    <section aria-labelledby="share" className="rounded-[28px] border border-line p-6 md:p-7">
      <h2 id="share" className="font-display text-[30px] leading-none">Share the proof</h2>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <CopyButton text={page} label="Copy the link" className="min-h-12" />
        <a href={post} target="_blank" rel="noreferrer" className="flex min-h-12 items-center justify-center rounded-full border border-line text-[14px] font-semibold hover:border-mute">Post on X</a>
      </div>
      <p className="mt-6 text-[15px] font-semibold">Put a live badge on a website</p>
      <p className="mt-1 text-[14px] text-mute">It updates itself as the lock runs down.</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- the badge is an SVG made by this site */}
      <img src={`/badge/${token}`} alt="" width={420} height={96} className="mt-4 h-auto w-full max-w-[420px]" />
      <div role="group" aria-label="Code format" className="mt-4 flex gap-1.5">
        {(["html", "md"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}
            className={`min-h-9 rounded-full px-4 text-[13px] font-semibold ${kind === k ? "bg-paper text-black" : "text-mute ring-1 ring-line ring-inset"}`}>
            {k === "html" ? "HTML" : "Markdown"}
          </button>
        ))}
      </div>
      <pre className="mt-3 overflow-x-auto rounded-2xl bg-panel p-4 text-[12.5px] leading-relaxed text-[#cfcfcf]"><code className="whitespace-pre-wrap break-all">{code}</code></pre>
      <CopyButton text={code} label="Copy the code" className="mt-3 min-h-12 w-full" />
    </section>
  );
}
