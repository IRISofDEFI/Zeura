# Zeura contracts

| Contract | Job |
|---|---|
| `ZeuraLauncher` | Launches a token in one transaction: creates it, opens its Uniswap V2 pool, and locks every LP token for the creator |
| `LiquidityLocker` | Holds tokens until a set time. Only the lock's owner can take them, and only after that time |
| `ZeuraToken` | A plain ERC-20 with a fixed supply. No owner, no minting, no fees, no blocklist |
| `ZeuraProfiles` | Each token's picture, description, website and X handle. Only the token's creator can set them |
| `ZeuraDrop` | Sends part of the creator's tokens to many wallets at once, and keeps a public record of it |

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

## Profiles

`ZeuraProfiles` asks the launcher who created a token, and only lets that wallet set its profile.

- **The picture is stored on the chain.** Its bytes become the code of a small new contract, which costs much less than normal storage, and the site reads them back with `extcodecopy`. This is the method known as SSTORE2. Nobody, Zeura included, can take a picture down; the creator can only replace it or remove it from the profile.
- **Size and type.** At most 24,000 bytes, which keeps it under the chain's contract size limit. The first bytes must be those of a PNG, JPEG, GIF or WebP. SVG is refused, since it can carry scripts. The website crops and shrinks pictures to fit before sending them.
- **Text.** A description of up to 280 bytes. A website of up to 100 bytes that starts with `https://`, with no spaces, quotes or angle brackets. An X handle of 1 to 15 letters, numbers or underscores.
- Sending an empty picture keeps the current one. `removeImage` clears it.

## Drops

`ZeuraDrop` lets a token's creator send the same amount to up to 500 wallets in one transaction, after approving it for the total. It records each drop, so the proof page can show how much the creator gave away.

- Only the token's creator can use it, checked with the launcher, so nobody else can make a creator look generous.
- Wallets must be listed from lowest to highest address. That proves there are no repeats without extra storage. The creator's own wallet is refused.
- If any transfer fails, the whole drop is undone.

## The creator's own share

The locker accepts any token, not just LP tokens, so a creator can lock their share in it too, in their own name. The proof page counts only locks owned by the creator, and also shows how much the creator's wallet still holds, since anyone could lock tokens in the creator's name.

## Deployed on Base Sepolia

| Contract | Address | Source code |
|---|---|---|
| ZeuraLauncher | [`0xfdecf9e5f93593abfc0bcb852837bb68be21756b`](https://base-sepolia.blockscout.com/address/0xfdecf9e5f93593abfc0bcb852837bb68be21756b) | [Verified](https://sourcify.dev/server/repo-ui/84532/0xfdecf9e5f93593abfc0bcb852837bb68be21756b) |
| LiquidityLocker | [`0xf072041463b4c0ffcd681f8c3353aa76ecb392fe`](https://base-sepolia.blockscout.com/address/0xf072041463b4c0ffcd681f8c3353aa76ecb392fe) | [Verified](https://sourcify.dev/server/repo-ui/84532/0xf072041463b4c0ffcd681f8c3353aa76ecb392fe) |
| ZeuraProfiles | [`0x2cd037b11ead476d374d60ba80e6855892897f0a`](https://base-sepolia.blockscout.com/address/0x2cd037b11ead476d374d60ba80e6855892897f0a) | [Verified](https://sourcify.dev/server/repo-ui/84532/0x2cd037b11ead476d374d60ba80e6855892897f0a) |
| ZeuraDrop | [`0x0d127aa227f50cc9b88b20235fce220d66cbc7eb`](https://base-sepolia.blockscout.com/address/0x0d127aa227f50cc9b88b20235fce220d66cbc7eb) | [Verified](https://sourcify.dev/server/repo-ui/84532/0x0d127aa227f50cc9b88b20235fce220d66cbc7eb) |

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

- **6 drop tests** cover sending and recording, the event, creator-only access, repeats and unsorted lists, empty and oversized drops, and a drop that fails as a whole.
- **7 profile tests** cover a stored picture in each format, the size limit, refused SVG, keeping and removing a picture, creator-only access, bad links and the event.
- **12 tests** run on a real Uniswap V2, built from Uniswap's published packages: launching, record keeping, every rejected setting, an early-created pool, buying and selling, and every locker rule.
- **2 fuzz tests** try 500 random amounts, lock lengths, wait times and callers each, and check that nothing ever comes out early or to the wrong wallet.
- Each important rule was broken on purpose to confirm a test fails when it should.

These contracts are tested but not audited, and are meant for test networks.
