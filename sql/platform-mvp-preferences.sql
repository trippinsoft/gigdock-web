-- Additive V2 successor. Keep legacy pay-checker rows and preserve defaults.
ALTER TABLE public.platform_workspace_preferences
  ADD COLUMN display_order smallint CHECK (display_order BETWEEN 0 AND 99),
  DROP CONSTRAINT platform_workspace_preferences_solution_key_check,
  ADD CONSTRAINT platform_workspace_preferences_solution_key_check CHECK (solution_key IN (
    'gigs','calendar','payments','insights','expenses','mileage','documents','pay-checker',
    'extrajobs','time','clients','reports','tax','invoices',
    'widget-next','widget-attention','widget-money','widget-insight',
    'widget-upcoming','widget-activity','widget-opportunities'
  ));
