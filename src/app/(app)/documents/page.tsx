import type { Metadata } from "next";
import { getDocuments, getSignedDocUrls, getUserGigsForPicker, getWorkRolesCatalog } from "@/lib/backoffice";
import DocumentsLibrary from "@/components/app/DocumentsLibrary";
import { parseTypesQuery, parseYearQuery } from "@/lib/documentTypes";

export const metadata: Metadata = {
  title: "Documents",
  robots: { index: false, follow: false },
};

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ add?: string; gig?: string; types?: string; year?: string }>;
}) {
  const sp = await searchParams;
  const [docs, gigs, roles] = await Promise.all([getDocuments(), getUserGigsForPicker(), getWorkRolesCatalog()]);
  const urls = await getSignedDocUrls(docs.map((d) => d.storage_path));
  const withUrls = docs.map((d) => ({ ...d, url: urls[d.storage_path] }));
  return (
    <DocumentsLibrary
      key={JSON.stringify([sp.add, sp.gig])}
      addDate={sp.add && /^\d{4}-\d{2}-\d{2}$/.test(sp.add) ? sp.add : undefined}
      addGig={sp.gig}
      docs={withUrls}
      gigs={gigs}
      roles={roles}
      initialTypes={parseTypesQuery(sp.types)}
      initialYear={parseYearQuery(sp.year)}
    />
  );
}
