"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "./logo";
import { WalletButton } from "./wallet";

const NAV = [
  { href: "/", label: "Explore" },
  { href: "/launch", label: "Launch" },
  { href: "/check", label: "Check a token" },
  { href: "/mine", label: "My launches" },
];

export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const on = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  useEffect(() => setOpen(false), [path]);

  return (
    <header className="relative z-30">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-5 md:px-[2.5vw]">
        <Link href="/" className="flex items-center text-ink" aria-label="Zeura home">
          <Logo className="h-7 w-auto sm:h-8" />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={on(n.href) ? "page" : undefined}
              className={`flex min-h-11 items-center rounded-full px-4 text-[15px] font-semibold transition-colors ${on(n.href) ? "text-lime" : "text-ink/80 hover:text-ink"}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <WalletButton />
          <button
            type="button"
            aria-expanded={open}
            aria-controls="menu"
            onClick={() => setOpen(!open)}
            className="grid size-11 place-items-center rounded-full border border-line lg:hidden"
          >
            <span className="sr-only">Menu</span>
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 8h16M4 16h16" />}
            </svg>
          </button>
        </div>
      </div>
      {open && (
        <nav id="menu" aria-label="Main" className="absolute inset-x-4 top-full rounded-3xl border border-line bg-panel p-2 shadow-2xl lg:hidden">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={on(n.href) ? "page" : undefined}
              className={`flex min-h-12 items-center rounded-2xl px-4 text-[17px] font-semibold ${on(n.href) ? "text-lime" : "hover:bg-raised"}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
