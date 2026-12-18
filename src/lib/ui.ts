// Plain values and helpers shared by server and client components.
// They live outside the "use client" files so server pages get real strings, not client references.

/** Page width: content up to 1240px, with side room that grows on big screens. */
export const wrap = "mx-auto w-full min-w-0 max-w-[1240px] px-4 md:px-[4vw] xl:px-0";

/** "+21% since launch", or "unchanged since launch" while it rounds to nothing. */
export function sinceLaunch(change: number) {
  if (Math.abs(change) < 0.05) return { text: "unchanged since launch", tone: "text-mute" };
  const n = Math.abs(change);
  return { text: `${change > 0 ? "+" : "−"}${n.toFixed(n >= 10 ? 0 : 1)}% since launch`, tone: change > 0 ? "text-lime" : "text-bad" };
}
