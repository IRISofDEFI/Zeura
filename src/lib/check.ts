/**
 * Checks any token for the usual ways buyers get hurt. Pure functions, so they're easy to test;
 * use-check.ts gathers the data from the chain.
 */
import { toFunctionSelector, type Hex } from "viem";

/** Every 4-byte function selector a contract's code pushes, found by walking its opcodes. */
export function selectors(code: Hex): Set<string> {
  const found = new Set<string>();
  const b = code.slice(2);
  for (let i = 0; i < b.length; ) {
    const op = parseInt(b.slice(i, i + 2), 16);
    i += 2;
    if (op >= 0x60 && op <= 0x7f) {
      const n = op - 0x5f; // PUSH1 to PUSH32 carry 1 to 32 bytes of data
      if (n === 4) found.add(`0x${b.slice(i, i + 8)}`);
      i += n * 2;
    }
  }
  return found;
}

/** Powers that let a token's owner hurt buyers, and the usual names of the functions behind them. */
export const POWERS = [
  {
    key: "mint",
    title: "Can make more tokens",
    does: "make new tokens, which lowers the value of everyone else's",
    sigs: ["mint(address,uint256)", "mint(uint256)", "mintTo(address,uint256)", "issue(uint256)", "increaseSupply(uint256)"],
  },
  {
    key: "stop",
    title: "Can stop trading or block wallets",
    does: "pause trading or block wallets from selling",
    sigs: [
      "pause()", "setPaused(bool)", "enableTrading()", "openTrading()", "setTradingEnabled(bool)", "setTrading(bool)",
      "blacklist(address)", "addToBlacklist(address)", "setBlacklist(address,bool)", "blacklistAddress(address,bool)",
      "addBot(address)", "setBots(address[])", "addBots(address[])", "blockBots(address[])", "setBot(address,bool)", "freeze(address)",
    ],
  },
  {
    key: "fees",
    title: "Can change trading fees",
    does: "raise the fee taken on buys or sells, even to 100%",
    sigs: [
      "setFee(uint256)", "setFees(uint256,uint256)", "setTaxFee(uint256)", "setBuyFee(uint256)", "setSellFee(uint256)", "setTax(uint256)",
      "setTaxes(uint256,uint256)", "updateFees(uint256,uint256)", "setBuyTax(uint256)", "setSellTax(uint256)",
      "updateBuyFees(uint256,uint256,uint256)", "updateSellFees(uint256,uint256,uint256)", "setSwapFees(uint256,uint256)",
    ],
  },
  {
    key: "limits",
    title: "Can limit how much you buy or hold",
    does: "cap how much one wallet can buy, sell or hold",
    sigs: [
      "setMaxTxAmount(uint256)", "setMaxWallet(uint256)", "setMaxWalletSize(uint256)", "setMaxTxPercent(uint256)",
      "updateMaxTxnAmount(uint256)", "updateMaxWalletAmount(uint256)", "setMaxTransactionAmount(uint256)",
    ],
  },
] as const;

export type PowerKey = (typeof POWERS)[number]["key"];
const bySelector = new Map<string, PowerKey>(POWERS.flatMap((p) => p.sigs.map((s) => [toFunctionSelector(`function ${s}`), p.key] as const)));
export const OWNER = toFunctionSelector("function owner()");
export const UPGRADE = [toFunctionSelector("function upgradeTo(address)"), toFunctionSelector("function upgradeToAndCall(address,bytes)")];

/** Which harmful powers a contract's code has functions for. */
export function powersIn(code: Hex): Set<PowerKey> {
  const out = new Set<PowerKey>();
  for (const s of selectors(code)) {
    const k = bySelector.get(s);
    if (k) out.add(k);
  }
  return out;
}

export type Tone = "good" | "warn" | "bad" | "unknown";
export type Check = { key: string; title: string; answer: string; tone: Tone; why: string };

