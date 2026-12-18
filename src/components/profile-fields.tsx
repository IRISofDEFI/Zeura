"use client";
import { useId, useState } from "react";
import { bytesToHex, type Hex } from "viem";
import { shrink } from "@/lib/picture";

export type Details = { description: string; website: string; x: string };
export const NO_DETAILS: Details = { description: "", website: "", x: "" };

/** The same rules the profiles contract applies, so mistakes show before the wallet opens. */
export function detailProblems(d: Details): Partial<Record<keyof Details, string>> {
  const p: Partial<Record<keyof Details, string>> = {};
  if (new TextEncoder().encode(d.description).length > 280) p.description = "Keep it to 280 characters.";
  const w = d.website.trim();
  if (w && (!/^https:\/\/[^\s"'<>]+$/.test(w) || w.length > 100)) p.website = "Start it with https:// and leave out spaces.";
  const x = d.x.trim().replace(/^@/, "");
  if (x && !/^[A-Za-z0-9_]{1,15}$/.test(x)) p.x = "Letters, numbers and _ only, up to 15.";
  return p;
}

export const cleanDetails = (d: Details): Details => ({ description: d.description.trim(), website: d.website.trim(), x: d.x.trim().replace(/^@/, "") });

/** A chosen picture, ready to store: its bytes as hex, and a link to show it. */
export type Picked = { hex: Hex; url: string; size: number };

/** Choose or drop a picture. It's cropped square and shrunk to fit on the chain. */
export function PictureField({ value, onChange, current, light = false }: { value: Picked | null; onChange: (p: Picked | null) => void; current?: string | null; light?: boolean }) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);

  async function take(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const s = await shrink(file);
      onChange({ hex: bytesToHex(s.bytes), url: s.url, size: s.bytes.length });
    } catch (e) {
      setError(e instanceof Error ? e.message : "That picture couldn't be used.");
    }
    setBusy(false);
  }

  const shown = value?.url ?? current ?? null;
  const box = light ? "bg-white ring-black/15" : "bg-panel ring-line";
  return (
    <div>
      <label
        htmlFor={id}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }}
        className={`relative flex cursor-pointer items-center gap-4 rounded-[22px] p-3.5 ring-1 ring-inset ${box} ${over ? "ring-2 ring-lime" : ""} focus-within:ring-2 focus-within:ring-lime hover:ring-mute`}
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local preview
          <img src={shown} alt="" className="size-18 shrink-0 rounded-2xl object-cover" />
        ) : (
          <span aria-hidden className={`grid size-18 shrink-0 place-items-center rounded-2xl ${light ? "bg-black/5" : "bg-raised"}`}>
            <svg viewBox="0 0 24 24" className="size-7 text-mute" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="9" cy="9.5" r="1.8" /><path d="m21 15-4.5-4.5L7 20" /></svg>
          </span>
        )}
        <span className="text-[14px] text-mute">
          <b className={`block text-[16px] font-semibold ${light ? "text-black" : "text-ink"}`}>{busy ? "Shrinking it…" : shown ? "Choose another picture" : "Choose a picture"}</b>
          {value ? `Ready: ${(value.size / 1000).toFixed(1)} KB, stored on the chain` : "or drop one here"}
        </span>
        <input id={id} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="absolute inset-0 cursor-pointer opacity-0" onChange={(e) => void take(e.target.files?.[0])} />
      </label>
      {value && (
        <button type="button" onClick={() => onChange(null)} className="mt-2 min-h-10 text-[14px] font-semibold text-mute underline underline-offset-4 hover:text-ink">
          Remove this picture
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-[14px] text-bad">{error}</p>}
    </div>
  );
}

const input = "min-h-13 w-full min-w-0 rounded-2xl bg-panel px-4 text-[16px] outline-none ring-1 ring-line ring-inset placeholder:text-soft focus:ring-2 focus:ring-lime";

/** Description, website and X, all optional. */
export function DetailsFields({ value, onChange, problems }: { value: Details; onChange: (d: Details) => void; problems: Partial<Record<keyof Details, string>> }) {
  const id = useId();
  const field = (k: keyof Details, label: string, props: React.InputHTMLAttributes<HTMLInputElement> & { area?: boolean }) => {
    const { area, ...rest } = props;
    const shared = {
      id: `${id}-${k}`,
      value: value[k],
      "aria-invalid": !!problems[k],
      "aria-describedby": problems[k] ? `${id}-${k}-err` : undefined,
    };
    return (
      <div>
        <label htmlFor={`${id}-${k}`} className="mb-2 block text-[15px] font-semibold">{label}</label>
        {area ? (
          <textarea {...shared} rows={3} maxLength={280} placeholder={rest.placeholder} onChange={(e) => onChange({ ...value, [k]: e.target.value })} className={`${input} py-3`} />
        ) : (
          <input {...shared} {...rest} onChange={(e) => onChange({ ...value, [k]: e.target.value })} className={input} />
        )}
        {problems[k] && <p id={`${id}-${k}-err`} className="mt-1.5 text-[14px] text-bad">{problems[k]}</p>}
      </div>
    );
  };
  return (
    <div className="grid gap-5">
      {field("description", "Description", { area: true, placeholder: "What's the meme? One or two lines." })}
      <div className="grid gap-5 sm:grid-cols-2">
        {field("x", "X username", { placeholder: "orbitcat", autoComplete: "off", maxLength: 16 })}
        {field("website", "Website", { placeholder: "https://", inputMode: "url", autoComplete: "off", maxLength: 100 })}
      </div>
    </div>
  );
}
