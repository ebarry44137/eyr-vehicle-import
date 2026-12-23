create table public.office_fixed_costs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default public.current_organization_id_v3821() references public.organizations(id),
  concept text not null check (length(trim(concept)) between 1 and 120),
  due_day smallint not null check (due_day between 1 and 31),
  amount_gtq numeric(12,2) check (amount_gtq > 0),
  active boolean not null default true
);

create function public.can_manage_office_fixed_costs(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p join public.organizations o on o.id=p.organization_id
    where p.id=auth.uid() and p.organization_id=p_org and p.active and o.active and upper(p.role::text)='ADMIN'
  );
$$;
revoke all on function public.can_manage_office_fixed_costs(uuid) from public, anon;
grant execute on function public.can_manage_office_fixed_costs(uuid) to authenticated;

alter table public.office_fixed_costs enable row level security;
revoke all on public.office_fixed_costs from public, anon, authenticated;
grant select, insert, update on public.office_fixed_costs to authenticated;
create policy manage_office_fixed_costs on public.office_fixed_costs for all to authenticated
  using (public.can_manage_office_fixed_costs(organization_id))
  with check (public.can_manage_office_fixed_costs(organization_id));

alter table public.internal_notifications add column fixed_cost_org uuid references public.organizations(id);
create policy finance_reminder_scope on public.internal_notifications as restrictive
  for select to authenticated using (
    notification_type <> 'OFFICE_FIXED_COST_DUE' or public.can_manage_office_fixed_costs(fixed_cost_org)
  );

create or replace function public.admin_list_internal_notifications(p_limit integer default 25)
returns table(id uuid, notification_type text, title text, body text, customs_case_id uuid, created_at timestamptz, is_read boolean)
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_internal_user();
  return query select n.id,n.notification_type,n.title,n.body,n.customs_case_id,n.created_at,
    exists(select 1 from public.internal_notification_reads rd where rd.notification_id=n.id and rd.user_id=auth.uid())
  from public.internal_notifications n
  where (n.notification_type<>'CUSTOMS_DAILY_STATUS' or exists(select 1 from eyr_customs_daily.reports r
    where r.id=n.id and r.org=public.current_organization_id_v3821() and auth.uid()=any(r.recipients)))
    and (n.notification_type <> 'OFFICE_FIXED_COST_DUE' or public.can_manage_office_fixed_costs(n.fixed_cost_org))
  order by n.created_at desc limit greatest(1,least(coalesce(p_limit,25),100));
end $$;

create table eyr_finance_private.fixed_cost_occurrences (
  cost_id uuid not null references public.office_fixed_costs(id),
  month_start date not null,
  notification_id uuid not null default gen_random_uuid(),
  primary key (cost_id, month_start)
);

create table eyr_finance_private.fixed_cost_push (
  notification_id uuid not null references public.internal_notifications(id) on delete cascade,
  device_id uuid not null references public.notification_devices(id) on delete cascade,
  attempts integer not null default 0,
  lease_until timestamptz not null default now(),
  done boolean not null default false,
  primary key(notification_id, device_id)
);

create extension if not exists pg_cron;
create extension if not exists pg_net;
select vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'eyr_fixed_cost_scheduler');

create function public.claim_office_fixed_cost_push(p_secret text)
returns table(notification_id uuid, device_id uuid, fcm_token text, title text, body text, attempts integer)
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name='eyr_fixed_cost_scheduler' and decrypted_secret=p_secret) then
    raise exception 'Scheduler authentication failed' using errcode='42501';
  end if;
  return query with batch as (
    select q.notification_id, q.device_id
    from eyr_finance_private.fixed_cost_push q
    join public.internal_notifications n on n.id=q.notification_id
    join public.notification_devices d on d.id=q.device_id and d.organization_id=n.fixed_cost_org and d.active
    join public.profiles p on p.id=d.user_id and p.organization_id=n.fixed_cost_org and p.active and upper(p.role::text)='ADMIN'
    where not q.done and q.attempts<5 and q.lease_until<=now() and n.created_at > now()-interval '1 day'
    order by q.lease_until limit 50 for update of q skip locked
  ), leased as (
    update eyr_finance_private.fixed_cost_push q
    set attempts=q.attempts+1, lease_until=now()+interval '10 minutes'
    from batch b where (q.notification_id,q.device_id)=(b.notification_id,b.device_id)
    returning q.notification_id,q.device_id,q.attempts
  )
  select l.notification_id,l.device_id,d.fcm_token,n.title,n.body,l.attempts
  from leased l join public.notification_devices d on d.id=l.device_id
  join public.internal_notifications n on n.id=l.notification_id;
