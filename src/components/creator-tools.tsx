"use client";
import { useMemo, useState } from "react";
import { erc20Abi, type Address } from "viem";
import { useConnection } from "wagmi";
import { getBlock, readContract } from "wagmi/actions";
import { dropAbi, lockerAbi } from "@/lib/abi";
import { amount } from "@/lib/format";
import { parseAmount } from "@/lib/math";
import { walletList } from "@/lib/wallets";
import { DROP, LOCKER, LOCKS } from "@/lib/onchain";
import { chain, wagmi } from "@/lib/wagmi";
import { StepNote } from "./bits";
import { Fig } from "./pic";
import { useFunds, useSteps, type Step } from "./use-zeura";

const MAX_WALLETS = 500;
const field = "w-full min-w-0 rounded-2xl bg-raised px-4 py-3 text-[16px] outline-none ring-1 ring-line ring-inset focus:ring-2 focus:ring-lime";
const chip = (on: boolean) => `min-h-10 rounded-full px-3.5 text-[14px] font-semibold ${on ? "bg-ink text-black" : "border border-line hover:border-lime"}`;

/** Approves exactly `need` for `spender` if it isn't already allowed, then runs `step`. */
async function withApproval(token: Address, owner: Address, spender: Address, need: bigint, symbol: string, step: Step): Promise<Step[]> {
  const allowed = await readContract(wagmi, { address: token, abi: erc20Abi, functionName: "allowance", args: [owner, spender], chainId: chain.id });
  if (allowed >= need) return [step];
  return [{ label: `Allow ${amount(need)} ${symbol}`, address: token, abi: erc20Abi, functionName: "approve", args: [spender, need] }, { ...step, afterApproval: true }];
}

