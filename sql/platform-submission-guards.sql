ALTER POLICY feedback_insert_anyone ON public.feedback
  WITH CHECK (status = 'new' AND (user_id IS NULL OR user_id = (SELECT auth.uid())));

ALTER TABLE public.feedback ADD CONSTRAINT feedback_submission_bounds CHECK (
  char_length(btrim(message)) BETWEEN 1 AND 8000
  AND char_length(email) <= 320
  AND char_length(gig_url) <= 2048
  AND char_length(page) <= 2048
  AND char_length(user_agent) <= 2048
) NOT VALID;
ALTER TABLE public.beta_signups ADD CONSTRAINT beta_signup_submission_bounds CHECK (
  char_length(email) BETWEEN 3 AND 320
  AND char_length(name) <= 200
  AND char_length(city) <= 200
  AND char_length(user_agent) <= 2048
  AND char_length(referrer) <= 2048
) NOT VALID;

CREATE INDEX region_requests_recent_request_idx
  ON public.region_requests (lower(requested_region), user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.request_region(p_requested_region text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  request_id uuid;
  clean_region text := btrim(p_requested_region);
  actor uuid := auth.uid();
BEGIN
  IF clean_region IS NULL OR char_length(clean_region) NOT BETWEEN 2 AND 100 THEN
    RAISE EXCEPTION 'Please enter a valid state or region.' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(
    'gigdock.request_region:' || coalesce(actor::text, 'anonymous') || ':' || lower(clean_region), 0));
  SELECT id INTO request_id FROM public.region_requests
    WHERE lower(requested_region) = lower(clean_region)
      AND user_id IS NOT DISTINCT FROM actor
      AND created_at > now() - interval '10 minutes'
    ORDER BY created_at DESC LIMIT 1;
  IF FOUND THEN RETURN request_id; END IF;

  INSERT INTO public.region_requests (requested_region, user_id)
    VALUES (clean_region, actor) RETURNING id INTO request_id;
  RETURN request_id;
END
$$;
