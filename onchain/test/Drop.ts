import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { createRequire } from "node:module";
import { network } from "hardhat";
import { getAddress, parseEther, type Abi, type Address, type Hex } from "viem";

const require = createRequire(import.meta.url);
type Build = { abi: Abi; bytecode: string };
const build = (path: string): Build => require(path);
const UniFactory = build("@uniswap/v2-core/build/UniswapV2Factory.json");
const WETH9 = build("@uniswap/v2-periphery/build/WETH9.json");

const { viem } = await network.create();
const pc = await viem.getPublicClient();
const [deployer, ann, ben, cat, dan] = await viem.getWalletClients();

async function deployRaw(b: Build, args: unknown[] = []): Promise<Address> {
  const bytecode = (b.bytecode.startsWith("0x") ? b.bytecode : `0x${b.bytecode}`) as Hex;
  const hash = await deployer.deployContract({ abi: b.abi, bytecode, args });
  return (await pc.waitForTransactionReceipt({ hash })).contractAddress!;
}

const sorted = (...a: Address[]) => a.map((x) => getAddress(x)).sort((x, y) => (BigInt(x) < BigInt(y) ? -1 : 1));

describe("ZeuraDrop", () => {
  let launcher: Awaited<ReturnType<typeof viem.deployContract<"ZeuraLauncher">>>;
  let drops: Awaited<ReturnType<typeof viem.deployContract<"ZeuraDrop">>>;
  let token: Awaited<ReturnType<typeof viem.getContractAt<"ZeuraToken">>>;
  const fails = (call: Promise<unknown>, error: string) => viem.assertions.revertWithCustomError(call as never, drops as never, error as never);
  const each = parseEther("1000");

  beforeEach(async () => {
    const factory = await deployRaw(UniFactory, [deployer.account.address]);
    const weth = await deployRaw(WETH9);
    const locker = await viem.deployContract("LiquidityLocker");
    launcher = await viem.deployContract("ZeuraLauncher", [factory, weth, locker.address]);
    drops = await viem.deployContract("ZeuraDrop", [launcher.address]);
    await launcher.write.launch(["Orbit Cat", "OCAT", parseEther("1000000000"), 5, 180n * 86_400n], { account: ann.account, value: parseEther("0.01") });
    token = await viem.getContractAt("ZeuraToken", (await launcher.read.getLaunch([0n])).token);
    await token.write.approve([drops.address, parseEther("1000000")], { account: ann.account });
  });

  it("sends the same amount to every wallet and records it", async () => {
    const to = sorted(ben.account.address, cat.account.address, dan.account.address);
    await drops.write.drop([token.address, to, each], { account: ann.account });
    for (const w of to) assert.equal(await token.read.balanceOf([w]), each);
    assert.equal(await drops.read.totalDropped([token.address]), each * 3n);
    const list = await drops.read.dropsOf([token.address]);
    assert.equal(list.length, 1);
    assert.equal(list[0]!.wallets, 3);
    assert.equal(list[0]!.each, each);
    assert.equal(getAddress(list[0]!.creator), getAddress(ann.account.address));
  });

  it("emits Dropped", async () => {
    const to = sorted(ben.account.address);
    await viem.assertions.emitWithArgs(drops.write.drop([token.address, to, each], { account: ann.account }), drops, "Dropped", [
      0n, getAddress(token.address), getAddress(ann.account.address), 1n, each,
    ]);
  });

  it("only lets the creator drop, and only Zeura tokens", async () => {
    await token.write.transfer([ben.account.address, each * 10n], { account: ann.account });
    await token.write.approve([drops.address, each * 10n], { account: ben.account });
    await fails(drops.write.drop([token.address, sorted(cat.account.address), each], { account: ben.account }), "NotTheCreator");
    await viem.assertions.revertWithCustomError(
      drops.write.drop([drops.address, sorted(cat.account.address), each], { account: ann.account }),
      launcher,
      "NotAZeuraToken",
    );
  });

  it("refuses repeats, unsorted lists and the creator's own wallet", async () => {
    const [a, b] = sorted(ben.account.address, cat.account.address);
    await fails(drops.write.drop([token.address, [a!, a!], each], { account: ann.account }), "BadWalletList");
    await fails(drops.write.drop([token.address, [b!, a!], each], { account: ann.account }), "BadWalletList");
    await fails(drops.write.drop([token.address, sorted(ann.account.address, ben.account.address), each], { account: ann.account }), "BadWalletList");
  });

  it("refuses empty, zero and oversized drops", async () => {
    await fails(drops.write.drop([token.address, [], each], { account: ann.account }), "NoWallets");
    await fails(drops.write.drop([token.address, sorted(ben.account.address), 0n], { account: ann.account }), "ZeroAmount");
    const many = Array.from({ length: 501 }, (_, i) => getAddress(`0x${(i + 1).toString(16).padStart(40, "0")}`));
    await fails(drops.write.drop([token.address, many, 1n], { account: ann.account }), "TooManyWallets");
  });

  it("fails as a whole if the creator hasn't approved enough", async () => {
    await token.write.approve([drops.address, each], { account: ann.account });
    const to = sorted(ben.account.address, cat.account.address);
    await assert.rejects(drops.write.drop([token.address, to, each], { account: ann.account }));
    assert.equal(await token.read.balanceOf([to[0]!]), 0n);
    assert.equal(await drops.read.dropCount(), 0n);
  });
});