export type Facts = {
  /** Set for tokens Zeura launched: their code is known, and their lock is in Zeura's locker. */
  zeura: null | {
    unlockAt: number;
    withdrawn: boolean;
    creatorShare: number;
    supply: string;
    /** How much of the creator's share is locked in their name, as a percent of that share. */
    shareLocked: number;
    /** When the longest of those locks ends, or null if there are none. */
    shareUntil: number | null;
    /** The creator's wallet's balance now, as a percent of the supply. Null if unknown. */
    creatorHolds: number | null;
    /** The creator's other Zeura launches, and how many of those had their liquidity taken out. Null if unknown. */
    history: { others: number; pulled: number } | null;
    /** What the creator gave away through Zeura's airdrops, or null if nothing. */
    dropped: { wallets: number; pct: number } | null;
  };
  /** Share of the pool's LP tokens nobody can pull out: burned, or in Zeura's locker. Null if there's no pool. */
  lockedPct: number | null;
  burnedPct: number;
  powers: Set<PowerKey>;
  /** The owner() answer: an address, "none" if it's the zero address, or null if there's no such function. */
  owner: string | null;
  upgradeable: boolean;
  /** Whether the source code is published on an explorer. Null if we couldn't find out. */
  published: boolean | null;
  /** Share of the supply in the 10 biggest wallets, not counting the pool, lockers or burns. Null if unknown. */
  top10: number | null;
  dex: string;
  coin: string;
};

const pct = (n: number) => (n >= 99.995 ? "100%" : n < 0.01 && n > 0 ? "under 0.01%" : `${n.toFixed(n >= 10 ? 0 : 1)}%`);
const day = (s: number) => new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Turns the facts into the checks a buyer reads, worst first is left to the page. */
export function checks(f: Facts, now: number): Check[] {
  const out: Check[] = [];
  const z = f.zeura;

  // Liquidity
  if (z) {
    const ended = now >= z.unlockAt;
    out.push({
      key: "locked",
      title: "Liquidity locked",
      answer: z.withdrawn ? "Taken out" : ended ? "Lock ended" : pct(f.lockedPct ?? 0),
      tone: z.withdrawn ? "bad" : ended ? "warn" : (f.lockedPct ?? 0) >= 99 ? "good" : "warn",
      why: z.withdrawn
        ? "The creator has taken the liquidity back out of the pool."
        : ended
          ? `The lock ended on ${day(z.unlockAt)}, so the creator can take the liquidity out at any time.`
          : `Every LP token sits in Zeura's locker until ${day(z.unlockAt)}. Only the creator can take it out, and only after that. The lock can be made longer, never shorter.`,
    });
  } else if (f.lockedPct === null) {
    out.push({ key: "locked", title: "Liquidity locked", answer: "No pool", tone: "unknown", why: `We couldn't find a ${f.dex} pool for this token with ${f.coin}.` });
  } else {
    const rest = Math.max(0, 100 - f.lockedPct);
    out.push({
      key: "locked",
      title: "Liquidity locked",
      answer: pct(f.lockedPct),
      tone: f.lockedPct >= 99 ? "good" : f.lockedPct >= 50 ? "warn" : "bad",
      why:
        f.lockedPct >= 99
          ? f.burnedPct >= 99
            ? "The pool's LP tokens are burned, so nobody can ever take the liquidity out."
            : "The pool's LP tokens are burned or in Zeura's locker."
          : `${pct(rest)} of the pool's LP tokens aren't burned or in Zeura's locker. Whoever holds them can take that liquidity out. Some may sit in another locker we don't check.`,
    });
  }

  // Owner powers
  const renounced = f.owner === "none";
  for (const p of POWERS) {
    if (z) {
      out.push({ key: p.key, title: p.title, answer: "No", tone: "good", why: "Zeura's token code has no such function. It's a plain token with a fixed supply." });
      continue;
    }
    const has = f.powers.has(p.key);
    out.push({
      key: p.key,
      title: p.title,
      answer: !has ? "Not found" : renounced ? "Has no owner" : "Yes",
      tone: !has ? "good" : renounced ? "warn" : "bad",
      why: !has
        ? "We didn't find a function for this in the token's code."
        : renounced
          ? `The code has a function to ${p.does}. The token has given up its owner, so owner-only functions can't be used, but we can't prove this one is owner-only.`
          : `The code has a function to ${p.does}.`,
    });
  }

  if (!z) {
    out.push({
      key: "owner",
      title: "Someone controls the token",
      answer: f.owner === null ? "No owner" : renounced ? "Given up" : "Yes",
      tone: f.owner === null || renounced ? "good" : "warn",
      why:
        f.owner === null
          ? "The token has no owner function."
          : renounced
            ? "Its owner is the zero address, so nobody holds the owner's powers."
            : `The wallet ${f.owner.slice(0, 6)}…${f.owner.slice(-4)} owns it and can use any owner-only function.`,
    });
    out.push({
      key: "upgrade",
      title: "Its code can be replaced",
      answer: f.upgradeable ? "Yes" : "No",
      tone: f.upgradeable ? "bad" : "good",
      why: f.upgradeable ? "It's an upgradeable proxy: whoever controls it can swap in different code at any time." : "The code is fixed; nobody can swap it.",
    });
  }

  out.push({
    key: "published",
    title: "Source code published",
    answer: z ? "Yes" : f.published === null ? "Couldn't check" : f.published ? "Yes" : "No",
    tone: z || f.published ? "good" : f.published === null ? "unknown" : "warn",
    why: z
      ? "Zeura's token code is published with its launcher, so anyone can read it."
      : f.published === null
        ? "The explorer didn't answer. Try again later."
        : f.published
          ? "Anyone can read the code on the explorer."
          : "Nobody can read what the code does without the source. That's a common sign of a trap.",
  });

  out.push({
    key: "top10",
    title: "Top 10 wallets hold",
    answer: f.top10 === null ? "Couldn't check" : pct(f.top10),
    tone: f.top10 === null ? "unknown" : f.top10 < 20 ? "good" : f.top10 < 50 ? "warn" : "bad",
    why:
      f.top10 === null
        ? "The explorer didn't answer. Try again later."
        : "Of the supply, not counting the pool, lockers or burned tokens. The more a few wallets hold, the harder they can crash the price by selling.",
  });

  if (z) {
    out.push({
      key: "kept",
      title: "Creator kept",
      answer: `${z.creatorShare}%`,
      tone: z.creatorShare <= 10 ? "good" : "warn",
      why: `Of the ${z.supply} supply, at launch. The rest went into the pool.`,
    });
    out.push(shareCheck(z));
    if (z.dropped)
      out.push({
        key: "dropped",
        title: "Given to the community",
        answer: pct(z.dropped.pct),
        tone: "good",
        why: `The creator sent ${pct(z.dropped.pct)} of the supply to ${z.dropped.wallets} wallet${z.dropped.wallets === 1 ? "" : "s"} with Zeura's airdrop.`,
      });
    out.push(historyCheck(z.history));
  }
  return out;
}

