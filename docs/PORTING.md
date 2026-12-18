# Porting Zeura to another network

Zeura is built so it can follow a network's builder programme or launch. There are two cases. Another EVM network takes a settings file and a deploy. A network with a different virtual machine, such as Stellar, needs the contracts rewritten, but the website and the idea carry over.

## Another EVM network

You need a Uniswap V2-style exchange on that network: a factory that makes pools and a router that trades. Most EVM networks have one, either Uniswap itself or a fork.

1. **Copy the settings.** Copy `src/chains/base-sepolia.ts` to a new file, like `src/chains/monad-testnet.ts`, and fill it in:

   | Field | What to put |
   |---|---|
   | `key` | A short name, like `monad-testnet` |
   | `name` | What people see, like `Monad Testnet` |
   | `viem` | The network from `viem/chains`, or one made with `defineChain` |
   | `rpcs` | Public RPC addresses, best first |
   | `native` | The coin's symbol and its wrapped ERC-20 version (WETH or similar) |
   | `dex` | The exchange's name, factory and router |
   | `usdFeed` | Optional. A Chainlink feed of the coin's dollar price. Leave it out and prices show in the coin |
   | `contracts` | All four `null` for now |
   | `explorer` | The block explorer's name and address |
   | `blockscout` | Optional. A Blockscout explorer, used for top holders and published code |
   | `faucet` | Optional. Where to get free test coins |

2. **List it.** Add the new settings to `CHAINS` in `src/chains/index.ts`.
3. **Pick it.** Put `NEXT_PUBLIC_CHAIN=monad-testnet` in `.env.local` and run `npm run dev`.
4. **Deploy.** Open `http://localhost:3000/deploy`, connect a wallet with some of the network's coin, and click **Start**. It deploys the locker, then the launcher (with your factory and wrapped coin), then the profiles and drop contracts. You confirm each one in your wallet.
5. **Save the addresses.** Put the four addresses the page shows into `contracts` in your settings file.
6. **Verify the code** on the network's explorer or on Sourcify, so buyers can read it. The constructor arguments are: none for the locker; the factory, wrapped coin and locker for the launcher; the launcher for profiles and for drops.
7. **Deploy the site** with `NEXT_PUBLIC_CHAIN` set to your key, and `NEXT_PUBLIC_SITE_URL` set to its address.

Things to check on the new network:

- **The exchange's fee.** The website's price sums in `src/lib/math.ts` assume Uniswap V2's 0.3% fee. A fork with another fee needs that number changed.
- **The pool's interface.** The launcher fills the pool directly with `transfer` and `mint`, as Uniswap V2 pairs allow. A fork that changed this won't work without changing the launcher.
- **Contract size.** Pictures are stored as contract code, up to 24,000 bytes. Networks with the usual 24,576-byte limit are fine.
- **The token checks** read EVM code, so they work on any EVM network. Top holders and published code need a Blockscout explorer; without one those two checks say "Couldn't check".

## Stellar (Soroban)

Stellar's smart contracts run on Soroban, which uses WebAssembly and Rust instead of the EVM, so the Solidity contracts don't run there. The design moves across as it is:

| Zeura part | On Stellar |
|---|---|
| `ZeuraToken` | A Soroban token that follows Stellar's token standard (SEP-41), with a fixed supply and no admin |
| Uniswap V2 | Soroswap, a Uniswap V2-style exchange on Soroban, with its own factory, router and pair contracts |
| `ZeuraLauncher` | A Rust contract doing the same steps in one call: make the token, fill a Soroswap pair, lock the LP tokens, send the creator's share |
| `LiquidityLocker` | A Rust contract with the same three rules: lock, extend only, withdraw after the date to the owner only |
| `ZeuraDrop` | A Rust contract that checks the creator and sends to a list of addresses |
| `ZeuraProfiles` | Contract storage instead of contract code. Soroban charges rent on storage, so pictures need to stay small or live in a content-addressed store with their hash on the chain |
| Website | The same pages. Reads go through Soroban RPC, and wallets connect through Freighter or Stellar Wallets Kit instead of wagmi |
| Token checks | Rewritten: Soroban tokens have a different shape, so the checks look at a token's admin and its contract's functions instead of EVM code |

The work is mostly the contracts in Rust and their tests, plus a new data layer in `src/components/use-zeura.ts`. The pages, the seal, the share card and the badge stay as they are.

## Why this matters

Networks that are launching often run builder programmes and grants, and new networks attract a wave of new tokens, along with the rug pulls that come with them. A launcher that locks liquidity by design, and a checker that works on any token, gives a new network a safer start. With Zeura, the EVM case is a settings file and an afternoon.
