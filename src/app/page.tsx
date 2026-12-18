import Link from "next/link";
import { wrap } from "@/lib/ui";
import { CheckBox, FeaturedSeal, NetworkStatus } from "@/components/home-bits";
import { LaunchList } from "@/components/launch-list";
import { Wordmark } from "@/components/logo";
import { CHAIN, COIN } from "@/lib/onchain";

const STEPS = [
  { title: "Makes your token", text: "A plain ERC-20 with a fixed supply. No owner, no minting, no fees.", tag: "1B TKN", strong: false },
  { title: "Opens the pool", text: `Most of the supply and your ${COIN} go into a new ${CHAIN.dex.name} pool.`, tag: `950M + 0.01 ${COIN}`, strong: false },
  { title: "Locks every LP token", text: "All of the pool's LP tokens go into the locker, in your name, until the date you chose.", tag: "Locked 6 months", strong: true },
  { title: "Gives you your share", text: "The part you chose to keep, at most 20%, lands in your wallet.", tag: "50M TKN", strong: false },
];

const RULES = [
  { big: "100%", text: "of the liquidity is locked at launch, every time." },
  { big: "Never shorter", text: "A creator can make a lock longer, but never shorter." },
  { big: "No admin", text: "Nobody can change the rules once deployed, Zeura included." },
];

export default function Home() {
  return (
    <>
      {/* The first screen: only the name, lit from behind. It sits under the header. */}
      <section aria-label="Zeura" className="relative isolate -mt-[84px] grid min-h-svh grid-rows-[1fr_auto] overflow-hidden pt-[84px]">
        <div aria-hidden className="glow breathe left-1/2 top-[52%] aspect-[1.05] w-[120vw] -translate-x-[46%] -translate-y-1/2 md:w-[min(62vw,820px)]" />
        <div className="self-center justify-self-center px-4 text-center">
          <h1 className="sr-only">Zeura: launch it, lock it, prove it</h1>
          <Wordmark className="mx-auto h-auto w-[min(88vw,860px)]" />
          <p className="mt-[clamp(14px,2vw,28px)] text-[clamp(16px,1.4vw,20px)] text-[#bdbdbd]">Launch it. Lock it. Prove it.</p>
        </div>
        <div className="flex items-end justify-between gap-4 px-4 pb-6 md:px-[2.5vw]">
          <div>
            <p className="text-[13px] text-soft">Network</p>
            <NetworkStatus />
          </div>
          <a href="#proof" className="grid justify-items-end gap-1 text-[13px] text-[#ddd] hover:text-ink">
            <span className="text-soft">Scroll to explore</span>
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 5v14m-6-6 6 6 6-6" /></svg>
          </a>
        </div>
      </section>

      <section id="proof" aria-labelledby="proof-title" className={`${wrap} grid items-center gap-12 py-[clamp(56px,7vw,110px)] md:grid-cols-2 md:gap-16`}>
        <div className="mx-auto w-full max-w-[500px]">
          <FeaturedSeal />
        </div>
        <div>
          <h2 id="proof-title" className="font-display text-[clamp(40px,4.8vw,68px)] leading-none tracking-[-0.02em]">Every token proves its lock</h2>
          <p className="mt-6 max-w-[30em] text-[18px] text-[#bdbdbd]">
            Zeura creates the token, opens its {CHAIN.dex.name} pool and locks all of the liquidity in one transaction. Each token gets a public page that reads the lock straight from the chain, so buyers can check it themselves.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/launch" className="inline-flex min-h-13 items-center rounded-full bg-lime px-7 font-semibold text-black hover:bg-lime-up">Launch a token</Link>
            <a href="#recent" className="inline-flex min-h-13 items-center rounded-full px-7 font-semibold ring-1 ring-line ring-inset hover:ring-mute">See recent launches</a>
          </div>
        </div>
      </section>

      <section id="recent" aria-label="Recent launches" className={`${wrap} scroll-mt-6 pb-[clamp(56px,7vw,110px)]`}>
        <LaunchList />
      </section>

      <section aria-labelledby="check-title" className="relative isolate overflow-hidden border-y border-line">
        <div aria-hidden className="glow left-[70%] top-1/2 aspect-square w-[min(90vw,700px)] -translate-x-1/2 -translate-y-1/2 opacity-70" />
        <div className={`${wrap} grid gap-10 py-[clamp(56px,7vw,100px)] md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:items-center`}>
          <div>
            <h2 id="check-title" className="font-display text-[clamp(40px,4.6vw,64px)] leading-none tracking-[-0.02em]">Check any token before you buy</h2>
            <p className="mt-5 max-w-[30em] text-[18px] text-[#bdbdbd]">
              Not just Zeura&apos;s. Paste any token on {CHAIN.name} and see if its liquidity is locked, whether its owner can make more tokens, block sellers or change fees, and how much the biggest wallets hold.
            </p>
          </div>
          <CheckBox />
        </div>
      </section>

      <section aria-labelledby="how-title" className="bg-paper text-black">
        <div className={`${wrap} py-[clamp(56px,7vw,100px)]`}>
          <div className="grid gap-12 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)] md:gap-14">
            <div>
              <h2 id="how-title" className="font-display text-[clamp(40px,4.6vw,64px)] leading-none tracking-[-0.02em]">What one launch does</h2>
              <p className="mt-5 max-w-[26em] text-[18px]">You confirm once in your wallet. The launcher then does all of this in the same transaction, so there&apos;s no moment where the pool sits unlocked.</p>
            </div>
            <ol className="border-t-[1.5px] border-black">
              {STEPS.map((s, i) => (
                <li key={s.title} className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-x-5 gap-y-3 border-b-[1.5px] border-black py-5 md:grid-cols-[64px_minmax(0,1fr)_auto]">
                  <span className="font-display text-[34px] leading-none md:text-[44px]">{i + 1}</span>
                  <div>
                    <h3 className="text-[20px] font-semibold">{s.title}</h3>
                    <p className="text-[15px] text-[#444]">{s.text}</p>
                  </div>
                  <span className={`col-start-2 justify-self-start whitespace-nowrap rounded-full px-3.5 py-2 text-[14px] font-semibold md:col-start-auto ${s.strong ? "bg-black text-lime" : "ring-[1.5px] ring-black ring-inset"}`}>{s.tag}</span>
                </li>
              ))}
            </ol>
          </div>
          <ul className="mt-16 grid border-t-[1.5px] border-black md:grid-cols-3">
            {RULES.map((r) => (
              <li key={r.big} className="pr-6 pt-6 pb-2">
                <p className="font-display text-[34px] leading-none">{r.big}</p>
                <p className="mt-2 max-w-[22em] text-[15px] text-[#444]">{r.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
