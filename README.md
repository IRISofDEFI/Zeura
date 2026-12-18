# Zeura

**Launch it. Lock it. Prove it.**

Zeura launches a token with its liquidity locked from the very first second, and gives every token a public page that proves it. It runs on the Base Sepolia test network with free test ETH, so nothing here has real value.

## Why it exists

The most common way people lose money on new tokens is a "rug pull": the creator adds liquidity so people can buy, then pulls it all back out and leaves buyers with tokens nobody can sell. Zeura makes that impossible for the length of the lock:

1. **One transaction** creates the token, opens a Uniswap V2 pool with the creator's ETH, and sends **every** LP token straight into a locker.
2. **The locker** releases them to the creator only after the date they chose. Not earlier, not to anyone else, not even to Zeura. The creator can make a lock longer, never shorter.
3. **The proof page** reads all of this from the chain, so buyers don't have to trust anyone's word.

## How to use it

### Launch a token

1. Open Zeura and click **Launch a token**.
2. Click **Connect wallet** and approve. If asked, switch to Base Sepolia.
3. Fill in:
   - **Name** and **Symbol**, like *Moon Cat* and *MCAT*
   - **Total supply**, or tap 1M, 100M, 1B or 1T
   - **Test ETH to start the pool**: this sets the starting price
   - **You keep**: up to 20% of the supply for yourself. The rest goes into the pool
   - **Lock the liquidity for**: 1 month, 3 months, 6 months or 1 year
4. Check the summary on the right: starting price, market cap and unlock date.
5. Click **Launch token** and confirm once in your wallet. Zeura opens your token's page when it's done.

### Check a token before buying

Open any token from **Explore**. Under **Proof for buyers** you'll see:

| Check | What it means |
|---|---|
| Made with Zeura | The token runs Zeura's plain token code |
| Liquidity locked | Share of the pool's LP tokens that nobody can pull out |
| Creator can take the liquidity | "Not yet" until the unlock date |
| Creator can make more tokens | Always "No": the whole supply is made at launch |
| Fees or blocked wallets | Always "None": transfers are plain |
| Creator kept | How much of the supply the creator took at launch |

### Buy and sell

On a token's page, use **Trade**. Choose **Buy** or **Sell**, type an amount, and confirm. Trades go through Uniswap V2 and stop if the price moves more than 2% before they land. Selling asks you to allow exactly the amount you're selling, and no more.

### Manage your launches

**My launches** lists every token your wallet launched. On a token's page you can make the lock longer, and once the lock has ended, take the liquidity out. Buyers will see on the proof page that you did.

### Getting test ETH

You need a little Base Sepolia ETH. The [Base faucet list](https://docs.base.org/get-started/get-funds) has free ones. Network details, if your wallet needs them:

| Setting | Value |
|---|---|
| Network name | Base Sepolia |
| RPC URL | `https://sepolia.base.org` |
| Chain ID | `84532` |
| Currency symbol | ETH |
| Block explorer | `https://sepolia.basescan.org` |

## For developers

### Built with

Next.js 16, React 19, TypeScript, Tailwind CSS 4, wagmi, viem and TanStack Query. Contracts in Solidity 0.8.28 with OpenZeppelin 5 and Hardhat 3, on top of Uniswap V2. Dollar values come from Chainlink's ETH/USD feed.

### Where things are

| Path | Job |
|---|---|
| `onchain/contracts/ZeuraLauncher.sol` | Creates the token, fills the pool and locks the LP tokens, in one transaction |
| `onchain/contracts/LiquidityLocker.sol` | Holds LP tokens until their unlock date |
| `onchain/contracts/ZeuraToken.sol` | The token: fixed supply, no owner, no fees |
| `onchain/test/` | Contract tests against a real Uniswap V2, plus fuzz tests |
| `src/components/use-zeura.ts` | Reading launches, pools and locks, and sending transactions |
| `src/components/token-view.tsx` | The proof page, trading and the creator's controls |
| `src/lib/math.ts` | Uniswap sums, slippage and lock progress |
| `tests/` | Tests for the website's sums |

### Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # the website's sums
npm run typecheck
```

### Live contracts

On Base Sepolia. The source code of both is verified, so anyone can read it and check it matches.

| Contract | Address | Source code |
|---|---|---|
| ZeuraLauncher | [`0xfdecf9e5f93593abfc0bcb852837bb68be21756b`](https://base-sepolia.blockscout.com/address/0xfdecf9e5f93593abfc0bcb852837bb68be21756b) | [Verified](https://sourcify.dev/server/repo-ui/84532/0xfdecf9e5f93593abfc0bcb852837bb68be21756b) |
| LiquidityLocker | [`0xf072041463b4c0ffcd681f8c3353aa76ecb392fe`](https://base-sepolia.blockscout.com/address/0xf072041463b4c0ffcd681f8c3353aa76ecb392fe) | [Verified](https://sourcify.dev/server/repo-ui/84532/0xf072041463b4c0ffcd681f8c3353aa76ecb392fe) |

### Test the contracts

```bash
cd onchain
npm install
npm test
```

The tests launch tokens on a real copy of Uniswap V2 built from Uniswap's own published code, then trade them, lock and unlock them, and try every way to break the rules. Two fuzz tests run 500 random cases each. See the [contracts README](onchain/README.md).

### Deploy your own

1. Run `npm run dev` and open `http://localhost:3000/deploy`. This page only exists on your computer.
2. Connect a wallet with Base Sepolia ETH and click **Start**. Confirm both contracts. Your wallet signs, so no private key is ever typed into a file.
3. The site uses Zeura's live contracts by default. To use yours instead, put their addresses in `.env.local` and restart:

   ```bash
   NEXT_PUBLIC_LOCKER=0x...
   NEXT_PUBLIC_LAUNCHER=0x...
   ```

### Earlier version

This repository used to hold NeuraDex, an AI trading interface. It's kept in the `neuradex` branch.

---

*Test network only. The contracts are tested but not audited. Not financial advice.*
