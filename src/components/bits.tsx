"use client";
import Link from "next/link";
import { useState } from "react";
import { SCAN } from "@/lib/onchain";
import { left } from "@/lib/format";

/** A round badge with the token's first letter. */
export function Avatar({ symbol, size = "h-11 w-11 text-xl" }: { symbol: string; size?: string }) {
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-raised font-display text-lime ${size}`}>
      {symbol.slice(0, 1).toUpperCase() || "?"}
    </span>
  );
}

export function Chip({ children, tone = "plain" }: { children: React.ReactNode; tone?: "lime" | "plain" | "bad" }) {
  const look = tone === "lime" ? "bg-lime text-black" : tone === "bad" ? "bg-bad/15 text-bad" : "bg-raised text-ink";
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold ${look}`}>{children}</span>;
}

export function LockIcon({ open = false }: { open?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor" stroke="none" />
      <path d={open ? "M5 7V5a3 3 0 0 1 5.8-1" : "M5 7V5a3 3 0 0 1 6 0v2"} />
    </svg>
  );
}

/** How far through its lock a pool is, with the time left. */
export function LockBar({ progress, unlockAt, now }: { progress: number; unlockAt: number; now: number }) {
  return (
    <div>
      <div
        role="progressbar"
        aria-label="Time through the lock"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        className="h-2.5 overflow-hidden rounded-full bg-raised"
      >
        <div className="h-full rounded-full bg-lime" style={{ width: `${Math.max(2, progress * 100)}%` }} />
      </div>
      <p className="mt-2 text-[13px] text-mute">{now >= unlockAt ? "The lock has ended." : `${left(unlockAt, now)} left`}</p>
    </div>
  );
}

/** Shows what a wallet step is doing, or how it ended. */
export function StepNote({ busy, error, done, hash }: { busy: string | null; error: string | null; done: string | null; hash: string | null }) {
  if (!busy && !error && !done) return null;
  return (
    <div role="status" className={`mt-3 rounded-xl px-4 py-3 text-[14px] ${error ? "bg-bad/10 text-bad" : "bg-raised text-ink"}`}>
      <p>{busy ?? error ?? done}</p>
      {hash && (
        <a className="mt-1 inline-block text-lime hover:underline" href={`${SCAN}/tx/${hash}`} target="_blank" rel="noreferrer">
          See the transaction
        </a>
      )}
    </div>
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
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
      className="min-h-9 rounded-full border border-line px-3 text-[13px] text-mute hover:text-ink"
    >
      {copied ? "Copied" : label}
    </button>
  );
}

export function Empty({ title, text, action }: { title: string; text: string; action?: { href: string; label: string } }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      <p className="font-display text-2xl">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-mute">{text}</p>
      {action && (
        <Link href={action.href} className="mt-5 inline-flex min-h-11 items-center rounded-full bg-lime px-6 font-semibold text-black hover:bg-lime-up">
          {action.label}
        </Link>
      )}
    </div>
  );
}

export const panel = "rounded-2xl border border-line bg-panel p-5 md:p-6";
