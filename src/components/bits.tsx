"use client";
import Link from "next/link";
import { useState } from "react";
import { SCAN } from "@/lib/onchain";

/** Shows what a wallet step is doing, or how it ended. */
export function StepNote({ busy, error, done, hash, light = false }: { busy: string | null; error: string | null; done: string | null; hash: string | null; light?: boolean }) {
  if (!busy && !error && !done) return null;
  const tone = error ? "bg-bad/12 text-bad" : light ? "bg-black/6 text-black" : "bg-raised text-ink";
  return (
    <div role="status" className={`mt-3 rounded-2xl px-4 py-3 text-[15px] ${tone}`}>
      <p>{busy ?? error ?? done}</p>
      {hash && (
        <a className={`mt-1 inline-block font-semibold underline-offset-4 hover:underline ${light ? "text-black" : "text-lime"}`} href={`${SCAN}/tx/${hash}`} target="_blank" rel="noreferrer">
          See the transaction
        </a>
      )}
    </div>
  );
}

export function CopyButton({ text, label = "Copy", className = "" }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className={`min-h-10 rounded-full border border-line px-4 text-[14px] font-semibold hover:border-mute ${className}`}
    >
      {copied ? "Copied" : label}
    </button>
  );
}

export function Empty({ title, text, action }: { title: string; text: string; action?: { href: string; label: string } }) {
  return (
    <div className="border-y border-line py-14 text-center">
      <p className="font-display text-4xl">{title}</p>
      <p className="mx-auto mt-3 max-w-md text-mute">{text}</p>
      {action && (
        <Link href={action.href} className="mt-6 inline-flex min-h-13 items-center rounded-full bg-lime px-7 font-semibold text-black hover:bg-lime-up">
          {action.label}
        </Link>
      )}
    </div>
  );
}

/** When the chain can't be reached. */
export function Retry({ onRetry, what }: { onRetry: () => void; what: string }) {
  return (
    <p className="py-10 text-mute">
      Couldn&apos;t reach {what}.{" "}
      <button type="button" onClick={onRetry} className="font-semibold text-lime underline underline-offset-4">Try again</button>
    </p>
  );
}

/** A tick, a warning sign, a cross or a question mark, so a check's result never rests on colour alone. */
export function ToneIcon({ tone }: { tone: "good" | "warn" | "bad" | "unknown" }) {
  const bg = tone === "good" ? "bg-lime text-black" : tone === "warn" ? "bg-[#ffb020] text-black" : tone === "bad" ? "bg-bad text-black" : "bg-raised text-mute";
  return (
    <span className={`grid size-8 shrink-0 place-items-center rounded-full ${bg}`} aria-hidden>
      <svg viewBox="0 0 24 24" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {tone === "good" && <path d="m5 12 5 5 9-10" />}
        {tone === "warn" && <path d="M12 6v7M12 18h.01" />}
        {tone === "bad" && <path d="M7 7l10 10M17 7 7 17" />}
        {tone === "unknown" && <path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 18h.01" />}
      </svg>
    </span>
  );
}
