export const solutionListings = [
  { slug: "document-manager", key: "documents", href: "/documents", name: "Document Management", publisher: "GigDock", icon: "document", description: "Manage receipts, vouchers and other work documents." },
  { slug: "expense-tracker", key: "expenses", href: "/expenses", name: "Expense Tracker", publisher: "GigDock", icon: "receipt", description: "Record and review work expenses." },
  { slug: "mileage-tracker", key: "mileage", href: "/mileage", name: "Mileage Tracker", publisher: "GigDock", icon: "route", description: "Record business trips and review miles." },
  { slug: "financial-insights", key: "insights", href: "/workspace/financial-insights", name: "Financial Insights", publisher: "GigDock", icon: "chart", description: "Review earnings, payments received, and outstanding balances." },
  { slug: "payment-monitor", key: "payments", href: "/workspace/payment-monitor", name: "Payment Monitor", publisher: "GigDock", icon: "card", description: "Track payments and balances across your gigs." },
  { slug: "work-calendar", key: "calendar", href: "/workspace/work-calendar", name: "Work Calendar", publisher: "GigDock", icon: "calendar", description: "See and update work dates by month." },
  { slug: "gig-tracker", key: "gigs", href: "/workspace/gig-tracker", name: "GigTrack", publisher: "GigDock", icon: "work", description: "Create work and see your active assignments." },
  {"slug": "extra-jobs", "key": "extrajobs", "href": "/opportunities", "name": "ExtraJobs", "icon": "work", "description": "Browse background opportunities, review saved applications and manage alerts.", "publisher": "GigDock"},
  {"slug": "time-tracker", "key": "time", "href": "/workspace/freelance?tool=time", "name": "Time Tracker", "icon": "clock", "description": "Choose an engagement to log hours, run a timer or review billable time.", "publisher": "GigDock"},
  {"slug": "client-manager", "key": "clients", "href": "/workspace/clients", "name": "Client Manager", "icon": "people", "description": "Manage company details and reuse clients across projects.", "publisher": "GigDock"},
  {"slug": "advanced-reports", "key": "reports", "href": "/reports", "name": "Advanced Reports", "icon": "chart", "description": "Review earnings, payments, expenses and documents for a reporting period.", "publisher": "GigDock"},
  {"slug": "tax-ready", "key": "tax", "href": "/tax-ready", "name": "Tax Ready", "icon": "file", "description": "Check annual totals, missing information and tax documents.", "publisher": "GigDock"},
  {"slug": "invoicing", "key": "invoices", "href": "/workspace/freelance?tool=invoices", "name": "Invoicing", "icon": "receipt", "description": "Select an engagement to draft invoices and reconcile payments.", "publisher": "GigDock"},
] as const;

export type SolutionListing = typeof solutionListings[number] | typeof payChecker;

export const payChecker = { slug: "pay-checker", key: "pay-checker", href: "/workspace/pay-checker", name: "Pay Checker", publisher: "GigDock", icon: "check", description: "Check calculated earnings and recorded payments for a gig." } as const;

type ToolKey = typeof solutionListings[number]["key"];
export const widgets = [
  {key:"widget-next", owner:"gigs", name:"Next up"},
  {key:"widget-attention", owner:"gigs", name:"Needs attention"},
  {key:"widget-money", owner:"insights", name:"Your money"},
  {key:"widget-insight", owner:"insights", name:"Today’s insight"},
  {key:"widget-upcoming", owner:"calendar", name:"Upcoming work"},
  {key:"widget-activity", owner:"payments", name:"Recent activity"},
  {key:"widget-opportunities", owner:"extrajobs", name:"Opportunities for you"},
] as const satisfies readonly {key:string;owner:ToolKey;name:string}[];

export type Preference = {solution_key:string; enabled:boolean; display_order:number|null};
export function workspaceLayout(prefs: Preference[], connected: boolean) {
  const byKey = new Map(prefs.map(p=>[p.solution_key,p]));
  function ordered<T extends {key:string}>(items:readonly T[]) {
    return items.map(item => ({
      ...item, enabled: byKey.get(item.key)?.enabled ?? (item.key !== "extrajobs" || connected),
      position: byKey.get(item.key)?.display_order ?? 100,
    })).sort((a,b)=>a.position-b.position);
  }
  const tools = ordered(solutionListings);
  const active = new Set(tools.filter(t=>t.enabled).map(t=>t.key));
  const modules = ordered(widgets);
  return {tools, modules, visible:modules.filter(w=>w.enabled && active.has(w.owner) && (connected || w.owner!=="extrajobs"))};
}
