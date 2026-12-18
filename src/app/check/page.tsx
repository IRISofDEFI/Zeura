import type { Metadata } from "next";
import { wrap } from "@/lib/ui";
import { CheckBox } from "@/components/home-bits";
import { CHAIN } from "@/lib/onchain";

export const metadata: Metadata = { title: "Check a token", description: `Check any token on ${CHAIN.name} before you buy: locked liquidity, owner powers, hidden fees and the biggest holders.` };

const LOOKS = [
  { k: "Liquidity", v: "Is the pool's liquidity burned or locked, or can someone pull it out?" },
  { k: "Owner powers", v: "Can the owner make more tokens, pause trading, block sellers or raise fees?" },
  { k: "Replaceable code", v: "Is it a proxy whose code can be swapped for something else?" },
  { k: "Published code", v: "Can anyone read the source on the explorer?" },
  { k: "Big holders", v: "How much of the supply sits in the ten biggest wallets?" },
];

export default function Page() {
  return (
    <div className="relative isolate overflow-hidden">
      <div aria-hidden className="glow breathe left-1/2 top-[30%] aspect-[1.05] w-[130vw] -translate-x-1/2 -translate-y-1/2 md:w-[min(64vw,860px)]" />
      <div className={`${wrap} pb-24 pt-10 md:pt-16`}>
        <h1 className="mx-auto max-w-[12em] text-center font-display text-[clamp(48px,7vw,104px)] leading-[0.92] tracking-[-0.035em]">Check any token before you buy</h1>
        <p className="mx-auto mt-6 max-w-[36em] text-center text-[18px] text-[#bdbdbd]">
          Paste a token&apos;s address from {CHAIN.name}. Zeura reads its code, its pool and its holders, and tells you in plain words what could go wrong.
        </p>
        <div className="mx-auto mt-10 max-w-[720px]">
          <CheckBox />
        </div>
        <ul className="mx-auto mt-20 grid max-w-[1000px] border-t border-line md:grid-cols-5">
          {LOOKS.map((l) => (
            <li key={l.k} className="border-b border-line py-5 pr-5 md:border-b-0">
              <p className="font-display text-[24px] leading-tight">{l.k}</p>
              <p className="mt-2 text-[15px] text-mute">{l.v}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
