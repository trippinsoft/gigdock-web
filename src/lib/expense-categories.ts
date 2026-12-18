// Keep canonical keys and labels aligned with native utils/workFinancials.js.
export const expenseCategories = [
  ["parking_tolls", "Parking & Tolls"],
  ["travel", "Travel"],
  ["meals", "Meals"],
  ["equipment", "Equipment"],
  ["wardrobe_appearance", "Wardrobe & Appearance"],
  ["supplies", "Supplies"],
  ["software_subscriptions", "Software & Subscriptions"],
  ["professional_services", "Professional Services"],
  ["fees", "Fees"],
  ["other", "Other"],
] as const;

export function expenseCategoryLabel(key: string) {
  return expenseCategories.find(([id]) => id === key)?.[1]
    ?? key.replaceAll("_", " ").replace(/\b[a-z]/g, c => c.toUpperCase());
}

export function expenseCategoryKey(input: string) {
  const text = input.trim().toLowerCase();
  if (!text || text.length > 120) return "";
  // Preserve valid stored keys, including those from older clients.
  if (/^[a-z][a-z0-9_]*$/.test(text)) return text;
  const words = text.normalize("NFKD").replace(/\p{M}/gu, "")
    .replace(/[’']/g, "").replace(/[\s&/.,()+-]+/g, "_").replace(/^_+|_+$/g, "");
  const known = expenseCategories.find(([id]) => id === words.replace(/_and_/g, "_"));
  if (known) return known[0];
  const key = /^\d/.test(words) ? "category_" + words : words;
  return /^[a-z][a-z0-9_]{0,119}$/.test(key) ? key : "";
}
