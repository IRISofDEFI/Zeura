"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { isAddress } from "viem";
import { CHAIN, LAUNCHER } from "@/lib/onchain";
import { sealOf } from "./launch-card";
import { Seal } from "./seal";
import { useLaunches, useNow } from "./use-zeura";

/** The live line in the corner of the home page. */
export function NetworkStatus() {
  const { data, isError } = useLaunches();
  const n = data?.count;
  return (
    <p className="flex items-center gap-2 text-[14px] font-semibold">
      <span aria-hidden className={`size-2 rounded-full ${isError ? "bg-bad" : "bg-lime shadow-[0_0_0_4px_rgb(204_255_0/0.18)]"}`} />
      {CHAIN.name}
      {!LAUNCHER ? ", not live yet" : n === undefined ? "" : `, ${n} launch${n === 1n ? "" : "es"}`}
    </p>
  );
}

const DAY = 86_400;

/** The seal of the newest launch, or a marked example before there are any. */
export function FeaturedSeal() {
  const { data } = useLaunches();
  const now = useNow();
  const l = data?.launches[0];
  if (l)
    return (
      <>
        <Seal {...sealOf(l, now)} />
        <p className="mt-4 flex justify-between gap-3 text-[14px] text-mute">
          <span><b className="font-semibold text-ink">{l.name}</b>, the newest launch</span>
          <Link href={`/token/${l.token}`} className="font-semibold text-lime underline-offset-4 hover:underline">Check the proof</Link>
        </p>
      </>
    );
  // Before the first launch: what a six-month lock looks like on its first day.
  const end = Math.floor(now / DAY) * DAY + 182 * DAY;
  return (
    <>
      <Seal fill={0.995} top="Your token   TKN" bottom={`Read live from ${CHAIN.name}`} big="100%" end={end} under="for six months, in this example" label="Example: 100% of liquidity locked for six months" />
      <p className="mt-4 text-[14px] text-mute">An example of what buyers see. The real one fills in when a token launches.</p>
    </>
  );
}

/** Paste any token's address to check it. */
export function CheckBox({ light = false }: { light?: boolean }) {
  const router = useRouter();
  const id = useId();
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const value = text.trim();
  const bad = tried && !isAddress(value);
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (isAddress(value)) router.push(`/token/${value}`);
      }}
    >
      <label htmlFor={id} className="sr-only">Token address</label>
      <div className={`flex flex-col gap-2 rounded-[28px] p-2 sm:flex-row ${light ? "bg-white ring-1 ring-black/15" : "bg-panel ring-1 ring-line"} focus-within:ring-2 ${light ? "focus-within:ring-black" : "focus-within:ring-lime"}`}>
        <input
          id={id}
          value={text}
          onChange={(e) => { setText(e.target.value); setTried(false); }}
          placeholder="Paste a token address: 0x…"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={bad}
          aria-describedby={bad ? `${id}-err` : undefined}
          className={`min-h-13 w-full min-w-0 bg-transparent px-4 text-[16px] outline-none ${light ? "text-black placeholder:text-black/45" : "placeholder:text-soft"}`}
        />
        <button type="submit" className={`min-h-13 shrink-0 rounded-[22px] px-7 font-semibold ${light ? "bg-black text-lime" : "bg-lime text-black hover:bg-lime-up"}`}>
          Check it
        </button>
      </div>
      {bad && <p id={`${id}-err`} className={`mt-2 text-[14px] ${light ? "text-[#b3261e]" : "text-bad"}`}>That isn&apos;t a token address. It starts with 0x and has 42 characters.</p>}
    </form>
  );
}
