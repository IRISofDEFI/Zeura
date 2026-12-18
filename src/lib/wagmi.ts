import { createConfig, fallback, http, injected } from "wagmi";
import { here } from "@/chains";

const local = process.env.NEXT_PUBLIC_RPC; // only for testing against a local chain

export const chain = local ? { ...here.viem, contracts: undefined, rpcUrls: { default: { http: [local] } } } : here.viem;

export const wagmi = createConfig({
  chains: [chain],
  connectors: [injected()],
  ssr: true,
  batch: { multicall: true },
  transports: { [here.viem.id]: local ? http(local) : fallback(here.rpcs.map((u) => http(u))) },
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmi;
  }
}
