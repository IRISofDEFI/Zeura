import type { Metadata } from "next";
import { LaunchForm } from "@/components/launch-form";

export const metadata: Metadata = { title: "Launch a token" };

export default function Page() {
  return <LaunchForm />;
}
