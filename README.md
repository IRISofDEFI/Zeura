# Zeura

**Launch it. Lock it. Prove it.**

Zeura launches a token with its liquidity locked from the very first second, and gives every token a public page that proves it. It also checks tokens Zeura didn't make, so buyers can see the risks before they buy. It runs on the Base Sepolia test network with free test ETH, so nothing here has real value.

![Zeura home page](docs/screens/home.jpg)

## Why it exists

The most common way people lose money on new tokens is a "rug pull": the creator adds liquidity so people can buy, then pulls it all back out and leaves buyers with tokens nobody can sell. Zeura makes that impossible for the length of the lock:

1. **One transaction** creates the token, opens a Uniswap V2 pool with the creator's ETH, and sends **every** LP token straight into a locker.
2. **The locker** releases them to the creator only after the date they chose. Not earlier, not to anyone else, not even to Zeura. The creator can make a lock longer, never shorter.
3. **The proof page** reads all of this from the chain, so buyers don't have to trust anyone's word.

Zeura is more than a launcher in four ways:

- **It checks any token.** Paste any token address and Zeura reads its code and its pool: is the liquidity locked, can someone make more tokens, block sellers, change fees or swap the code, and how much the top 10 wallets hold.
- **The creator is on the record.** Buyers see whether the creator locked their own share, what they gave away to their community, and whether they pulled the liquidity out of their earlier launches.
- **The proof travels.** Every token gets a share card for X and other apps, and a live badge any website can show. Both update as the lock runs down.
- **It's built to move.** Each network is one settings file. Moving to another EVM network is a settings file and a deploy. See [Porting Zeura](docs/PORTING.md).

