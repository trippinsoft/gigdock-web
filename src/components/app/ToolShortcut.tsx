import Link from "next/link";
import { getToolLayout } from "@/lib/tool-layout";
import type { SolutionListing } from "@/lib/solution-listings";

export default async function ToolShortcut({ slug, children }: {
  slug: SolutionListing["slug"];
  children: React.ReactNode;
}) {
  if (!(await getToolLayout())) return null;
  return (
    <Link className="mb-3 inline-block text-sm font-medium text-blue-700 underline dark:text-blue-300"
      href={`/workspace/${slug}?view=quick`}>{children}</Link>
  );
}
