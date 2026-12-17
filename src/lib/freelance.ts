export type FreelanceInvoice = {
  invoice_number: number;
  issuer: string;
  recipient: string;
  recipient_email: string | null;
  invoice_date: string;
  due_date: string;
  description: string;
  amount: number;
  balance: number;
  credit: number;
  status: "draft" | "issued" | "partially_paid" | "paid";
  overdue: boolean;
};

export type FreelanceEngagement = {
  work_id: string;
  project_id: string | null;
  title: string;
  client: string;
  fixed_fee: number | null;
  scope: string;
  accepted_on: string;
  completed_on: string | null;
  gross_earned: number;
  total_paid: number;
  earned_outstanding: number;
  expenses: number | null;
  estimated_profit: number | null;
  invoice: FreelanceInvoice | null;
  time_entries: { id: string; worked_on: string; minutes: number; billable: boolean; notes: string }[] | null;
};

export type BillingInvoice = {
  id: string; number: string; kind: string; invoice_date: string; due_date: string;
  issuer: string; recipient: string; recipient_email: string | null; recipient_address: string | null; amount: number;
  paid: number; balance: number; credit_balance: number; overdue: boolean;
  status: "draft" | "issued" | "partially_paid" | "paid" | "void";
  lines: { description: string; amount: number; minutes: number | null; hourly_rate: number | null }[];
};

export type ProjectBilling = {
  hourly_rate: number | null;
  timer: { work_id: string | null; started_at: string } | null;
  unbilled_minutes: number;
  time_status: Record<string, "billed" | "in draft" | "unbilled" | "nonbillable">;
  invoices: BillingInvoice[];
  has_legacy_invoice: boolean;
  receipts: { id: string; date: string; gross: number; available: number }[];
  expenses: { id: string; label: string; amount: number; date: string }[];
  contacts: { id: string; name: string; email: string | null; notes: string | null }[];
  client_id: string | null;
  client_projects: { id: string; title: string }[];
  billing_details: null | { name: string; email: string | null; address: string | null; notes: string | null };
};
