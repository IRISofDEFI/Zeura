import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { walletList } from "../src/lib/wallets.ts";

const me = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const a = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const b = "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65";

describe("walletList", () => {
  it("reads addresses split by lines, commas or spaces, sorted from lowest", () => {
    const r = walletList(`${a}\n${b}, ${a.toLowerCase()}`, me);
    assert.deepEqual(r.wallets, [b, a]);
    assert.equal(r.repeats, 1);
    assert.deepEqual(r.bad, []);
  });

  it("skips things that aren't addresses, and the creator's own wallet", () => {
    const r = walletList(`hello ${me} 0x123 ${a}`, me);
    assert.deepEqual(r.wallets, [a]);
    assert.deepEqual(r.bad, ["hello", "0x123"]);
    assert.equal(r.self, true);
    assert.equal(r.repeats, 0);
  });

  it("is empty for empty text", () => {
    assert.deepEqual(walletList("  \n ", me), { wallets: [], bad: [], repeats: 0, self: false });
  });
});
