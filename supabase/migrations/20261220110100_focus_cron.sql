-- Requires the focus_dispatch_secret in Vault and matching production Vercel Secret.
create extension if not exists pg_cron;
create extension if not exists pg_net;
create schema if not exists rhytm_private;
revoke all on schema rhytm_private from public,anon,authenticated;
create or replace function rhytm_private.dispatch_focus() returns void language plpgsql security invoker set search_path='' as $$
declare secret text; job record;
begin
 select decrypted_secret into secret from vault.decrypted_secrets where name='rhytm_focus_dispatch_secret' limit 1;
 if secret is null then return; end if;
 for job in
   with due as (select f.user_id,f.id from public.focus_notifications f join public.profiles p on p.telegram_id=f.user_id where p.focus_notifications and f.dispatched_at is null and f.due_at<=now() and f.due_at>=now()-interval '10 minutes' order by f.due_at limit 50 for update of f skip locked)
   update public.focus_notifications f set dispatched_at=now() from due where f.user_id=due.user_id and f.id=due.id returning f.user_id,f.id
 loop
   perform net.http_post(url:='https://rhytm-blue.vercel.app/api/focus-notify',headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||secret),body:=jsonb_build_object('chat_id',job.user_id,'session_id',job.id),timeout_milliseconds:=10000);
 end loop;
 delete from public.focus_notifications where due_at<now()-interval '2 days';
end $$;
revoke all on function rhytm_private.dispatch_focus() from public,anon,authenticated;
select cron.schedule('rhytm-focus-notifications','* * * * *','select rhytm_private.dispatch_focus()');
