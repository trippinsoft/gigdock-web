begin;
insert into platform.assistant_usage_access(digest) values(sha256(convert_to('fixture','UTF8'))) on conflict(singleton) do update set digest=excluded.digest;
do $$ declare u uuid := (select id from auth.users where platform.has_pilot_access(id) limit 1); i uuid:=gen_random_uuid(); t jsonb; begin
 perform set_config('request.jwt.claim.sub',u::text,true);
 set local role authenticated;
 begin perform public.platform_meter_assistant('wrong',i); raise exception 'unauthorized'; exception when insufficient_privilege then null; end;
 if not (public.platform_meter_assistant('fixture',i)->>'allowed')::boolean then raise exception 'blocked'; end if;
 if public.platform_meter_assistant('fixture',i,'failed') <> 'true'::jsonb then raise exception 'finalize'; end if;
 t:=public.platform_assistant_append_turn(null,null,'how much did I make this year','Test response');
 if t->>'id' is null then raise exception 'missing thread'; end if;
 t:=public.platform_assistant_append_turn((t->>'id')::uuid,(t#>>'{turns,0,id}')::bigint,'And last year?','Second test response');
 t:=public.platform_assistant_thread((t->>'id')::uuid);
 if jsonb_array_length(t->'turns') is distinct from 2 then raise exception 'missing follow up'; end if;
end $$; reset role; select 'ok' as result; rollback;