/** Locks some of the creator's own tokens in Zeura's locker, so buyers can see they can't sell them yet. */
export function ShareLock({ token, symbol, onDone }: { token: Address; symbol: string; onDone: (note: string | null) => void }) {
  const { address } = useConnection();
  const { data: funds } = useFunds(token);
  const steps = useSteps();
  const [part, setPart] = useState(100);
  const [length, setLength] = useState<number>(LOCKS[2].seconds);
  const have = funds?.tokens ?? 0n;
  const lockAmount = (have * BigInt(part)) / 100n;

  async function lock() {
    if (!address || !LOCKER || !lockAmount) return;
    const ok = await steps.run(async () => {
      const unlockAt = (await getBlock(wagmi, { chainId: chain.id })).timestamp + BigInt(length);
      return withApproval(token, address, LOCKER!, lockAmount, symbol, {
        label: `Lock ${amount(lockAmount)} ${symbol}`, address: LOCKER!, abi: lockerAbi, functionName: "lock", args: [token, lockAmount, unlockAt, address],
      });
    }, "Locked.");
    if (ok) onDone(`Locked ${amount(lockAmount)} ${symbol}. Buyers see it in the proof now.`);
  }

  return (
    <div className="grid gap-4">
      <p className="text-[15px] text-mute">
        Buyers trust a token more when the creator can&apos;t sell their share right away. Locked tokens come back to your wallet when the time is up, and not before.
      </p>
      <p className="text-[15px]">You have <b><Fig text={`${amount(have)} ${symbol}`} /></b></p>
      <div>
        <p className="text-[14px] font-semibold">How much to lock</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {[25, 50, 100].map((p) => (
            <button key={p} type="button" aria-pressed={part === p} onClick={() => setPart(p)} className={chip(part === p)}>{p === 100 ? "All of it" : `${p}%`}</button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-[14px] font-semibold">For</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {LOCKS.map((x) => (
            <button key={x.label} type="button" aria-pressed={length === x.seconds} onClick={() => setLength(x.seconds)} className={chip(length === x.seconds)}>{x.label}</button>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <button type="button" disabled={!lockAmount || !!steps.busy} onClick={() => void lock()}
          className="min-h-12 flex-1 rounded-full bg-lime font-semibold text-black hover:bg-lime-up disabled:opacity-50">
          {steps.busy ? "Working…" : lockAmount ? `Lock ${amount(lockAmount)} ${symbol}` : `You have no ${symbol} to lock`}
        </button>
        <button type="button" onClick={() => onDone(null)} className="min-h-12 rounded-full border border-line px-5 font-semibold">Cancel</button>
      </div>
      <StepNote {...steps} />
    </div>
  );
}

/** Sends the same amount of the creator's tokens to many wallets, on the record. */
export function Airdrop({ token, symbol, creator, onDone }: { token: Address; symbol: string; creator: Address; onDone: (note: string | null) => void }) {
  const { data: funds } = useFunds(token);
  const steps = useSteps();
  const [text, setText] = useState("");
  const [each, setEach] = useState("");
  const list = useMemo(() => walletList(text, creator), [text, creator]);
  const per = parseAmount(each);
  const total = per ? per * BigInt(list.wallets.length) : 0n;
  const have = funds?.tokens ?? 0n;
  const problem =
    list.wallets.length > MAX_WALLETS ? `That's ${list.wallets.length} wallets. Send to at most ${MAX_WALLETS} at a time.` :
    each && per === null ? "Type a number." :
    total > have ? `That needs ${amount(total)} ${symbol}, and you have ${amount(have)}.` : null;

  async function send() {
    if (!DROP || !per || !list.wallets.length || problem) return;
    const done = `Sent ${amount(total)} ${symbol} to ${list.wallets.length} wallet${list.wallets.length === 1 ? "" : "s"}. Buyers see it in the proof now.`;
    const ok = await steps.run(
      () => withApproval(token, creator, DROP!, total, symbol, {
        label: `Send to ${list.wallets.length} wallets`, address: DROP!, abi: dropAbi, functionName: "drop", args: [token, list.wallets, per],
      }),
      done,
    );
    if (ok) onDone(done);
  }

  const notes = [
    list.bad.length ? `${list.bad.length} line${list.bad.length === 1 ? " isn't a wallet address" : "s aren't wallet addresses"}, so we'll skip ${list.bad.length === 1 ? "it" : "them"}.` : "",
    list.repeats > 0 ? `${list.repeats} repeat${list.repeats === 1 ? "" : "s"} removed.` : "",
    list.self ? "Your own wallet was left out." : "",
  ].filter(Boolean);

  return (
    <div className="grid gap-4">
      <p className="text-[15px] text-mute">Give part of your share to your community. Every wallet gets the same amount, and buyers see on this page how much you gave away.</p>
      <div>
        <label htmlFor="drop-wallets" className="text-[14px] font-semibold">Wallets</label>
        <p id="drop-wallets-hint" className="text-[13px] text-mute">Paste addresses, one per line or separated by commas. Up to {MAX_WALLETS}.</p>
        <textarea id="drop-wallets" aria-describedby="drop-wallets-hint drop-wallets-note" rows={5} value={text} onChange={(e) => { setText(e.target.value); steps.clear(); }}
          placeholder={"0x…\n0x…"} spellCheck={false} className={`${field} mt-2 resize-y font-mono text-[13px]`} />
        <p id="drop-wallets-note" className="mt-1.5 text-[13px] text-mute">
          {list.wallets.length} wallet{list.wallets.length === 1 ? "" : "s"}{notes.length ? `. ${notes.join(" ")}` : ""}
        </p>
      </div>
      <div>
        <label htmlFor="drop-each" className="text-[14px] font-semibold">Each wallet gets</label>
        <div className="mt-2 flex items-center gap-3 rounded-2xl bg-raised px-4 py-3 ring-1 ring-line ring-inset focus-within:ring-2 focus-within:ring-lime">
          <input id="drop-each" inputMode="decimal" autoComplete="off" value={each} onChange={(e) => { setEach(e.target.value); steps.clear(); }} placeholder="0"
            aria-describedby="drop-total" className="w-full min-w-0 bg-transparent text-[16px] outline-none" />
          <span className="text-mute">{symbol}</span>
        </div>
        <p id="drop-total" className={`mt-1.5 text-[13px] ${problem ? "text-bad" : "text-mute"}`}>
          {problem ?? (total ? <>In all <Fig text={`${amount(total)} ${symbol}`} />. You have <Fig text={amount(have)} />.</> : <>You have <Fig text={`${amount(have)} ${symbol}`} />.</>)}
        </p>
      </div>
      <div className="flex gap-2">
        <button type="button" disabled={!total || !!problem || !!steps.busy} onClick={() => void send()}
          className="min-h-12 flex-1 rounded-full bg-lime font-semibold text-black hover:bg-lime-up disabled:opacity-50">
          {steps.busy ? "Working…" : list.wallets.length ? `Send to ${list.wallets.length} wallet${list.wallets.length === 1 ? "" : "s"}` : "Send"}
        </button>
        <button type="button" onClick={() => onDone(null)} className="min-h-12 rounded-full border border-line px-5 font-semibold">Cancel</button>
      </div>
      <StepNote {...steps} />
    </div>
  );
}
