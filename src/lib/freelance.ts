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
  project_id: string;
  title: string;
  client: string;
  fixed_fee: number;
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
