"use client";
import { useEffect, useRef, useState } from "react";
import { useConnect, useConnection, useConnectors, useDisconnect, useSwitchChain } from "wagmi";
import { cut } from "@/lib/format";
import { CHAIN, errorText } from "@/lib/onchain";
import { chain } from "@/lib/wagmi";

const main = "min-h-11 rounded-full px-5 text-[15px] font-semibold disabled:opacity-60";
const look = (wide?: boolean) => (wide ? "w-full min-h-14 bg-lime text-black text-[17px] hover:bg-lime-up" : "border border-line hover:border-lime");

export function WalletButton({ wide }: { wide?: boolean }) {
  const { address, isConnected, chainId } = useConnection();
  const connectors = useConnectors();
  const { mutate: connect, isPending, error, reset } = useConnect();
  const { mutate: disconnect } = useDisconnect();
  const { mutate: change, isPending: changing } = useSwitchChain();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    addEventListener("pointerdown", away);
    addEventListener("keydown", esc);
    return () => { removeEventListener("pointerdown", away); removeEventListener("keydown", esc); };
  }, [open]);

  if (isConnected && chainId !== chain.id) {
    return (
      <button type="button" disabled={changing} onClick={() => change({ chainId: chain.id })} className={`${main} ${look(wide)}`}>
        Switch to {CHAIN.name}
      </button>
    );
  }

  // Wallets announce themselves by name. The plain "Injected" entry is only for those that don't.
  const named = connectors.filter((c) => c.type === "injected" && c.id !== "injected");
  const plain = connectors.filter((c) => c.id === "injected");
  const wallets = named.length ? named : typeof window !== "undefined" && "ethereum" in window ? plain : [];
  const pick = (c: (typeof connectors)[number]) => connect({ connector: c, chainId: chain.id }, { onSuccess: () => setOpen(false) });

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-expanded={open}
        disabled={isPending}
        onClick={() => {
          reset();
          const only = wallets[0];
          if (!isConnected && only && wallets.length === 1) pick(only);
          setOpen(!open);
        }}
        className={isConnected ? "flex min-h-11 items-center gap-2.5 rounded-full border border-line bg-panel py-1.5 pl-1.5 pr-4 text-[15px] font-semibold hover:border-mute" : `${main} ${look(wide)}`}
      >
        {isConnected && address ? (
          <>
            <span aria-hidden className="size-7 rounded-full bg-[conic-gradient(from_40deg,#ccff00,#5c7300,#ccff00)]" />
            {cut(address)}
          </>
        ) : isPending ? "Check your wallet…" : wide ? "Connect wallet" : <>Connect<span className="hidden min-[400px]:inline"> wallet</span></>}
      </button>
      {open && !isPending && (
        <div className={`absolute top-full z-40 mt-2 rounded-3xl border border-line bg-panel p-2 shadow-2xl ${wide ? "inset-x-0" : "right-0 w-72"}`}>
          {isConnected ? (
            <button type="button" onClick={() => { disconnect(); setOpen(false); }} className="min-h-11 w-full rounded-2xl px-4 text-left hover:bg-raised">Disconnect</button>
          ) : wallets.length ? (
            <>
              {wallets.map((c) => (
                <button key={c.uid} type="button" onClick={() => pick(c)} className="min-h-11 w-full rounded-2xl px-4 text-left font-semibold hover:bg-raised">
                  {c.id === "injected" ? "Browser wallet" : c.name}
                </button>
              ))}
              {error && <p role="alert" className="px-3 py-2 text-mute">{errorText(error)}</p>}
            </>
          ) : (
            <p className="px-3 py-2 text-mute">
              We couldn&apos;t find a wallet. On a computer, install{" "}
              <a className="text-lime hover:underline" href="https://metamask.io/download" target="_blank" rel="noreferrer">MetaMask</a>. On a phone, open this page in your wallet app&apos;s browser.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
