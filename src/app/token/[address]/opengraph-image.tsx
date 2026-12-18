import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { here } from "@/chains";
import { parseToken, picture, summary } from "@/lib/server";

export const alt = "A token's liquidity lock, checked by Zeura";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 300;

const gloock = readFile(join(process.cwd(), "assets/Gloock-Regular.ttf"));
const day = (s: number) => new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** The picture shown when a token's page is shared: its name, picture and lock. */
export default async function Image({ params }: { params: Promise<{ address: string }> }) {
  const token = parseToken((await params).address);
  const s = token ? await summary(token).catch(() => null) : null;
  const pic = token && s?.picture ? await picture(token).catch(() => null) : null;
  const src = pic && (pic.type === "image/jpeg" || pic.type === "image/png") ? `data:${pic.type};base64,${Buffer.from(pic.bytes).toString("base64")}` : null;

  const now = Math.floor(Date.now() / 1000);
  const active = !!s?.zeura && !!s.unlockAt && !s.withdrawn && now < s.unlockAt;
  const pct = s?.lockedPct ?? 0;
  const big = !s ? "?" : s.zeura && s.withdrawn ? "Out" : pct >= 99.995 ? "100%" : `${pct.toFixed(0)}%`;
  const under = !s ? "Not a token" : s.zeura ? (s.withdrawn ? "Liquidity taken out" : active ? `until ${day(s.unlockAt!)}` : "Lock ended") : s.lockedPct === null ? "No pool found" : "burned or locked";
  const fill = active ? Math.min(1, (s!.unlockAt! - now) / Math.max(1, s!.unlockAt! - (s!.createdAt ?? now))) : s && !s.zeura ? pct / 100 : 0;
  const r = 190;
  const len = 2 * Math.PI * r;
  const a = 2 * Math.PI * fill;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#000", color: "#f2f2f2", padding: 64, position: "relative", fontFamily: "Gloock" }}>
        <div style={{ position: "absolute", left: 560, top: -100, width: 760, height: 760, display: "flex", background: "radial-gradient(circle at 50% 50%, rgba(204,255,0,0.26) 0%, rgba(204,255,0,0.1) 35%, rgba(0,0,0,0) 68%)" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 600 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} width={120} height={120} style={{ borderRadius: 9999 }} alt="" />
            ) : (
              <div style={{ width: 120, height: 120, borderRadius: 9999, background: "#1a1a1a", color: "#ccff00", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 64 }}>
                {(s?.symbol ?? "?").slice(0, 1).toUpperCase()}
              </div>
            )}
            <div style={{ display: "flex", fontSize: 34, color: "#999" }}>{s?.symbol.slice(0, 12) ?? ""}</div>
          </div>
          <div style={{ display: "flex", fontSize: 96, lineHeight: 1, letterSpacing: -3 }}>{(s?.name ?? "Unknown token").slice(0, 22)}</div>
          <div style={{ display: "flex", fontSize: 30, color: "#999" }}>{`Checked live on ${here.name} by Zeura`}</div>
        </div>
        <div style={{ display: "flex", position: "relative", width: 460, height: 460, marginLeft: 20, marginTop: 20 }}>
          <svg width="460" height="460" viewBox="0 0 460 460" style={{ position: "absolute", left: 0, top: 0 }}>
            <circle cx="230" cy="230" r="226" fill="#000" />
            <circle cx="230" cy="230" r={r} fill="none" stroke="#262626" strokeWidth="14" />
            {fill > 0 && <circle cx="230" cy="230" r={r} fill="none" stroke="#ccff00" strokeWidth="14" strokeLinecap="round" strokeDasharray={`${len * fill} ${len}`} transform="rotate(-90 230 230)" />}
            {fill > 0 && <circle cx={230 + r * Math.sin(a)} cy={230 - r * Math.cos(a)} r="14" fill="#ccff00" stroke="#000" strokeWidth="6" />}
          </svg>
          <div style={{ position: "absolute", left: 0, top: 0, width: 460, height: 460, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <div style={{ display: "flex", fontSize: 30, color: "#999" }}>Liquidity locked</div>
            <div style={{ display: "flex", fontSize: 130, lineHeight: 1.05, letterSpacing: -4 }}>{big}</div>
            <div style={{ display: "flex", fontSize: 30, color: active || (s && !s.zeura && pct >= 99) ? "#ccff00" : "#ff6b6b" }}>{under}</div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Gloock", data: await gloock, weight: 400, style: "normal" }] },
  );
}
