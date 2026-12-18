create table platform.assistant_usage_access (
 singleton boolean primary key default true check(singleton), digest bytea not null
);
revoke all on platform.assistant_usage_access from public, anon, authenticated;
alter table platform.assistant_usage_access enable row level security;

create function public.platform_meter_assistant(p_token text,p_id uuid,p_outcome text default null,p_input integer default null,p_output integer default null,p_cached integer default null,p_cost numeric default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid();
begin
 if u is null or not exists(select from platform.assistant_usage_access where digest=sha256(convert_to(p_token,'UTF8'))) then
   raise insufficient_privilege;
 end if;
 if p_outcome is null then
   return public.platform_begin_ai_usage(p_id,u,'assistant','work_chat','anthropic','claude-haiku-4.5','gigdock');
 end if;
 if not exists(select from platform.ai_usage where id=p_id and user_id=u and experience='assistant' and operation='work_chat') then
   raise insufficient_privilege;
 end if;
 return to_jsonb(public.platform_finish_ai_usage(p_id,p_outcome,p_input,p_output,p_cached,p_cost));
end $$;
revoke all on function public.platform_meter_assistant(text,uuid,text,integer,integer,integer,numeric) from public,anon;
grant execute on function public.platform_meter_assistant(text,uuid,text,integer,integer,integer,numeric) to authenticated;
-- Provision the SHA-256 digest of ASSISTANT_USAGE_TOKEN separately in platform.assistant_usage_access.
