import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { createRequire } from "node:module";
import { network } from "hardhat";
import { getAddress, getContractAddress, parseEther, zeroAddress, type Abi, type Address, type Hex } from "viem";

const require = createRequire(import.meta.url);
type Build = { abi: Abi; bytecode: string };
const build = (path: string): Build => require(path);
const UniFactory = build("@uniswap/v2-core/build/UniswapV2Factory.json");
const UniPair = build("@uniswap/v2-core/build/UniswapV2Pair.json");
const Router = build("@uniswap/v2-periphery/build/UniswapV2Router02.json");
const WETH9 = build("@uniswap/v2-periphery/build/WETH9.json");

const DAY = 86_400n;
const MONTH = 30n * DAY;
const MIN_LIQUIDITY = 1000n;
const SUPPLY = parseEther("1000000000");

const { viem, networkHelpers } = await network.create();
const { time } = networkHelpers;
const pc = await viem.getPublicClient();
const [deployer, ann, ben, eve] = await viem.getWalletClients();

async function deployRaw(b: Build, args: unknown[] = []): Promise<Address> {
  const bytecode = (b.bytecode.startsWith("0x") ? b.bytecode : `0x${b.bytecode}`) as Hex;
  const hash = await deployer.deployContract({ abi: b.abi, bytecode, args });
  const { contractAddress } = await pc.waitForTransactionReceipt({ hash });
  return contractAddress!;
}

