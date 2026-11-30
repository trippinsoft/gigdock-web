import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import AmplitudeInit from "@/components/AmplitudeInit";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.gigdock.co"),
  title: {
    default: "GigDock — Manage Gigs, Earnings & Payments",
    template: "%s · GigDock",
  },
  description:
    "Manage entertainment gigs, work dates, earnings, payments, expenses, mileage, documents, and tax-ready records in one place.",
  verification: {
    google: "xvWtOKDdBu-899OibwWoUMCLPP_tYJjjAEgMzPOxND0",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const orgLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "GigDock",
    url: "https://www.gigdock.co",
    logo: "https://www.gigdock.co/gigdock-logo.png",
    description:
      "GigDock helps entertainment performers manage gigs, work dates, earnings, payments, expenses, mileage, documents, and career records in one place.",
  };
  const siteLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "GigDock",
    url: "https://www.gigdock.co",
  };
  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body className="min-h-full flex flex-col font-sans antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgLd) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteLd) }} />
        {children}
        <Analytics />
        <AmplitudeInit />
      </body>
    </html>
  );
}
