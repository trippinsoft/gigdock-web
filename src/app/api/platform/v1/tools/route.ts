import { solutionListings, widgets } from "@/lib/solution-listings";

// Public definitions only. Preferences and account access remain authenticated.
export function GET() {
  return Response.json({version:1, tools:solutionListings, widgets});
}
