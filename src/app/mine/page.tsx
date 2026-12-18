import type { Metadata } from "next";
import { Mine } from "@/components/mine";

export const metadata: Metadata = { title: "My launches" };

export default function Page() {
  return (
    <div className="py-10">
      <h1 className="mb-6 font-display text-4xl md:text-5xl">My launches</h1>
      <Mine />
    </div>
  );
}
