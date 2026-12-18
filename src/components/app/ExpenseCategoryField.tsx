"use client";

import { useId } from "react";
import { expenseCategories, expenseCategoryKey, expenseCategoryLabel } from "@/lib/expense-categories";

export default function ExpenseCategoryField({ className, category }: { className: string; category?: string }) {
  const list = useId();
  return <label>Category
    <input name="category" className={className} list={list} required maxLength={120}
      placeholder="Choose or type a category" autoComplete="off"
      defaultValue={category ? expenseCategoryLabel(category) : ""}
      onChange={({currentTarget: input}) => input.setCustomValidity(
        !input.value || expenseCategoryKey(input.value) ? "" : "Choose a category or enter a name such as Office Supplies."
      )} />
    <datalist id={list}>
      {expenseCategories.map(([key, label]) => <option key={key} value={label} />)}
    </datalist>
  </label>;
}
