import Link from "next/link";
import { LaunchList } from "@/components/launch-list";
import { Mark } from "@/components/logo";

const STEPS = [
  { n: "1", title: "Launch", text: "Pick a name, a symbol and a supply. Add test ETH to start the pool. One transaction does the rest." },
  { n: "2", title: "Lock", text: "Every LP token goes into a locker for the time you choose. Nobody can pull the liquidity out early, not even you." },
  { n: "3", title: "Prove", text: "Each token gets a public page that reads the lock straight from the chain, so buyers can check it themselves." },
];

export default function Home() {
  return (
    <>
      <section className="relative py-14 md:py-20">
        <Mark className="pointer-events-none absolute right-0 top-1/2 hidden h-[26rem] w-[26rem] -translate-y-1/2 text-ink lg:block" />
        <h1 className="max-w-3xl font-display text-5xl leading-[1.05] md:text-7xl">
          Launch it. Lock it. <span className="text-lime">Prove it.</span>
        </h1>
        <p className="mt-5 max-w-xl text-lg text-mute">
          Create a token with its liquidity locked from the first second, and a public page that shows buyers the proof.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/launch" className="inline-flex min-h-12 items-center rounded-full bg-lime px-7 text-base font-semibold text-black hover:bg-lime-up">
            Launch a token
          </Link>
          <a href="#how" className="inline-flex min-h-12 items-center rounded-full border border-line px-7 text-base font-semibold hover:border-mute">
            How it works
          </a>
        </div>
      </section>

      <section id="how" aria-labelledby="how-title" className="scroll-mt-24 border-t border-line py-12">
        <h2 id="how-title" className="font-display text-3xl">How it works</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="rounded-2xl border border-line bg-panel p-6">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-lime font-semibold text-black">{s.n}</span>
              <h3 className="mt-4 font-display text-2xl">{s.title}</h3>
              <p className="mt-2 text-mute">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="recent" className="border-t border-line py-12">
        <h2 id="recent" className="font-display text-3xl">Recent launches</h2>
        <LaunchList />
      </section>
    </>
  );
}
