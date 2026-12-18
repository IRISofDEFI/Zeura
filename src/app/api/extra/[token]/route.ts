import { zeroAddress, type Address } from "viem";
import { erc20Abi } from "viem";
import { here } from "@/chains";
import { FACTORY, LOCKER, WETH, factoryAbi } from "@/lib/onchain";
import { DEAD, parseToken, reader } from "@/lib/server";

/** Checks that need an explorer: who holds the token, and whether its source code is published.
 * Done here rather than in the browser, so the explorer's rules on browser requests don't matter. */
export async function GET(_req: Request, ctx: RouteContext<"/api/extra/[token]">) {
  const token = parseToken((await ctx.params).token);
  if (!token) return Response.json({ error: "Not a token address" }, { status: 400 });
  const [top10, published] = await Promise.all([topTen(token).catch(() => null), isPublished(token).catch(() => null)]);
  return Response.json({ top10, published }, { headers: { "Cache-Control": "public, max-age=120, s-maxage=300, stale-while-revalidate=600" } });
}

const get = async (url: string) => {
  const r = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(8_000) });
  return { status: r.status, body: r.ok ? ((await r.json()) as unknown) : null };
};

/** Share of the supply in the 10 biggest wallets, leaving out the pool, the locker and burns. */
async function topTen(token: Address): Promise<number | null> {
  if (!here.blockscout) return null;
  const [pair, supply, list] = await Promise.all([
    reader.readContract({ address: FACTORY, abi: factoryAbi, functionName: "getPair", args: [token, WETH] }).catch(() => zeroAddress),
    reader.readContract({ address: token, abi: erc20Abi, functionName: "totalSupply" }),
    get(`${here.blockscout}/api/v2/tokens/${token}/holders`),
  ]);
  const items = (list.body as { items?: { address?: { hash?: string }; value?: string }[] } | null)?.items;
  if (!items || !supply) return null;
  const skip = new Set([pair, LOCKER, zeroAddress, DEAD, token].filter(Boolean).map((a) => a!.toLowerCase()));
  const held = items
    .filter((h) => h.address?.hash && !skip.has(h.address.hash.toLowerCase()))
    .slice(0, 10)
    .reduce((sum, h) => sum + BigInt(h.value ?? "0"), 0n);
  return (Number((held * 1_000_000n) / supply) / 1_000_000) * 100;
}

/** Whether Blockscout or Sourcify has the token's source code. */
async function isPublished(token: Address): Promise<boolean | null> {
  if (here.blockscout) {
    const r = await get(`${here.blockscout}/api/v2/addresses/${token}`).catch(() => null);
    const verified = (r?.body as { is_verified?: boolean } | null)?.is_verified;
    if (verified) return true;
  }
  const s = await get(`https://sourcify.dev/server/v2/contract/${here.viem.id}/${token}`).catch(() => null);
  if (s?.status === 200) return true;
  if (s?.status === 404) return false;
  return null;
}
