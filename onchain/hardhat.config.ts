import hardhatToolboxViem from "@nomicfoundation/hardhat-toolbox-viem";
import { defineConfig } from "hardhat/config";

export default defineConfig({
  plugins: [hardhatToolboxViem],
  solidity: {
    version: "0.8.28",
    settings: { optimizer: { enabled: true, runs: 800 }, evmVersion: "cancun" },
  },
  networks: {
    // Read only: deploying is done in the browser at /deploy, so no private key is ever stored here.
    baseSepolia: { type: "http", chainType: "op", url: "https://sepolia.base.org" },
  },
  test: { solidity: { fuzz: { runs: 500 } } },
});
