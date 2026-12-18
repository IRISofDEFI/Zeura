import type { Metadata, Viewport } from "next";
import { Gloock, Instrument_Sans } from "next/font/google";
import Link from "next/link";
import { Header } from "@/components/header";
import { Logo } from "@/components/logo";
import { Providers } from "@/components/providers";
import { CHAIN, CODE, LAUNCHER, TEST } from "@/lib/onchain";
import { wrap } from "@/lib/ui";
import "./globals.css";

const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument" });
const gloock = Gloock({ subsets: ["latin"], weight: "400", variable: "--font-gloock" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://zeura.vercel.app"),
  title: { default: "Zeura: launch it, lock it, prove it", template: "%s | Zeura" },
  description: `Launch a token with its liquidity locked, and check any token before you buy. On ${CHAIN.name}.`,
};
export const viewport: Viewport = { themeColor: "#000000" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${instrument.variable} ${gloock.variable}`}>
      <body className="flex min-h-dvh flex-col overflow-x-clip font-sans text-[16px] antialiased">
        <Providers>
          <Header />
          <main className="flex w-full flex-1 flex-col">{children}</main>
        </Providers>
        <footer className="border-t border-line">
          <div className={`${wrap} pb-10 pt-14`}>
            <Link href="/" aria-label="Zeura home" className="block w-full max-w-[520px] text-ink">
              <Logo className="h-auto w-full" />
            </Link>
            <div className="mt-10 flex flex-wrap justify-between gap-x-8 gap-y-3 border-t border-line pt-6 text-[14px] text-mute">
              <p>
                Runs on {CHAIN.name}
                {TEST ? " with free test coins, so nothing here has real value" : ""}. Tested, not audited. Not financial advice.
              </p>
              <p className="flex flex-wrap gap-x-6 gap-y-2">
                {LAUNCHER && <a className="hover:text-ink" href={`${CODE}/${LAUNCHER}#code`} target="_blank" rel="noreferrer">Contract code</a>}
                <a className="hover:text-ink" href="https://github.com/IRISofDEFI/zeura" target="_blank" rel="noreferrer">GitHub</a>
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
