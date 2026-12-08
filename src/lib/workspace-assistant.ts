export type AssistantIntent = "outstanding" | "payment" | "workDate" | "builder" | "help";

export function assistantIntent(prompt: string): AssistantIntent {
  const text = prompt.trim().toLowerCase();
  if (/^(?:(?:please|can you|could you)\s+)*(?:record|log|add)\b.*\bpayment\b/.test(text)) return "payment";
  if (/^(?:(?:please|can you|could you)\s+)*(?:create|draft|build)\b.*\b(?:solution|collections template)\b/.test(text)) return "builder";
  if (/^(?:(?:please|can you|could you)\s+)*(?:update|edit|change)\b.*\bwork date\b/.test(text)) return "workDate";
  if (/\b(?:outstanding|unpaid|owe(?:s|d)?|receivables)\b/.test(text)) return "outstanding";
  return "help";
}

export function paymentAmount(value: string) {
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(value)) return null;
  const amount = Number(value);
  return amount > 0 ? amount : null;
}

export function suggestedPaymentAmount(prompt: string) {
  const amount = prompt.match(/\$(\d{1,9}(?:\.\d{1,2})?)(?![\d.,])/);
  return amount && paymentAmount(amount[1]) !== null ? amount[1] : "";
}

export const workDateStatuses = ["availability_checked", "booked", "worked"] as const;
export type WorkDateStatus = typeof workDateStatuses[number];

export function workDateStatus(value: string): value is WorkDateStatus {
  return workDateStatuses.some((status) => value === status);
}

export function workDateHours(value: string) {
  if (!/^\d{1,2}(?:\.\d{1,2})?$/.test(value)) return null;
  const hours = Number(value);
  return hours <= 24 ? hours : null;
}

export function followingDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return null;
  const date = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  date.setUTCDate(date.getUTCDate() + 1);
  const next = date.toISOString().slice(0, 10);
  return /^\d{4}-/.test(next) ? next : null;
}
