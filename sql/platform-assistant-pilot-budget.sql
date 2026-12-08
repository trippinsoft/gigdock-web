-- One-time allowance. Failed model calls consume their reservation as well.
CREATE TABLE platform.assistant_pilot_budget (
  singleton boolean PRIMARY KEY CHECK (singleton),
  reservations integer NOT NULL CHECK (reservations BETWEEN 0 AND 400)
);
ALTER TABLE platform.assistant_pilot_budget ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform.assistant_pilot_budget FROM PUBLIC, anon, authenticated;
INSERT INTO platform.assistant_pilot_budget VALUES (true, 0);

CREATE FUNCTION public.platform_reserve_assistant_pilot_call()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
BEGIN
  IF NOT platform.has_pilot_access(auth.uid()) THEN
    RAISE EXCEPTION 'Workspace access denied' USING ERRCODE='42501';
  END IF;
  UPDATE platform.assistant_pilot_budget SET reservations=reservations+1
    WHERE singleton AND reservations<400;
  RETURN FOUND;
END
$$;
REVOKE ALL ON FUNCTION public.platform_reserve_assistant_pilot_call() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_reserve_assistant_pilot_call() TO authenticated;
