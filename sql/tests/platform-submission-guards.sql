BEGIN;

SET LOCAL ROLE anon;
DO $$
BEGIN
  IF public.request_region('Test Region') IS DISTINCT FROM public.request_region('test region') THEN
    RAISE EXCEPTION 'Region retry duplicated';
  END IF;
  INSERT INTO public.feedback(message) VALUES ('Fictional feedback');
  BEGIN
    INSERT INTO public.feedback(message,status) VALUES ('Fictional feedback','resolved');
    RAISE EXCEPTION 'Client status accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.feedback(message) VALUES (repeat('a',8001));
    RAISE EXCEPTION 'Oversize feedback accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END
$$;
ROLLBACK;
