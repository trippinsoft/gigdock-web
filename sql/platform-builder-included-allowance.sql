-- Zero included GigDock-funded Builder calls in the two initial customer plans.
-- Purchased grants add to this baseline. Externally funded requests bypass it.
INSERT INTO platform.ai_allowances(plan,experience,monthly_calls) VALUES
  ('free','builder',0),('pro','builder',0)
ON CONFLICT (plan,experience) DO UPDATE SET monthly_calls=excluded.monthly_calls;
