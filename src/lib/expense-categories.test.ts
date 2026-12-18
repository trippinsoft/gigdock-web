import { test } from "node:test";
import assert from "node:assert/strict";
import { expenseCategories, expenseCategoryKey, expenseCategoryLabel } from "./expense-categories";

test("native expense labels and existing keys round-trip", () => {
  assert.equal(expenseCategories.length,10);
  for (const [key,label] of expenseCategories) {
    assert.equal(expenseCategoryKey(label),key);
    assert.equal(expenseCategoryKey(key),key);
    assert.equal(expenseCategoryLabel(key),label);
  }
});
test("category entry handles capitalization, spaces and punctuation", () => {
  assert.equal(expenseCategoryKey("Category"),"category");
  assert.equal(expenseCategoryKey("  OFFICE   Supplies "),"office_supplies");
  assert.equal(expenseCategoryLabel("office_supplies"),"Office Supplies");
  assert.equal(expenseCategoryKey("Parking and Tolls"),"parking_tolls");
  assert.equal(expenseCategoryKey("Café & Meals"),"cafe_meals");
  for(const invalid of ["","   ","---","a".repeat(121)]) assert.equal(expenseCategoryKey(invalid),"");
});
