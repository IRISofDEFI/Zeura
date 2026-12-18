import { Empty } from "@/components/bits";

export default function NotFound() {
  return (
    <div className="py-16">
      <Empty title="Page not found" text="That page doesn't exist. It may have moved, or the link has a typo." action={{ href: "/", label: "Go home" }} />
    </div>
  );
}
