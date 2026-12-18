import type { Metadata } from "next";
import { wrap } from "@/lib/ui";
import { Mine } from "@/components/mine";

export const metadata: Metadata = { title: "My launches" };

export default function Page() {
  return (
    <div className={`${wrap} pb-20 pt-6`}>
      <h1 className="font-display text-[clamp(48px,6vw,84px)] leading-[0.95] tracking-[-0.03em]">My launches</h1>
      <p className="mb-9 mt-4 max-w-[34em] text-[17px] text-mute">Tokens launched from your wallet. Open one to make its lock longer, or to add a picture and links.</p>
      <Mine />
    </div>
  );
}
