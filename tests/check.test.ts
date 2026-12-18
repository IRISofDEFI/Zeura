import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { toFunctionSelector, type Hex } from "viem";
import { checks, powersIn, selectors, tally, type Facts } from "../src/lib/check.ts";

const sel = (sig: string) => toFunctionSelector(`function ${sig}`).slice(2);
const artifact = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

describe("reading a contract's code", () => {
  it("finds selectors pushed with PUSH4, and skips bytes that are data of other pushes", () => {
    // PUSH4 mint, then PUSH32 whose data happens to contain pause()'s selector after a 0x63 byte.
    const code = `0x63${sel("mint(address,uint256)")}7f63${sel("pause()")}${"00".repeat(27)}00` as Hex;
    const s = selectors(code);
    assert.ok(s.has(`0x${sel("mint(address,uint256)")}`));
    assert.ok(!s.has(`0x${sel("pause()")}`));
    assert.deepEqual([...powersIn(code)], ["mint"]);
  });

  it("finds no harmful powers in Zeura's own token", () => {
    const zeura = artifact("../onchain/artifacts/contracts/ZeuraToken.sol/ZeuraToken.json");
    assert.equal(powersIn(zeura.deployedBytecode).size, 0);
    assert.ok(selectors(zeura.deployedBytecode).has(`0x${sel("transfer(address,uint256)")}`)); // the walk does see real functions
  });

  it("spots each kind of power", () => {
    const code = `0x${["setBlacklist(address,bool)", "setSellFee(uint256)", "setMaxWallet(uint256)", "mint(uint256)"].map((s) => `63${sel(s)}`).join("")}` as Hex;
    assert.deepEqual([...powersIn(code)].sort(), ["fees", "limits", "mint", "stop"]);
  });
});

const base: Facts = {
  zeura: null, lockedPct: 100, burnedPct: 100, powers: new Set(), owner: null, upgradeable: false,
  published: true, top10: 12, dex: "Uniswap V2", coin: "ETH",
};
const find = (f: Facts, key: string, now = 1_000) => checks(f, now).find((c) => c.key === key)!;

describe("the checks buyers read", () => {
  it("passes a clean token with burned liquidity", () => {
    const list = checks(base, 1_000);
    assert.ok(list.every((c) => c.tone === "good"), JSON.stringify(list.filter((c) => c.tone !== "good")));
    assert.equal(tally(list).bad, false);
  });

  it("flags unlocked liquidity, and says how much", () => {
    const c = find({ ...base, lockedPct: 30, burnedPct: 30 }, "locked");
    assert.equal(c.tone, "bad");
    assert.equal(c.answer, "30%");
    assert.match(c.why, /70%/);
  });

  it("treats powers as harmless-ish once the owner is given up, but never as proven safe", () => {
    const f = { ...base, powers: new Set(["mint"] as const) };
    assert.equal(find({ ...f, owner: "0x1111111111111111111111111111111111111111" }, "mint").tone, "bad");
    assert.equal(find({ ...f, owner: "none" }, "mint").tone, "warn");
  });

  it("flags upgradeable code and hidden source", () => {
    assert.equal(find({ ...base, upgradeable: true }, "upgrade").tone, "bad");
    assert.equal(find({ ...base, published: false }, "published").tone, "warn");
    assert.equal(find({ ...base, published: null }, "published").tone, "unknown");
  });

  it("follows a Zeura token's lock through its life", () => {
    const z = { unlockAt: 2_000, withdrawn: false, creatorShare: 5, supply: "1B", shareLocked: 0, shareUntil: null, creatorHolds: 5, history: { others: 0, pulled: 0 }, dropped: null };
    const f = { ...base, zeura: z, burnedPct: 0 };
    assert.equal(find(f, "locked", 1_000).tone, "good");
    assert.equal(find(f, "locked", 2_000).answer, "Lock ended");
    assert.equal(find({ ...f, zeura: { ...z, withdrawn: true } }, "locked", 3_000).answer, "Taken out");
    assert.equal(find(f, "kept").answer, "5%");
    assert.equal(checks(f, 1_000).find((c) => c.key === "upgrade"), undefined); // known code, nothing to check
  });

  it("shows the creator's share, past launches and airdrops", () => {
    const z = { unlockAt: 2_000, withdrawn: false, creatorShare: 10, supply: "1B", shareLocked: 0, shareUntil: null, creatorHolds: 10, history: { others: 0, pulled: 0 }, dropped: null };
    const f = { ...base, zeura: z, burnedPct: 0 };
    assert.equal(find(f, "share").answer, "No");
    assert.match(find(f, "share").why, /holds 10% of the supply now/);
    assert.equal(find({ ...f, zeura: { ...z, shareLocked: 100, shareUntil: 5_000 } }, "share").tone, "good");
    assert.equal(find({ ...f, zeura: { ...z, shareLocked: 40, shareUntil: 5_000 } }, "share").tone, "warn");
    assert.equal(find({ ...f, zeura: { ...z, creatorShare: 0 } }, "share").answer, "Kept none");
    assert.equal(find(f, "history").answer, "None");
    assert.equal(find({ ...f, zeura: { ...z, history: { others: 3, pulled: 1 } } }, "history").tone, "warn");
    assert.equal(find({ ...f, zeura: { ...z, history: null } }, "history").tone, "unknown");
    assert.equal(checks(f, 1_000).find((c) => c.key === "dropped"), undefined);
    assert.equal(find({ ...f, zeura: { ...z, dropped: { wallets: 40, pct: 2 } } }, "dropped").answer, "2.0%");
  });

  it("doesn't count checks it couldn't run", () => {
    const list = checks({ ...base, published: null, top10: null }, 1_000);
    const t = tally(list);
    assert.equal(t.of, list.length - 2);
    assert.equal(t.passed, t.of);
  });
});