end $$;

create function public.complete_office_fixed_cost_push(p_notification uuid,p_device uuid,p_attempt integer)
returns void language sql security definer set search_path = '' as $$
  update eyr_finance_private.fixed_cost_push
  set done=true where notification_id=p_notification and device_id=p_device and attempts=p_attempt;
$$;

revoke all on function public.claim_office_fixed_cost_push(text), public.complete_office_fixed_cost_push(uuid,uuid,integer) from public, anon, authenticated;
grant execute on function public.claim_office_fixed_cost_push(text), public.complete_office_fixed_cost_push(uuid,uuid,integer) to service_role;

create function eyr_finance_private.run_office_fixed_cost_reminders()
returns void language plpgsql set search_path = '' as $$
declare
  local_now timestamp := statement_timestamp() at time zone 'America/Guatemala';
  month_start date := date_trunc('month',local_now)::date;
  last_day integer := extract(day from month_start + interval '1 month - 1 day')::integer;
begin
  if local_now::time >= time '08:00' then
    with due as (
      insert into eyr_finance_private.fixed_cost_occurrences(cost_id,month_start)
      select c.id,month_start from public.office_fixed_costs c
      join public.organizations o on o.id=c.organization_id and o.active
      where c.active and least(c.due_day,last_day)=extract(day from local_now)
      on conflict on constraint fixed_cost_occurrences_pkey do nothing
      returning cost_id,notification_id
    ), notices as (
      insert into public.internal_notifications(id,notification_type,title,body,fixed_cost_org)
      select due.notification_id,'OFFICE_FIXED_COST_DUE','Pago fijo vence hoy',
        c.concept || case when c.amount_gtq is null then '' else ' · Q ' || to_char(c.amount_gtq,'FM999,999,999,990.00') end,
        c.organization_id
      from due join public.office_fixed_costs c on c.id=due.cost_id
      returning id,fixed_cost_org
    )
    insert into eyr_finance_private.fixed_cost_push(notification_id,device_id)
    select n.id,d.id from notices n
    join public.profiles p on p.organization_id=n.fixed_cost_org and p.active and upper(p.role::text)='ADMIN'
    join public.notification_devices d on d.user_id=p.id and d.organization_id=n.fixed_cost_org and d.active;
  end if;

  if exists (
    select 1 from eyr_finance_private.fixed_cost_push q
    join public.internal_notifications n on n.id=q.notification_id
    where not q.done and q.attempts<5 and q.lease_until<=now() and n.created_at > now()-interval '1 day'
  ) then
    perform net.http_post(
      url := 'https://jbrgbqlyohlnwdnwhort.supabase.co/functions/v1/office-fixed-cost-push',
      headers := jsonb_build_object('Content-Type','application/json','x-eyr-scheduler',
        (select decrypted_secret from vault.decrypted_secrets where name='eyr_fixed_cost_scheduler')),
      timeout_milliseconds := 30000
    );
  end if;
end $$;
revoke all on function eyr_finance_private.run_office_fixed_cost_reminders() from public, anon, authenticated;

select cron.schedule('eyr-office-fixed-cost-reminders','*/15 * * * *',
  'select eyr_finance_private.run_office_fixed_cost_reminders()');
