import type { SolutionListing } from "@/lib/solution-listings";

export const icons: Record<SolutionListing["icon"], string> = {
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l3 2",
  file: "M5 3h10l4 4v14H5z M8 12h8 M8 16h8",
  people: "M9 4a4 4 0 1 0 0 8 4 4 0 1 0 0-8 M2 21v-2a7 5 0 0 1 14 0v2 M17 5a3 3 0 0 1 0 6 M18 14q4 1 4 6",
  document: "M6 3h8l4 4v14H6z M14 3v5h4 M9 13h6 M9 17h6",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6",
  route: "M6 16h9a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h5 M17 4h3 M18.5 2.5v3 M6 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4",
  check: "M9 4H5v16h14V4h-4 M9 3h6v4H9z M8 13l3 3 5-5",
  chart: "M4 4v16h16 M8 16v-3 M13 16v-7 M18 16V6",
  card: "M3 6h18v12H3z M3 10h18 M7 14h4",
  calendar: "M4 6h16v14H4z M8 4v4 M16 4v4 M4 10h16 M8 14h3 M13 14h3 M8 17h3",
  work: "M3 8h18v12H3z M8 8V4h8v4 M3 12h18 M10 12v2h4v-2",
};

export default function SolutionListingHeader({ listing, detail = false }: { listing: SolutionListing; detail?: boolean }) {
  const Heading = detail ? "h1" : "h3";
  return <div className="flex items-center gap-3">
    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d={icons[listing.icon]} />
      </svg>
    </span>
    <div>
      <Heading className={detail ? "text-2xl font-semibold sm:text-3xl" : "font-semibold"}>{listing.name}</Heading>
      <p className="text-sm opacity-75">By {listing.publisher}</p>
    </div>
  </div>;
}