describe("Zeura", () => {
  let factory: Address;
  let weth: Address;
  let router: Address;
  let locker: Awaited<ReturnType<typeof deployLocker>>;
  let launcher: Awaited<ReturnType<typeof deployLauncher>>;

  const deployLocker = () => viem.deployContract("LiquidityLocker");
  const deployLauncher = () => viem.deployContract("ZeuraLauncher", [factory, weth, locker.address]);
  const read = <T>(address: Address, abi: Abi, functionName: string, args: unknown[] = []) =>
    pc.readContract({ address, abi, functionName, args }) as Promise<T>;
  const balanceOf = (token: Address, who: Address) => read<bigint>(token, UniPair.abi, "balanceOf", [who]);
  const fails = (call: Promise<unknown>, contract: unknown, error: string) =>
    viem.assertions.revertWithCustomError(call as never, contract as never, error as never);

  /** Launches with sensible defaults; pass overrides for the case under test. */
  const launch = (o: { who?: typeof ann; name?: string; symbol?: string; supply?: bigint; share?: number; lockFor?: bigint; eth?: string } = {}) =>
    launcher.write.launch(
      [o.name ?? "Moon Cat", o.symbol ?? "MCAT", o.supply ?? SUPPLY, o.share ?? 10, o.lockFor ?? 6n * MONTH],
      { account: (o.who ?? ann).account, value: parseEther(o.eth ?? "1") },
    );

  beforeEach(async () => {
    factory = await deployRaw(UniFactory, [deployer.account.address]);
    weth = await deployRaw(WETH9);
    router = await deployRaw(Router, [factory, weth]);
    locker = await deployLocker();
    launcher = await deployLauncher();
  });

  describe("launch", () => {
    it("creates the token, fills the pool and locks every LP token", async () => {
      await launch();
      const l = await launcher.read.getLaunch([0n]);
      const now = BigInt(await time.latest());

      // The token: full supply, split 10% creator, 90% pool.
      assert.equal(await read(l.token, UniPair.abi, "totalSupply"), SUPPLY);
      assert.equal(await balanceOf(l.token, ann.account.address), SUPPLY / 10n);
      assert.equal(await balanceOf(l.token, l.pair), (SUPPLY * 9n) / 10n);
      assert.equal(getAddress(l.creator), getAddress(ann.account.address));
      assert.equal(l.creatorShare, 10);
      assert.equal(l.ethToPool, parseEther("1"));

      // The pool is the real Uniswap pair for this token, holding the creator's ETH as WETH.
      assert.equal(getAddress(await read<Address>(factory, UniFactory.abi, "getPair", [l.token, weth])), getAddress(l.pair));
      assert.equal(await balanceOf(weth, l.pair), parseEther("1"));

      // Every LP token is locked for the creator; Uniswap burns the first 1,000 forever.
      const lp = await read<bigint>(l.pair, UniPair.abi, "totalSupply");
      assert.equal(await locker.read.totalLocked([l.pair]), lp - MIN_LIQUIDITY);
      assert.equal(await balanceOf(l.pair, zeroAddress), MIN_LIQUIDITY);
      const lock = await locker.read.getLock([l.lockId]);
      assert.equal(getAddress(lock.owner), getAddress(ann.account.address));
      assert.equal(BigInt(lock.unlockAt), now + 6n * MONTH);
      assert.equal(lock.amount, lp - MIN_LIQUIDITY);

      // Nothing is left behind in the launcher.
      assert.equal(await balanceOf(l.token, launcher.address), 0n);
      assert.equal(await balanceOf(l.pair, launcher.address), 0n);
      assert.equal(await pc.getBalance({ address: launcher.address }), 0n);
    });

    it("keeps a record that anyone can look up", async () => {
      await launch();
      await launch({ who: ben, name: "Dog Coin", symbol: "DOG", share: 0 });
      assert.equal(await launcher.read.launchCount(), 2n);
      const dog = await launcher.read.getLaunch([1n]);
      const [id, found] = await launcher.read.launchOf([dog.token]);
      assert.equal(id, 1n);
      assert.equal(getAddress(found.creator), getAddress(ben.account.address));
      assert.equal(await launcher.read.isZeuraToken([dog.token]), true);
      assert.equal(await launcher.read.isZeuraToken([weth]), false);
      await fails(launcher.read.launchOf([weth]), launcher, "NotAZeuraToken");
      assert.deepEqual(await launcher.read.launchesOf([ben.account.address]), [1n]);
      // With no creator share, the whole supply goes into the pool.
      assert.equal(await balanceOf(dog.token, ben.account.address), 0n);
      assert.equal(await balanceOf(dog.token, dog.pair), SUPPLY);
    });

    it("emits the launch details", async () => {
      const hash = await launch();
      const events = await launcher.getEvents.Launched({}, { blockHash: (await pc.waitForTransactionReceipt({ hash })).blockHash });
      assert.equal(events.length, 1);
      const e = events[0]!.args;
      assert.equal(e.supply, SUPPLY);
      assert.equal(e.tokensToPool, (SUPPLY * 9n) / 10n);
      assert.equal(e.ethToPool, parseEther("1"));
    });

    it("refuses bad settings", async () => {
      await fails(launch({ name: "" }), launcher, "BadName");
      await fails(launch({ name: "x".repeat(33) }), launcher, "BadName");
      await fails(launch({ symbol: "" }), launcher, "BadSymbol");
      await fails(launch({ symbol: "TOOLONGSYMBL" }), launcher, "BadSymbol");
      await fails(launch({ supply: parseEther("999") }), launcher, "BadSupply");
      await fails(launch({ supply: parseEther("1000000000001") }), launcher, "BadSupply");
      await fails(launch({ share: 21 }), launcher, "ShareTooHigh");
      await fails(launch({ lockFor: 30n * DAY - 1n }), launcher, "BadLockTime");
      await fails(launch({ lockFor: 5n * 365n * DAY + 1n }), launcher, "BadLockTime");
      await fails(launch({ eth: "0.00009" }), launcher, "NotEnoughEth");
      // The limits themselves are allowed.
      await launch({ share: 20, lockFor: 30n * DAY, eth: "0.0001", supply: parseEther("1000"), name: "x".repeat(32), symbol: "ELEVENCHARS" });
    });

    it("still works if someone creates the pool early and sends WETH to it", async () => {
      // The next token's address is predictable from the launcher's nonce.
      const nonce = await pc.getTransactionCount({ address: launcher.address });
      const next = getContractAddress({ from: launcher.address, nonce: BigInt(nonce) });
      await eve.writeContract({ address: factory, abi: UniFactory.abi, functionName: "createPair", args: [next, weth] });
      const pair = await read<Address>(factory, UniFactory.abi, "getPair", [next, weth]);
      await eve.writeContract({ address: weth, abi: WETH9.abi, functionName: "deposit", value: parseEther("0.5") });
      await eve.writeContract({ address: weth, abi: WETH9.abi, functionName: "transfer", args: [pair, parseEther("0.5")] });

      await launch();
      const l = await launcher.read.getLaunch([0n]);
      assert.equal(getAddress(l.token), getAddress(next));
      // Eve's WETH just joined the pool, and every LP token is still locked.
      assert.equal(await balanceOf(weth, l.pair), parseEther("1.5"));
      const lp = await read<bigint>(l.pair, UniPair.abi, "totalSupply");
      assert.equal(await locker.read.totalLocked([l.pair]), lp - MIN_LIQUIDITY);
    });
  });

  describe("trading", () => {
    it("can be bought and sold on Uniswap right after launch", async () => {
      await launch();
      const l = await launcher.read.getLaunch([0n]);
      const deadline = BigInt(await time.latest()) + 600n;
      await ben.writeContract({
        address: router, abi: Router.abi, functionName: "swapExactETHForTokens",
        args: [0n, [weth, l.token], ben.account.address, deadline], value: parseEther("0.1"),
      });
      const got = await balanceOf(l.token, ben.account.address);
      assert.ok(got > 0n);

      await ben.writeContract({ address: l.token, abi: UniPair.abi, functionName: "approve", args: [router, got] });
      const before = await pc.getBalance({ address: ben.account.address });
      await ben.writeContract({
        address: router, abi: Router.abi, functionName: "swapExactTokensForETH",
        args: [got, 0n, [l.token, weth], ben.account.address, deadline + 600n],
      });
      assert.ok((await pc.getBalance({ address: ben.account.address })) > before - parseEther("0.01"));
      assert.equal(await balanceOf(l.token, ben.account.address), 0n);
    });
  });

  describe("locker", () => {
    let lockId: bigint;
    let pair: Address;
    beforeEach(async () => {
      await launch();
      const l = await launcher.read.getLaunch([0n]);
      lockId = l.lockId;
      pair = l.pair;
    });

    it("won't release the liquidity early, even to the creator", async () => {
      await fails(locker.write.withdraw([lockId], { account: ann.account }), locker, "StillLocked");
      await time.increase(6n * MONTH - 10n);
      await fails(locker.write.withdraw([lockId], { account: ann.account }), locker, "StillLocked");
    });

    it("releases it to the creator only, once the time is up", async () => {
      await time.increase(6n * MONTH);
      await fails(locker.write.withdraw([lockId], { account: eve.account }), locker, "NotOwner");
      const amount = (await locker.read.getLock([lockId])).amount;
      await locker.write.withdraw([lockId], { account: ann.account });
      assert.equal(await balanceOf(pair, ann.account.address), amount);
      assert.equal(await locker.read.totalLocked([pair]), 0n);
      assert.equal((await locker.read.getLock([lockId])).withdrawn, true);
      await fails(locker.write.withdraw([lockId], { account: ann.account }), locker, "AlreadyWithdrawn");
    });

    it("can be made longer but never shorter", async () => {
      const { unlockAt } = await locker.read.getLock([lockId]);
      await fails(locker.write.extend([lockId, unlockAt - 1n], { account: ann.account }), locker, "BadUnlockTime");
      await fails(locker.write.extend([lockId, unlockAt + DAY], { account: eve.account }), locker, "NotOwner");
      await locker.write.extend([lockId, unlockAt + MONTH], { account: ann.account });
      await time.increase(6n * MONTH + DAY);
      await fails(locker.write.withdraw([lockId], { account: ann.account }), locker, "StillLocked");
      await time.increase(MONTH);
      await locker.write.withdraw([lockId], { account: ann.account });
    });

    it("lists locks by token and owner, and rejects unknown ids", async () => {
      assert.deepEqual(await locker.read.locksOfToken([pair]), [lockId]);
      assert.deepEqual(await locker.read.locksOfOwner([ann.account.address]), [lockId]);
      assert.equal(await locker.read.lockCount(), 1n);
      await fails(locker.read.getLock([5n]), locker, "NoSuchLock");
    });

    it("refuses empty or badly timed locks", async () => {
      const token = await viem.deployContract("ZeuraToken", ["T", "T", parseEther("10"), ann.account.address]);
      await token.write.approve([locker.address, parseEther("10")], { account: ann.account });
      const now = BigInt(await time.latest());
      await fails(locker.write.lock([token.address, 0n, now + DAY, ann.account.address], { account: ann.account }), locker, "ZeroAmount");
      await fails(locker.write.lock([token.address, 1n, now + DAY, zeroAddress], { account: ann.account }), locker, "ZeroOwner");
      await fails(locker.write.lock([token.address, 1n, now, ann.account.address], { account: ann.account }), locker, "BadUnlockTime");
      await fails(locker.write.lock([token.address, 1n, now + 3651n * DAY, ann.account.address], { account: ann.account }), locker, "BadUnlockTime");
    });
  });

  describe("token", () => {
    it("has a fixed supply and no owner powers", async () => {
      await launch();
      const l = await launcher.read.getLaunch([0n]);
      const t = await viem.getContractAt("ZeuraToken", l.token);
      assert.equal(await t.read.decimals(), 18);
      assert.equal(await t.read.name(), "Moon Cat");
      assert.equal(await t.read.symbol(), "MCAT");
      // The contract has no function that could create tokens, take fees, pause or block wallets.
      const names = t.abi.filter((x) => x.type === "function").map((x) => x.name).sort();
      assert.deepEqual(names, ["allowance", "approve", "balanceOf", "decimals", "name", "symbol", "totalSupply", "transfer", "transferFrom"]);
    });
  });
});
