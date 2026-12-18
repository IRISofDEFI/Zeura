# Zeura contracts

| Contract | Job |
|---|---|
| `ZeuraLauncher` | Launches a token in one transaction: creates it, opens its Uniswap V2 pool, and locks every LP token for the creator |
| `LiquidityLocker` | Holds tokens until a set time. Only the lock's owner can take them, and only after that time |
| `ZeuraToken` | A plain ERC-20 with a fixed supply. No owner, no minting, no fees, no blocklist |

None of them has an owner or an admin. Once deployed, nobody can change the rules, Zeura included.

## What happens in a launch

1. The launcher checks the settings: name, symbol, supply between 1,000 and 1 trillion, creator share up to 20%, lock between 30 days and 5 years, at least 0.0001 ETH.
2. It creates the token with the whole supply.
3. It creates the token's Uniswap V2 pool with WETH, sends the pool its tokens and the creator's ETH, and mints the LP tokens.
4. It locks all of the LP tokens in the locker, owned by the creator, until the chosen date.
5. It sends the creator their share and records the launch so anyone can look it up.

Uniswap burns the first 1,000 LP tokens of every pool forever, so with this lock, all of the pool's liquidity is locked or burned.

### One detail

The new token's address can be predicted before the launch, so someone could create its pool early and send WETH to it. The launcher fills the pool directly instead of going through the router, so this can't block a launch: anything sent early just joins the pool, and its share of LP tokens is locked with the rest. There's a test for it.

## The locker's rules

- `lock` takes the tokens and records the owner and unlock time. It counts what actually arrived, in case a token charges a fee on transfers.
- `extend` makes a lock longer. Never shorter.
- `withdraw` returns the tokens to the owner once the unlock time has passed. Anyone else, or any earlier attempt, is refused.
- Locks can last at most 10 years, so a typing mistake can't lock tokens forever.

## Deployed on Base Sepolia

| Contract | Address | Source code |
|---|---|---|
| ZeuraLauncher | [`0xfdecf9e5f93593abfc0bcb852837bb68be21756b`](https://base-sepolia.blockscout.com/address/0xfdecf9e5f93593abfc0bcb852837bb68be21756b) | [Verified](https://sourcify.dev/server/repo-ui/84532/0xfdecf9e5f93593abfc0bcb852837bb68be21756b) |
| LiquidityLocker | [`0xf072041463b4c0ffcd681f8c3353aa76ecb392fe`](https://base-sepolia.blockscout.com/address/0xf072041463b4c0ffcd681f8c3353aa76ecb392fe) | [Verified](https://sourcify.dev/server/repo-ui/84532/0xf072041463b4c0ffcd681f8c3353aa76ecb392fe) |

## Uniswap V2 on Base Sepolia

| Contract | Address |
|---|---|
| Factory | `0x7Ae58f10f7849cA6F5fB71b7f45CB416c9204b1e` |
| Router | `0x1689E7B1F10000AE47eBfE339a4f69dECd19F602` |
| WETH | `0x4200000000000000000000000000000000000006` |

## Tests

```bash
npm install
npm test
```

- **12 tests** run on a real Uniswap V2, built from Uniswap's published packages: launching, record keeping, every rejected setting, an early-created pool, buying and selling, and every locker rule.
- **2 fuzz tests** try 500 random amounts, lock lengths, wait times and callers each, and check that nothing ever comes out early or to the wrong wallet.
- Each important rule was broken on purpose to confirm a test fails when it should.

These contracts are tested but not audited, and are meant for test networks.