![A token's proof page](docs/screens/token.jpg)

## How to use it

### Launch a token

1. Open Zeura and click **Launch a token**.
2. Click **Connect wallet** and approve. If asked, switch to Base Sepolia.
3. Fill in:
   - **Name** and **Symbol**, like *Moon Cat* and *MCAT*
   - **Total supply**, or tap 1M, 100M, 1B or 1T
   - **Test ETH to start the pool**: this sets the starting price
   - **You keep**: up to 20% of the supply for yourself. The rest goes into the pool. Tick **Lock my share too** to lock it for as long as the liquidity
   - **Lock the liquidity for**: 1 month, 3 months, 6 months or 1 year
   - **Picture** (optional): your meme. PNG, JPEG, GIF or WebP. Zeura crops it square and shrinks it to 24 KB so it fits on the chain
   - **Description and links** (optional): a short line, a website and an X handle
4. Check the preview on the right: it's what buyers will see, with the starting price, market cap and unlock date.
5. Click **Launch token** and confirm in your wallet. If you added a picture or links, confirm a second time to save them. Zeura opens your token's page when it's done.

The picture is stored on the chain itself, not on a server, so nobody can take it down. Only the token's creator can change it.

![Launching a token](docs/screens/launch.jpg)

### Check a token before buying

Open any token from **Explore**, or paste any token address into **Check a token**. It works for tokens Zeura didn't make too. You'll see:

| Check | What it means |
|---|---|
| Made with Zeura | The token runs Zeura's plain token code |
| Liquidity locked | Share of the pool's LP tokens that are locked in Zeura's locker or burned |
| Can make more tokens | Whether the code has a function to mint new tokens |
| Can stop trading or block wallets | Whether the code can pause trading or blocklist wallets |
| Can change trading fees | Whether the code can set fees or taxes |
| Can limit how much you buy or hold | Whether the code can cap wallet or trade sizes |
| Someone controls the token | Whether a wallet owns it and can use owner-only functions |
| Its code can be replaced | Whether it's an upgradeable proxy |
| Source code published | Whether anyone can read the code on the explorer |
| Top 10 wallets hold | Their share of the supply, leaving out the pool, lockers and burned tokens |
| Creator kept | How much of the supply the creator took at launch (Zeura tokens only) |
| Creator's share locked | How much of that share is locked in the creator's name, and how much their wallet holds now (Zeura tokens only) |
| Given to the community | What the creator sent out with Zeura's airdrop, if anything (Zeura tokens only) |
| Creator's past launches | Their other Zeura launches, and on how many they took the liquidity out (Zeura tokens only) |

Zeura finds these by reading the token's code for known functions and its storage for proxy settings. A function being present doesn't prove it will be misused, and a token can hide powers in ways this can't see, so treat the checks as a warning light, not a guarantee.

![Checking a token Zeura didn't make](docs/screens/check.jpg)

### Share the proof

On a token's page, **Share the proof** has:

- **Copy the link** and **Post on X**. The link shows a card with the picture and the lock.
- **A live badge** for any website, as HTML or Markdown. It's an image at `/badge/<token>` that always shows the current lock. Add `?theme=light` for light pages.

### Buy and sell

On a token's page, use **Trade**. Choose **Buy** or **Sell**, type an amount, and confirm. Trades go through Uniswap V2 and stop if the price moves more than 2% before they land. Selling asks you to allow exactly the amount you're selling, and no more.

### Manage your launches

**My launches** lists every token your wallet launched. On a token's page you can:

- make the liquidity lock longer
- **lock your share**: all of it or part, for 1 month to 1 year
- **airdrop to your community**: paste up to 500 wallet addresses and pick how much each gets. Repeats, your own wallet and anything that isn't an address are left out for you
- change the picture and links
- once the lock has ended, take the liquidity out

Buyers see all of it on the proof page.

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
| `onchain/contracts/ZeuraProfiles.sol` | Each token's picture, description and links, stored on the chain |
| `onchain/contracts/ZeuraDrop.sol` | The creator's airdrops, sent and recorded in one transaction |
| `src/components/creator-tools.tsx` | Locking the creator's share, and the airdrop form |
| `src/chains/` | One settings file per network: contracts, exchange, explorer, price feed |
| `src/lib/check.ts` | Finds a token's powers by reading its code |
| `src/app/api/extra/`, `src/app/img/`, `src/app/badge/` | Top holders and published code, pictures, and the live badge |
| `src/app/token/[address]/opengraph-image.tsx` | The share card |
| `onchain/test/` | Contract tests against a real Uniswap V2, plus fuzz tests |
| `src/components/use-zeura.ts` | Reading launches, pools and locks, and sending transactions |
| `src/components/token-view.tsx` | The proof page, trading and the creator's controls |
| `src/lib/math.ts` | Uniswap sums, slippage and lock progress |
| `tests/` | Tests for the website's sums and the token checks |

### Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # the website's sums and token checks
npm run typecheck
```

Optional settings, in `.env.local`:

| Setting | What it does |
|---|---|
| `NEXT_PUBLIC_CHAIN` | Which network file in `src/chains/` to use. Default `base-sepolia` |
| `NEXT_PUBLIC_SITE_URL` | The site's public address, for share cards. Like `https://zeura.vercel.app` |
| `NEXT_PUBLIC_RPC` | Read the chain from this node instead of the public ones |
| `HIDDEN_TOKENS` | Comma-separated token addresses whose picture and share card stay hidden, if one breaks the rules |

### Live contracts

On Base Sepolia. The source code of all four is verified, so anyone can read it and check it matches.

| Contract | Address | Source code |
|---|---|---|
| ZeuraLauncher | [`0xfdecf9e5f93593abfc0bcb852837bb68be21756b`](https://base-sepolia.blockscout.com/address/0xfdecf9e5f93593abfc0bcb852837bb68be21756b) | [Verified](https://sourcify.dev/server/repo-ui/84532/0xfdecf9e5f93593abfc0bcb852837bb68be21756b) |
| LiquidityLocker | [`0xf072041463b4c0ffcd681f8c3353aa76ecb392fe`](https://base-sepolia.blockscout.com/address/0xf072041463b4c0ffcd681f8c3353aa76ecb392fe) | [Verified](https://sourcify.dev/server/repo-ui/84532/0xf072041463b4c0ffcd681f8c3353aa76ecb392fe) |
| ZeuraProfiles | [`0x2cd037b11ead476d374d60ba80e6855892897f0a`](https://base-sepolia.blockscout.com/address/0x2cd037b11ead476d374d60ba80e6855892897f0a) | [Verified](https://sourcify.dev/server/repo-ui/84532/0x2cd037b11ead476d374d60ba80e6855892897f0a) |
| ZeuraDrop | [`0x0d127aa227f50cc9b88b20235fce220d66cbc7eb`](https://base-sepolia.blockscout.com/address/0x0d127aa227f50cc9b88b20235fce220d66cbc7eb) | [Verified](https://sourcify.dev/server/repo-ui/84532/0x0d127aa227f50cc9b88b20235fce220d66cbc7eb) |

### Test the contracts

```bash
cd onchain
npm install
npm test
```

The tests launch tokens on a real copy of Uniswap V2 built from Uniswap's own published code, then trade them, lock and unlock them, and try every way to break the rules. Two fuzz tests run 500 random cases each. See the [contracts README](onchain/README.md).

### Deploy your own

1. Run `npm run dev` and open `http://localhost:3000/deploy`. This page only exists on your computer.
2. Connect a wallet with Base Sepolia ETH and click **Start**. It deploys only the contracts that are missing, and you confirm each one. Your wallet signs, so no private key is ever typed into a file.
3. The site uses Zeura's live contracts by default. To use yours instead, put their addresses in `.env.local` and restart:

   ```bash
   NEXT_PUBLIC_LOCKER=0x...
   NEXT_PUBLIC_LAUNCHER=0x...
   NEXT_PUBLIC_PROFILES=0x...
   NEXT_PUBLIC_DROP=0x...
   ```

   Or, for good, put them in the network's file in `src/chains/`.

### Earlier version

This repository used to hold NeuraDex, an AI trading interface. It's kept in the `neuradex` branch.

---

*Test network only. The contracts are tested but not audited. Not financial advice.*
