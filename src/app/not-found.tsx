import Link from "next/link";
import { wrap } from "@/lib/ui";

export default function NotFound() {
  return (
    <div className={`${wrap} py-24 text-center`}>
      <p className="font-display text-[clamp(80px,14vw,200px)] leading-none text-ink/90">404</p>
      <h1 className="mt-4 font-display text-4xl">Page not found</h1>
      <p className="mx-auto mt-3 max-w-md text-mute">That page doesn&apos;t exist. It may have moved, or the link has a typo.</p>
      <Link href="/" className="mt-8 inline-flex min-h-13 items-center rounded-full bg-lime px-7 font-semibold text-black hover:bg-lime-up">Go home</Link>
    </div>
  );
}
