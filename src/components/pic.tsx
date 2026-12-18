"use client";
import { useState } from "react";
import type { Address } from "viem";

/** A token's picture from the chain, or its first letter when it has none. */
export function TokenPic({ token, picture, symbol, className = "size-12 text-2xl" }: { token: Address; picture: Address | null; symbol: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (picture && !broken)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- bytes come from the chain through /img, already small
      <img src={`/img/${token}?v=${picture}`} alt="" onError={() => setBroken(true)} className={`shrink-0 rounded-full bg-raised object-cover ${className}`} />
    );
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-raised font-display text-lime ${className}`}>
      {symbol.slice(0, 1).toUpperCase() || "?"}
    </span>
  );
}

/** Prints numbers from small(): the count of zeros in 0.0₅154 is set small and low, as the display font has no subscript digits. */
export function Fig({ text }: { text: string }) {
  const m = text.match(/^(.*?0\.0)([₀-₉]+)(.*)$/);
  if (!m) return <>{text}</>;
  const zeros = [...m[2]!].map((c) => c.charCodeAt(0) - 0x2080).join("");
  return (
    <>
      {m[1]}
      <span className="zeros" aria-hidden>{zeros}</span>
      <span className="sr-only">{` and ${zeros} more zeros, then `}</span>
      {m[3]}
    </>
  );
}
