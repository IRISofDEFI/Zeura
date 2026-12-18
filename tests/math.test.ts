import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { amountOut, lockProgress, lockedPercent, parseAmount, priceImpact, priceInEth, withSlippage } from "../src/lib/math.ts";
import { left, small } from "../src/lib/format.ts";

const E = 10n ** 18n;

describe("Uniswap sums", () => {
  it("pays out what a V2 pool would, after the 0.3% fee", () => {
    // 1 ETH into a pool of 10 ETH and 1,000 tokens: 1000 * 0.997 / (10 + 0.997)
    const out = amountOut(1n * E, 10n * E, 1000n * E);
    assert.equal(out, (997n * E * 1000n * E) / (10n * E * 1000n + 997n * E));
    assert.ok(Number(out) / 1e18 > 90.6 && Number(out) / 1e18 < 90.7);
  });
  it("pays nothing for nothing, or from an empty pool", () => {
    assert.equal(amountOut(0n, 10n, 10n), 0n);
    assert.equal(amountOut(5n, 0n, 10n), 0n);
  });
  it("never pays out the whole pool", () => {
    assert.ok(amountOut(10n ** 30n, 10n * E, 1000n * E) < 1000n * E);
  });
  it("allows the price to move only by the slippage given", () => {
    assert.equal(withSlippage(10_000n, 200n), 9_800n);
  });
  it("prices a token in ETH", () => {
    assert.equal(priceInEth(1_000_000n * E, 1n * E), 0.000001);
    assert.equal(priceInEth(0n, 1n), 0);
  });
  it("measures price impact", () => {
    assert.equal(priceImpact(0n, 10n), 0);
    assert.ok(Math.abs(priceImpact(10n * E, 10n * E) - 75) < 1e-9); // doubling the input side quarters the price
  });
});

describe("locks", () => {
  it("counts locked and burned LP tokens as safe", () => {
    assert.equal(lockedPercent(999_000n, 1_000n, 1_000_000n), 100);
    assert.equal(lockedPercent(499_000n, 1_000n, 1_000_000n), 50);
    assert.equal(lockedPercent(1n, 0n, 0n), 0);
  });
  it("tracks how far through a lock we are", () => {
    assert.equal(lockProgress(100, 200, 150), 0.5);
    assert.equal(lockProgress(100, 200, 50), 0);
    assert.equal(lockProgress(100, 200, 900), 1);
  });
  it("says how long is left", () => {
    assert.equal(left(1000, 2000), "Unlocked");
    assert.equal(left(180 * 86400, 0), "6 months");
    assert.equal(left(86400 + 5, 0), "1 day");
    assert.equal(left(180 * 86400 - 60, 0), "6 months"); // just after a 6-month lock starts
  });
});

describe("typed amounts", () => {
  it("reads numbers with commas and decimals", () => {
    assert.equal(parseAmount("1,000"), 1000n * E);
    assert.equal(parseAmount("0.5"), E / 2n);
    assert.equal(parseAmount(".25"), E / 4n);
    assert.equal(parseAmount("0.000000000000000001"), 1n);
  });
  it("refuses things that aren't amounts", () => {
    for (const bad of ["", ".", "abc", "1.2.3", "-1", "1e5", "0.0000000000000000001"]) assert.equal(parseAmount(bad), null, bad);
  });
  it("writes tiny prices readably", () => {
    assert.equal(small(0.00000123), "0.0₅123");
    assert.equal(small(0.05), "0.05");
    assert.equal(small(0.00001), "0.0₄1");
    assert.equal(small(0.0000123), "0.0₄123");
  });
});
