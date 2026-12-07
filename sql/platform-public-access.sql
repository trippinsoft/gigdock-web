CREATE OR REPLACE FUNCTION platform.oauth_redirect_host(uri text)
RETURNS text
LANGUAGE plpgsql IMMUTABLE STRICT
SET search_path TO ''
AS $$
DECLARE
  parts text[];
  host text;
BEGIN
  IF length(uri) > 2048 OR uri ~ '[^!-~]' OR uri ~ '[#\\]' OR
     regexp_replace(uri, '%[0-9a-fA-F]{2}', '', 'g') LIKE '%\%%' ESCAPE '\' THEN
    RETURN NULL;
  END IF;
  parts := regexp_match(uri, '^(https?)://(\[[0-9a-fA-F:]+\]|[a-zA-Z0-9.-]+)(?::([0-9]{1,5}))?([/?][a-zA-Z0-9._~!$&''()*+,;=:@%/?-]*)?$');
  IF parts IS NULL OR (parts[3] IS NOT NULL AND parts[3]::integer NOT BETWEEN 1 AND 65535) THEN
    RETURN NULL;
  END IF;
  host := lower(parts[2]);
  IF left(host, 1) = '[' THEN
    IF NOT pg_input_is_valid(trim(both '[]' from host), 'inet') THEN RETURN NULL; END IF;
  ELSIF length(host) > 253 OR host !~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$' THEN
    RETURN NULL;
  END IF;
  IF parts[1] = 'http' AND host NOT IN ('localhost', '127.0.0.1', '[::1]') THEN
    RETURN NULL;
  END IF;
  RETURN host;
END
$$;

REVOKE ALL ON FUNCTION platform.oauth_redirect_host(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.oauth_register_client(p_client_name text, p_redirect_uris text[])
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  client_label text := left(coalesce(nullif(btrim(p_client_name), ''), 'MCP client'), 100);
  uri text;
  callback_host text;
  registration_host text;
  registration_id uuid;
BEGIN
  IF coalesce(array_ndims(p_redirect_uris), 0) <> 1 OR cardinality(p_redirect_uris) NOT BETWEEN 1 AND 10 THEN
    RAISE EXCEPTION 'invalid_redirect_uris' USING ERRCODE = '22023';
  END IF;
  FOREACH uri IN ARRAY p_redirect_uris LOOP
    callback_host := platform.oauth_redirect_host(uri);
    IF callback_host IS NULL THEN
      RAISE EXCEPTION 'invalid_redirect_uris' USING ERRCODE = '22023';
    END IF;
    registration_host := coalesce(registration_host, callback_host);
  END LOOP;

  -- Scope the quota to the primary callback host so one host cannot exhaust a global pool.
  PERFORM pg_advisory_xact_lock(hashtextextended('gigdock.oauth.register:' || registration_host, 0));
  IF (SELECT count(*) FROM public.oauth_clients
      WHERE created_at > now() - interval '1 hour'
        AND platform.oauth_redirect_host(redirect_uris[1]) = registration_host) >= 100 THEN
    RAISE EXCEPTION 'rate_limited' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.oauth_clients (client_name, redirect_uris)
  VALUES (client_label, p_redirect_uris)
  RETURNING client_id INTO registration_id;
  RETURN jsonb_build_object('client_id', registration_id, 'client_name', client_label,
                            'redirect_uris', to_jsonb(p_redirect_uris));
END
$$;

CREATE OR REPLACE FUNCTION public.load_community_ranges()
 RETURNS TABLE(low_per_day numeric, high_per_day numeric, low_per_gig numeric, high_per_gig numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  WITH user_earnings AS (
    SELECT
      g.user_id,
      SUM(
        CASE
          WHEN g.pay_type::text = 'flatRate' THEN
            COALESCE(g.pay_flat_rate, 0)
          ELSE
            (
              SELECT COALESCE(SUM(
                public.calc_gig_date_gross_earned(
                  g.pay_type::text,
                  gd.hours_total,
                  g.pay_minimum_amount,
                  g.pay_minimum_hours,
                  g.pay_hourly_rate,
                  g.pay_flat_rate,
                  g.ot_starts_after_hours,
                  g.ot_multiplier,
                  0
                )
              ), 0)
              FROM public.gig_dates gd
              WHERE gd.gig_id = g.id
                AND gd.status_for_day = 'worked' AND gd.deleted_at IS NULL
            )
        END
      ) as total_earned,
      (
        SELECT COUNT(*)
        FROM public.gig_dates gd
        WHERE gd.user_id = g.user_id
          AND gd.status_for_day = 'worked' AND gd.deleted_at IS NULL
      ) as days_worked,
      COUNT(*) FILTER (
        WHERE
          (g.pay_type::text = 'flatRate' AND g.pay_flat_rate > 0)
          OR (g.pay_type::text != 'flatRate' AND (
            g.pay_hourly_rate > 0 OR g.pay_minimum_amount > 0
          ))
      ) as gigs_with_earnings
    FROM public.gigs g
    WHERE g.active = true
      AND g.deleted_at IS NULL
      AND g.is_unpaid = false
      AND g.user_id NOT IN (
        'a1609702-e82f-44d5-a3d5-70e7377d9d9b',
        '77fd3658-36b8-408c-8c59-ca51ae7f867a',
        '0434926d-25b7-4bd2-b5e2-0134fd381e7c'
      )
    GROUP BY g.user_id
    HAVING
      COUNT(*) >= 2
      AND (
        SELECT COUNT(*)
        FROM public.gig_dates gd
        WHERE gd.user_id = g.user_id
          AND gd.status_for_day = 'worked' AND gd.deleted_at IS NULL
      ) >= 3
  ),

  user_averages AS (
    SELECT
      CASE
        WHEN days_worked > 0 THEN total_earned / days_worked
        ELSE NULL
      END as user_avg_per_day,
      CASE
        WHEN gigs_with_earnings > 0 THEN total_earned / gigs_with_earnings
        ELSE NULL
      END as user_avg_per_gig
    FROM user_earnings
  ),

  valid_sample AS (
    SELECT
      COUNT(*) as sample_size,
      PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY user_avg_per_day) as p25_per_day,
      PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY user_avg_per_day) as p75_per_day,
      PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY user_avg_per_gig) as p25_per_gig,
      PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY user_avg_per_gig) as p75_per_gig
    FROM user_averages
    WHERE user_avg_per_day IS NOT NULL
      AND user_avg_per_gig IS NOT NULL
  )

  SELECT
    CASE
      WHEN (SELECT sample_size FROM valid_sample) >= 20
      THEN ROUND((SELECT p25_per_day FROM valid_sample)::numeric / 50) * 50
      ELSE NULL
    END as low_per_day,

    CASE
      WHEN (SELECT sample_size FROM valid_sample) >= 20
      THEN ROUND((SELECT p75_per_day FROM valid_sample)::numeric / 50) * 50
      ELSE NULL
    END as high_per_day,

    CASE
      WHEN (SELECT sample_size FROM valid_sample) >= 20
      THEN ROUND((SELECT p25_per_gig FROM valid_sample)::numeric / 50) * 50
      ELSE NULL
    END as low_per_gig,

    CASE
      WHEN (SELECT sample_size FROM valid_sample) >= 20
      THEN ROUND((SELECT p75_per_gig FROM valid_sample)::numeric / 50) * 50
      ELSE NULL
    END as high_per_gig;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.load_community_ranges() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.load_community_ranges() TO authenticated, service_role;
