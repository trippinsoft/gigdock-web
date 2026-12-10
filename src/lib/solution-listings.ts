export const solutionListings = [
  { slug: "document-manager", key: "documents", href: "/documents", name: "Document Manager", publisher: "GigDock", icon: "document", description: "Manage receipts, vouchers and other work documents." },
  { slug: "expense-tracker", key: "expenses", href: "/expenses", name: "Expense Tracker", publisher: "GigDock", icon: "receipt", description: "Record and review work expenses." },
  { slug: "mileage-tracker", key: "mileage", href: "/mileage", name: "Mileage Tracker", publisher: "GigDock", icon: "route", description: "Record business trips and review miles." },
  { slug: "pay-checker", key: "pay-checker", href: "/workspace/pay-checker", name: "Pay Checker", publisher: "GigDock", icon: "check", description: "Check calculated earnings and recorded payments for a gig." },
  { slug: "financial-insights", key: "insights", href: "/workspace/financial-insights", name: "Financial Insights", publisher: "GigDock", icon: "chart", description: "Review earnings, payments received, and outstanding balances." },
  { slug: "payment-monitor", key: "payments", href: "/workspace/payment-monitor", name: "Payment Monitor", publisher: "GigDock", icon: "card", description: "Track payments and balances across your gigs." },
  { slug: "work-calendar", key: "calendar", href: "/workspace/work-calendar", name: "Work Calendar", publisher: "GigDock", icon: "calendar", description: "See and update work dates by month." },
  { slug: "gig-tracker", key: "gigs", href: "/workspace/gig-tracker", name: "Gig Tracker", publisher: "GigDock", icon: "work", description: "Create work and see your active assignments." },
] as const;

export type SolutionListing = typeof solutionListings[number];
