import { createConfig, fallback, http, injected } from "wagmi";
import { baseSepolia } from "wagmi/chains";

const local = process.env.NEXT_PUBLIC_RPC; // only for testing against a local chain

export const chain = local
  ? { ...baseSepolia, contracts: undefined, rpcUrls: { default: { http: [local] } } }
  : baseSepolia;

export const wagmi = createConfig({
  chains: [chain],
  connectors: [injected()],
  ssr: true,
  batch: { multicall: true },
  transports: {
    [baseSepolia.id]: local ? http(local) : fallback([http("https://sepolia.base.org"), http("https://base-sepolia-rpc.publicnode.com")]),
  },
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmi;
  }
}
