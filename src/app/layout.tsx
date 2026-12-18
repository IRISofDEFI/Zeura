import type { Metadata, Viewport } from "next";
import { Gloock, Inter } from "next/font/google";
import { Header } from "@/components/header";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const gloock = Gloock({ subsets: ["latin"], weight: "400", variable: "--font-gloock" });

export const metadata: Metadata = {
  metadataBase: new URL("https://zeura.vercel.app"),
  title: { default: "Zeura: launch it, lock it, prove it", template: "%s | Zeura" },
  description: "Launch a token with its liquidity locked, and a public page that proves it. On Base Sepolia, with test ETH.",
};
export const viewport: Viewport = { themeColor: "#000000" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${gloock.variable}`}>
      <body className="flex min-h-dvh flex-col font-sans text-[15px] antialiased">
        <Providers>
          <Header />
          <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 md:px-6">{children}</main>
        </Providers>
        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-1 px-4 py-5 text-[13px] text-mute md:px-6">
            <span>Runs on Base Sepolia with test ETH. Nothing here has real value.</span>
            <span>Not financial advice</span>
            <a className="text-lime hover:underline md:ml-auto" href="https://github.com/IRISofDEFI/zeura" target="_blank" rel="noreferrer">
              Code on GitHub
            </a>
          </div>
        </footer>
      </body>
    </html>
  );
}
