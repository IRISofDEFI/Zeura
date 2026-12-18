import type { NextRequest } from "next/server";
import { parseToken, picture } from "@/lib/server";

/** A token's picture, read from the chain. Its URL carries the picture's storage address, so a new
 * picture gets a new URL and the old one can be cached for good. */
export async function GET(req: NextRequest, ctx: RouteContext<"/img/[token]">) {
  const token = parseToken((await ctx.params).token);
  if (!token) return new Response("Not a token address", { status: 400 });
  const pic = await picture(token);
  if (!pic) return new Response("No picture", { status: 404, headers: { "Cache-Control": "public, max-age=60, s-maxage=60" } });
  const versioned = req.nextUrl.searchParams.has("v");
  return new Response(pic.bytes as BodyInit, {
    headers: {
      "Content-Type": pic.type,
      "Cache-Control": versioned ? "public, max-age=31536000, immutable" : "public, max-age=300, s-maxage=300",
      "Content-Security-Policy": "default-src 'none'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
