import { baseSepolia as viem } from "viem/chains";
import type { ZeuraChain } from "./types";

export const baseSepolia: ZeuraChain = {
  key: "base-sepolia",
  name: "Base Sepolia",
  viem,
  rpcs: ["https://sepolia.base.org", "https://base-sepolia-rpc.publicnode.com"],
  testnet: true,
  native: { symbol: "ETH", wrapped: "0x4200000000000000000000000000000000000006" },
  // Uniswap V2, deployed by Uniswap Labs.
  dex: { name: "Uniswap V2", factory: "0x7Ae58f10f7849cA6F5fB71b7f45CB416c9204b1e", router: "0x1689E7B1F10000AE47eBfE339a4f69dECd19F602" },
  usdFeed: "0x4aDC67696bA383F43DD60A9e78F2C97Fbbfc7cb1", // Chainlink ETH / USD
  contracts: {
    launcher: "0xfdecf9e5f93593abfc0bcb852837bb68be21756b",
    locker: "0xf072041463b4c0ffcd681f8c3353aa76ecb392fe",
    profiles: "0x2cd037b11ead476d374d60ba80e6855892897f0a",
    drop: "0x0d127aa227f50cc9b88b20235fce220d66cbc7eb",
  },
  explorer: { name: "Basescan", url: "https://sepolia.basescan.org" },
  blockscout: "https://base-sepolia.blockscout.com",
  faucet: "https://docs.base.org/get-started/get-funds",
};
