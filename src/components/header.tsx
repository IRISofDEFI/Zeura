"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./logo";
import { WalletButton } from "./wallet";

const NAV = [
  { href: "/", label: "Explore" },
  { href: "/launch", label: "Launch" },
  { href: "/mine", label: "My launches" },
];

export function Header() {
  const path = usePathname();
  const on = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-black/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 md:px-6">
        <Link href="/" className="flex items-center text-ink" aria-label="Zeura home">
          <Logo className="h-9 w-auto" />
        </Link>
        <nav aria-label="Main" className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto md:order-none md:w-auto">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={on(n.href) ? "page" : undefined}
              className={`flex min-h-10 shrink-0 items-center rounded-full px-4 font-medium ${on(n.href) ? "bg-ink text-black" : "text-mute hover:text-ink"}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto">
          <WalletButton />
        </div>
      </div>
    </header>
  );
}
