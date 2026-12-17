import type { NextConfig } from "next";

if (["gigdock-v2", "mvp-13-integration"].includes(process.env.VERCEL_GIT_COMMIT_REF ?? "") &&
    (process.env.VERCEL_ENV !== "preview" ||
      process.env.NEXT_PUBLIC_SUPABASE_URL !== "https://ztktayggiadnnbxbrigw.supabase.co")) {
  throw new Error("Build V2 and MVP branches only as a Vercel preview against development Supabase.");
}

if (process.env.VERCEL_GIT_COMMIT_REF === "mvp-13-integration" &&
    (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.startsWith("sb_publishable_") ||
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.STRIPE_SECRET_KEY ||
      process.env.STRIPE_WEBHOOK_SECRET || process.env.NEXT_PUBLIC_AMPLITUDE_API_KEY)) {
  throw new Error("MVP preview requires a publishable key with privileged integrations disabled.");
}

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/sitemap.xml",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
        ],
      },
    ];
  },
  async rewrites() {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const visionDraft = process.env.VERCEL_GIT_COMMIT_REF === "gigdock-v2" ||
      process.env.GIGDOCK_VISION_BUILD === "1";
    const beforeFiles = visionDraft
      ? [{ source: "/", destination: "/vision-site/index.html" }]
      : [];
    if (!supabaseUrl) return { beforeFiles, afterFiles: [] };

    return { beforeFiles, afterFiles: [
      // Public MCP endpoint on our domain. Proxies to the Supabase Edge
      // Function so AI assistants (Claude, ChatGPT, Cursor) are configured
      // with www.gigdock.co/mcp instead of the raw *.supabase.co URL.
      {
        source: "/mcp",
        destination: new URL("/functions/v1/mcp", supabaseUrl).href,
      },
    ] };
  },
  async redirects() {
    return [
      // Canonical host: never let anyone linger on the raw *.vercel.app alias —
      // bounce every path on it to the real domain. (Preview deploys have
      // different hostnames, so they're unaffected.)
      {
        source: "/:path*",
        has: [{ type: "host", value: "gigdock-web-pi.vercel.app" }],
        destination: "https://www.gigdock.co/:path*",
        permanent: true,
      },
      { source: "/opportunities/locations", destination: "https://extrajobs.co/opportunities/locations", permanent: true },
      { source: "/guides", destination: "https://extrajobs.co/guides", permanent: true },
      { source: "/guides/how-background-actors-get-paid", destination: "https://extrajobs.co/guides/how-background-actors-get-paid", permanent: true },
      { source: "/guides/how-to-keep-track-of-gig-work", destination: "https://extrajobs.co/guides/how-to-keep-track-of-gig-work", permanent: true },
      { source: "/guides/how-to-track-film-tv-gig-income-expenses", destination: "https://extrajobs.co/guides/how-to-track-film-tv-gig-income-expenses", permanent: true },
      { source: "/guides/how-to-track-background-acting-gigs-and-payments", destination: "https://extrajobs.co/guides/how-to-track-background-acting-gigs-and-payments", permanent: true },
      { source: "/guides/how-to-get-background-acting-work-in-atlanta", destination: "https://extrajobs.co/guides/how-to-get-background-acting-work-in-atlanta", permanent: true },
      { source: "/guides/where-to-find-atlanta-casting-calls", destination: "https://extrajobs.co/guides/where-to-find-atlanta-casting-calls", permanent: true },
      // Locations moved off the "casting-calls" path to the neutral
      // /opportunities/<state> namespace (room to grow beyond casting calls).
      { source: "/casting-calls", destination: "https://extrajobs.co/opportunities/locations", permanent: true },
      { source: "/casting-calls/:state", destination: "https://extrajobs.co/opportunities/:state", permanent: true },
    ];
  },
};

export default nextConfig;
