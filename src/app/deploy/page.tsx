import { notFound } from "next/navigation";
import { Deploy } from "./deploy";

/** Only for `npm run dev` on your own computer. The public site has no such page. */
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Deploy />;
}
