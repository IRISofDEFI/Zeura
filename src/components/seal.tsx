"use client";
import { useId } from "react";
import { useNow } from "./use-zeura";

const TURN = 2 * Math.PI;
const at = (r: number, f: number) => [200 + r * Math.sin(TURN * f), 200 - r * Math.cos(TURN * f)] as const;
const two = (n: number) => String(n).padStart(2, "0");

/** "181d 05:59:56" until `end`. */
export function countdown(end: number, now: number) {
  let s = Math.max(0, end - now);
  const d = Math.floor(s / 86_400);
  s %= 86_400;
  return `${d}d ${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

/**
 * The lock seal: a round dial whose lime arc shows how much of the lock is still to run, ending in
 * the logo's lime dot. The outer ring turns slowly; the middle holds the share locked and a live
 * countdown.
 */
export function Seal({
  fill, top, bottom, big, end, under, bad = false, label,
}: {
  /** 0 to 1: how much of the ring is lit. */
  fill: number;
  top: string;
  bottom: string;
  big: string;
  /** Unix time the lock ends, for the countdown. */
  end?: number;
  under: string;
  bad?: boolean;
  label: string;
}) {
  const id = useId().replace(/:/g, "");
  const now = useNow();
  const r = 151;
  const len = TURN * r;
  const f = Math.max(0, Math.min(1, fill));
  const [dx, dy] = at(r, f);
  const accent = bad ? "#ff6b6b" : "#ccff00";
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label={label} className="block h-auto w-full">
      <defs>
        <path id={`${id}t`} d="M200,200 m-176,0 a176,176 0 1,1 352,0" />
        <path id={`${id}b`} d="M200,200 m-184,0 a184,184 0 0,0 368,0" />
      </defs>
      <circle cx="200" cy="200" r="198" fill="#000" />
      <circle cx="200" cy="200" r="188" fill="none" stroke="#262626" />
      <g className="spin">
        <text fontSize="14" fontWeight="600" fill="#f2f2f2" letterSpacing="1.5">
          <textPath href={`#${id}t`} startOffset="50%" textAnchor="middle">{top}</textPath>
        </text>
        <text fontSize="13" fill="#999" letterSpacing="1">
          <textPath href={`#${id}b`} startOffset="50%" textAnchor="middle">{bottom}</textPath>
        </text>
        {Array.from({ length: 60 }, (_, i) => {
          const [x1, y1] = at(i % 5 ? 160 : 157, i / 60);
          const [x2, y2] = at(166, i / 60);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={i / 60 < f ? accent : "#3a3a3a"} strokeWidth={i % 5 ? 1.5 : 2.5} />;
        })}
        <circle cx="200" cy="200" r={r} fill="none" stroke="#1c1c1c" strokeWidth="10" />
        {f > 0 && (
          <>
            <circle className="draw" cx="200" cy="200" r={r} fill="none" stroke={accent} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${len * f} ${len}`} transform="rotate(-90 200 200)" />
            <circle cx={dx} cy={dy} r="11" fill={accent} stroke="#000" strokeWidth="5" />
          </>
        )}
      </g>
      <circle cx="200" cy="200" r="126" fill="none" stroke="#262626" />
      <text x="200" y="150" textAnchor="middle" fontSize="15" fill="#999">Liquidity locked</text>
      <text x="200" y="236" textAnchor="middle" fontSize={big.length > 5 ? 64 : 96} fill="#f2f2f2" letterSpacing="-3" style={{ fontFamily: "var(--font-gloock), Georgia, serif" }}>
        {big}
      </text>
      {end !== undefined && end > now && (
        <text x="200" y="276" textAnchor="middle" fontSize="22" fontWeight="600" fill={accent} suppressHydrationWarning>
          {countdown(end, now)}
        </text>
      )}
      <text x="200" y={end !== undefined && end > now ? 302 : 280} textAnchor="middle" fontSize="14" fill={bad ? "#ff6b6b" : "#999"}>
        {under}
      </text>
    </svg>
  );
}

/** The small ring used in lists: the token's picture or letter, ringed by its lock. */
export function MiniRing({ fill, children, bad = false }: { fill: number; children: React.ReactNode; bad?: boolean }) {
  const r = 22;
  const len = TURN * r;
  const f = Math.max(0, Math.min(1, fill));
  const a = TURN * f;
  const accent = bad ? "#ff6b6b" : "#ccff00";
  return (
    <span className="relative grid size-12 shrink-0 place-items-center md:size-13">
      <svg viewBox="0 0 52 52" className="absolute inset-0 size-full" aria-hidden>
        <circle cx="26" cy="26" r={r} fill="none" stroke="#262626" strokeWidth="3" />
        {f > 0 && (
          <>
            <circle cx="26" cy="26" r={r} fill="none" stroke={accent} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${len * f} ${len}`} transform="rotate(-90 26 26)" />
            <circle cx={26 + r * Math.sin(a)} cy={26 - r * Math.cos(a)} r="3.5" fill={accent} />
          </>
        )}
      </svg>
      <span className="relative size-[65%] overflow-hidden rounded-full">{children}</span>
    </span>
  );
}