function shareCheck(z: NonNullable<Facts["zeura"]>): Check {
  const holds =
    z.creatorHolds === null ? "" :
    z.creatorHolds < 0.005 ? " Their wallet holds none of the supply now." :
    ` Their wallet holds ${pct(z.creatorHolds)} of the supply now, free to sell.`;
  if (z.creatorShare === 0) return { key: "share", title: "Creator's share locked", answer: "Kept none", tone: "good", why: "The creator kept nothing at launch." + holds };
  const locked = Math.min(100, z.shareLocked);
  if (locked <= 0)
    return { key: "share", title: "Creator's share locked", answer: "No", tone: "warn", why: "The creator can sell their share at any time." + holds };
  return {
    key: "share",
    title: "Creator's share locked",
    answer: pct(locked),
    tone: locked >= 99 ? "good" : "warn",
    why: `${pct(locked)} of the creator's share is locked in Zeura's locker${z.shareUntil ? ` until ${day(z.shareUntil)}` : ""}. Nobody can take it out before then.` + holds,
  };
}

function historyCheck(h: NonNullable<Facts["zeura"]>["history"]): Check {
  if (!h) return { key: "history", title: "Creator's past launches", answer: "Couldn't check", tone: "unknown", why: "The chain didn't answer. Try again later." };
  if (h.others === 0) return { key: "history", title: "Creator's past launches", answer: "None", tone: "good", why: "This is the creator's first launch with Zeura." };
  const n = `${h.others} other launch${h.others === 1 ? "" : "es"}`;
  return {
    key: "history",
    title: "Creator's past launches",
    answer: h.pulled ? `${h.pulled} pulled` : String(h.others),
    tone: h.pulled ? "warn" : "good",
    why: h.pulled
      ? `${n} with Zeura. On ${h.pulled} of them the creator took the liquidity out once the lock ended.`
      : `${n} with Zeura. The creator hasn't taken the liquidity out of any of them.`,
  };
}

/** A score buyers can read at a glance: how many checks passed, ignoring ones we couldn't run. */
export function tally(list: Check[]) {
  const known = list.filter((c) => c.tone !== "unknown");
  return { passed: known.filter((c) => c.tone === "good").length, of: known.length, bad: known.some((c) => c.tone === "bad") };
}
