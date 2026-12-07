ALTER POLICY opportunities_select_public ON public.opportunities
  USING (active AND status='active' AND deleted_at IS NULL);
ALTER POLICY opportunities_select_auth ON public.opportunities
  USING (
    (active AND status='active' AND deleted_at IS NULL)
    OR author_user_id=(SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE user_id=(SELECT auth.uid()) AND is_curator
    )
  );
