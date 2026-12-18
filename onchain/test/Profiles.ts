import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { createRequire } from "node:module";
import { network } from "hardhat";
import { bytesToHex, concatHex, parseEther, toHex, zeroAddress, type Abi, type Address, type Hex } from "viem";

const require = createRequire(import.meta.url);
type Build = { abi: Abi; bytecode: string };
const build = (path: string): Build => require(path);
const UniFactory = build("@uniswap/v2-core/build/UniswapV2Factory.json");
const WETH9 = build("@uniswap/v2-periphery/build/WETH9.json");

const { viem } = await network.create();
const pc = await viem.getPublicClient();
const [deployer, ann, ben] = await viem.getWalletClients();

async function deployRaw(b: Build, args: unknown[] = []): Promise<Address> {
  const bytecode = (b.bytecode.startsWith("0x") ? b.bytecode : `0x${b.bytecode}`) as Hex;
  const hash = await deployer.deployContract({ abi: b.abi, bytecode, args });
  return (await pc.waitForTransactionReceipt({ hash })).contractAddress!;
}

/** A picture of `size` bytes that starts like a real one of `kind`. */
function picture(kind: "png" | "jpeg" | "gif" | "webp" | "svg", size = 2_000): Hex {
  const head: Record<string, Hex> = {
    png: "0x89504e470d0a1a0a",
    jpeg: "0xffd8ffe0",
    gif: "0x474946383961",
    webp: concatHex([toHex("RIFF"), "0x00000000", toHex("WEBP")]),
    svg: toHex("<svg xmlns="),
  };
  const body = new Uint8Array(size).map((_, i) => (i * 7) % 251);
  const out = new Uint8Array(size);
  out.set(body);
  const h = Buffer.from(head[kind]!.slice(2), "hex");
  out.set(h, 0);
  return bytesToHex(out);
}

describe("ZeuraProfiles", () => {
  let launcher: Awaited<ReturnType<typeof viem.deployContract<"ZeuraLauncher">>>;
  let profiles: Awaited<ReturnType<typeof viem.deployContract<"ZeuraProfiles">>>;
  let token: Address;
  const fails = (call: Promise<unknown>, error: string) =>
    viem.assertions.revertWithCustomError(call as never, profiles as never, error as never);
  const set = (o: { who?: typeof ann; image?: Hex; description?: string; website?: string; x?: string; on?: Address } = {}) =>
    profiles.write.setProfile(
      [o.on ?? token, o.image ?? "0x", o.description ?? "The cat that orbits", o.website ?? "https://orbit.cat", o.x ?? "orbitcat"],
      { account: (o.who ?? ann).account },
    );

  beforeEach(async () => {
    const factory = await deployRaw(UniFactory, [deployer.account.address]);
    const weth = await deployRaw(WETH9);
    const locker = await viem.deployContract("LiquidityLocker");
    launcher = await viem.deployContract("ZeuraLauncher", [factory, weth, locker.address]);
    profiles = await viem.deployContract("ZeuraProfiles", [launcher.address]);
    await launcher.write.launch(["Orbit Cat", "OCAT", parseEther("1000000000"), 5, 180n * 86_400n], { account: ann.account, value: parseEther("0.01") });
    token = (await launcher.read.getLaunch([0n])).token;
  });

  it("stores the picture and text, and gives back exactly the same bytes", async () => {
    for (const kind of ["png", "jpeg", "gif", "webp"] as const) {
      const img = picture(kind, 20_000);
      await set({ image: img });
      assert.equal(await profiles.read.imageOf([token]), img, kind);
    }
    const p = await profiles.read.getProfile([token]);
    assert.notEqual(p.image, zeroAddress);
    assert.equal(p.description, "The cat that orbits");
    assert.equal(p.website, "https://orbit.cat");
    assert.equal(p.x, "orbitcat");
    // The stored picture can't be run as code: it starts with a stop byte.
    assert.equal((await pc.getCode({ address: p.image }))!.slice(0, 4), "0x00");
  });

  it("takes the biggest allowed picture and refuses one byte more", async () => {
    await set({ image: picture("webp", 24_000) });
    await fails(set({ image: picture("webp", 24_001) }), "ImageTooBig");
  });

  it("refuses anything that isn't a picture, such as SVG, which can carry scripts", async () => {
    await fails(set({ image: picture("svg") }), "NotAnImage");
    await fails(set({ image: "0x89504e47" }), "NotAnImage"); // too short to be real
  });

  it("keeps the picture when the new profile leaves it out, and can remove it", async () => {
    const img = picture("png");
    await set({ image: img });
    await set({ description: "New words" });
    assert.equal(await profiles.read.imageOf([token]), img);
    assert.equal((await profiles.read.getProfile([token])).description, "New words");
    await profiles.write.removeImage([token], { account: ann.account });
    assert.equal(await profiles.read.imageOf([token]), "0x");
  });

  it("lets only the wallet that launched the token change it", async () => {
    await fails(set({ who: ben }), "NotTheCreator");
    await fails(profiles.write.removeImage([token], { account: ben.account }), "NotTheCreator");
    await viem.assertions.revertWithCustomError(set({ on: ben.account.address }), launcher, "NotAZeuraToken");
  });

  it("refuses links that could trick a website", async () => {
    for (const website of ["http://orbit.cat", "javascript:alert(1)", "https://a b.com", 'https://x.com/"onmouseover', "https://" + "a".repeat(93)])
      await fails(set({ website }), "BadWebsite");
    for (const x of ["@orbitcat", "orbit cat", "a".repeat(16), "<b>"]) await fails(set({ x }), "BadXHandle");
    await fails(set({ description: "a".repeat(281) }), "DescriptionTooLong");
    await set({ website: "", x: "", description: "" }); // all optional
  });

  it("tells websites when a profile changes", async () => {
    await set({ image: picture("gif") });
    const [log] = await profiles.getEvents.ProfileSet();
    assert.equal(log!.args.token, token);
    assert.equal(log!.args.creator!.toLowerCase(), ann.account.address.toLowerCase());
  });
});
