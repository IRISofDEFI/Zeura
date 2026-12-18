import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAddress, isAddress } from "viem";
import { TokenView } from "@/components/token-view";

export async function generateMetadata({ params }: PageProps<"/token/[address]">): Promise<Metadata> {
  const { address } = await params;
  return { title: isAddress(address) ? `Token ${address.slice(0, 6)}…${address.slice(-4)}` : "Not found" };
}

export default async function Page({ params }: PageProps<"/token/[address]">) {
  const { address } = await params;
  if (!isAddress(address)) notFound();
  return <TokenView token={getAddress(address)} />;
}
