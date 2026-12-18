import type { NextRequest } from "next/server";
import { here } from "@/chains";
import { escape, parseToken, summary, type Summary } from "@/lib/server";

const W = 420;
const H = 96;
const short = (s: number) => new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** What the badge says, and how full its ring is. */
function words(s: Summary | null, now: number): { line: string; fill: number; bad: boolean } {
  if (!s) return { line: "Not a token", fill: 0, bad: true };
  if (s.zeura && s.unlockAt) {
    if (s.withdrawn) return { line: "Liquidity taken out", fill: 0, bad: true };
    if (now >= s.unlockAt) return { line: `Lock ended ${short(s.unlockAt)}`, fill: 0, bad: true };
    const span = Math.max(1, s.unlockAt - (s.createdAt ?? now));
    const pct = (s.lockedPct ?? 0) >= 99.995 ? "100%" : `${(s.lockedPct ?? 0).toFixed(1)}%`;
    return { line: `${pct} until ${short(s.unlockAt)}`, fill: Math.min(1, (s.unlockAt - now) / span), bad: false };
  }
  if (s.lockedPct === null) return { line: "No pool found", fill: 0, bad: true };
  const p = s.lockedPct;
  return { line: p >= 99.995 ? "100% burned or locked" : `${p.toFixed(p >= 10 ? 0 : 1)}% burned or locked`, fill: p / 100, bad: p < 50 };
}

/** A live proof badge for any token: an SVG image that anyone can put on a website or in a README. */
export async function GET(req: NextRequest, ctx: RouteContext<"/badge/[token]">) {
  const token = parseToken((await ctx.params).token);
  if (!token) return new Response("Not a token address", { status: 400 });
  const light = req.nextUrl.searchParams.get("theme") === "light";
  const s = await summary(token).catch(() => null);
  const { line, fill, bad } = words(s, Math.floor(Date.now() / 1000));

  const ink = light ? "#000000" : "#f2f2f2";
  const bg = light ? "#ffffff" : "#000000";
  const edge = light ? "#d6d6d6" : "#262626";
  const accent = bad ? "#ff6b6b" : light ? "#000000" : "#ccff00";
  const r = 26;
  const len = 2 * Math.PI * r;
  const a = 2 * Math.PI * fill;
  const dot = [48 + r * Math.sin(a), 48 - r * Math.cos(a)];
  const name = escape(s ? `${s.symbol.slice(0, 12)} on ${here.name}` : here.name);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escape(`Liquidity: ${line}`)}">
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="20" fill="${bg}" stroke="${edge}"/>
<circle cx="48" cy="48" r="${r}" fill="none" stroke="${edge}" stroke-width="6"/>
${fill > 0 ? `<circle cx="48" cy="48" r="${r}" fill="none" stroke="${accent}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${len * fill} ${len}" transform="rotate(-90 48 48)"/><circle cx="${dot[0]}" cy="${dot[1]}" r="5" fill="${accent}" stroke="${bg}" stroke-width="2"/>` : ""}
<g font-family="Helvetica, Arial, sans-serif">
<text x="92" y="30" font-size="13" fill="#999999">Liquidity locked</text>
<text x="92" y="56" font-size="21" font-weight="700" fill="${bad ? "#ff6b6b" : ink}">${escape(line)}</text>
<text x="92" y="78" font-size="12" fill="#999999">${name}. Checked live by Zeura</text>
</g>
</svg>`;
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=3600",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
