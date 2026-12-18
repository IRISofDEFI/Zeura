import type { Metadata } from "next";
import { LaunchForm } from "@/components/launch-form";

export const metadata: Metadata = { title: "Launch a token" };

export default function Page() {
  return (
    <div className="py-10">
      <h1 className="font-display text-4xl md:text-5xl">Launch a token</h1>
      <p className="mb-8 mt-2 max-w-xl text-mute">Fill this in, press Launch, and confirm once in your wallet. It uses Base Sepolia test ETH, so it costs nothing real.</p>
      <LaunchForm />
    </div>
  );
}
