create table public.eyr_season (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null
);
insert into public.eyr_season values(true,true);
alter table public.eyr_season enable row level security;
revoke all on public.eyr_season from public, anon, authenticated;
grant select on public.eyr_season to anon, authenticated;
create policy read_season on public.eyr_season for select using(true);
create function public.set_eyr_season(p_enabled boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform public.assert_finance_admin();
  update public.eyr_season set enabled=p_enabled where singleton;
end $$;
revoke all on function public.set_eyr_season(boolean) from public,anon;
grant execute on function public.set_eyr_season(boolean) to authenticated;

create table eyr_finance_private.absorbed_costs (
  request_id uuid primary key, kind text not null, work_id uuid not null, client_id uuid not null,
  amount numeric(14,2) not null check(amount>0), reason text not null,
  actor uuid not null, created_at timestamptz not null default now()
);
create index on eyr_finance_private.absorbed_costs(client_id,work_id);
alter table public.finance_historical_receivables drop constraint finance_historical_receivables_original_amount_gtq_check,
  add constraint finance_historical_receivables_original_amount_gtq_check check(original_amount_gtq>=0);

create function public.absorb_receivable(p_request uuid,p_kind text,p_work uuid,p_client uuid,p_amount numeric,p_expected numeric,p_reason text)
returns void language plpgsql security definer set search_path='' as $$
declare billed numeric; paid numeric; previous eyr_finance_private.absorbed_costs;
begin
  perform public.assert_finance_admin();
  if p_request is null or p_amount is null or p_amount<=0 or p_amount<>round(p_amount,2) or p_amount::text in ('NaN','Infinity')
    or nullif(trim(p_reason),'') is null or length(p_reason)>500 then raise exception 'Revisá el monto y el motivo.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
  select * into previous from eyr_finance_private.absorbed_costs where request_id=p_request;
  if found then
    if (previous.kind,previous.work_id,previous.client_id,previous.amount,previous.reason,previous.actor)
      is distinct from (p_kind,p_work,p_client,p_amount,trim(p_reason),auth.uid()) then raise exception 'Solicitud diferente ya registrada.'; end if;
    return;
  end if;
  if p_kind='DECLARATION' then
    select charge_gtq into billed from public.declaration_services
      where id=p_work and coalesce(billing_client_id,client_id)=p_client and status<>'ANULADA' for update;
    select coalesce(sum(amount_gtq),0) into paid from public.declaration_service_payments where declaration_service_id=p_work;
  elsif p_kind='CUSTOMS_CASE' then
    select f.client_charge_gtq into billed from public.customs_case_finance f join public.customs_cases c on c.id=f.customs_case_id
      where c.id=p_work and c.client_id=p_client for update of c,f;
    select coalesce(sum(amount_gtq),0) into paid from public.finance_case_payments where customs_case_id=p_work;
  elsif p_kind='HISTORICAL' then
    select original_amount_gtq,paid_gtq into billed,paid from public.finance_historical_receivables
      where id=p_work and client_id=p_client and voided_at is null for update;
  end if;
  if billed is null or billed-paid is distinct from p_expected or p_amount>billed-paid then
    raise exception 'El saldo cambió. Actualizá la cuenta antes de confirmar.'; end if;
  if p_kind='DECLARATION' then
    update public.declaration_services set charge_gtq=billed-p_amount where id=p_work;
  elsif p_kind='CUSTOMS_CASE' then
    update public.customs_case_finance set client_charge_gtq=billed-p_amount where customs_case_id=p_work;
  else
    update public.finance_historical_receivables set original_amount_gtq=billed-p_amount where id=p_work;
  end if;
  insert into eyr_finance_private.absorbed_costs(request_id,kind,work_id,client_id,amount,reason,actor)
  values(p_request,p_kind,p_work,p_client,p_amount,trim(p_reason),auth.uid());
end $$;
create function public.receivable_absorptions(p_client uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare allowed boolean; entries jsonb;
begin
  select exists(select 1 from public.profiles where id=auth.uid() and active and role::text='ADMIN') into allowed;
  if allowed then
    select jsonb_agg(to_jsonb(a) order by a.created_at) into entries from eyr_finance_private.absorbed_costs a where a.client_id=p_client;
  end if;
  return jsonb_build_object('allowed',allowed,'rows',coalesce(entries,'[]'::jsonb));
end $$;
revoke all on function public.absorb_receivable(uuid,text,uuid,uuid,numeric,numeric,text), public.receivable_absorptions(uuid) from public,anon;
grant execute on function public.absorb_receivable(uuid,text,uuid,uuid,numeric,numeric,text), public.receivable_absorptions(uuid) to authenticated;

drop trigger trg_sync_customs_bank_paid_costs_v3991814 on public.customs_case_finance;
create trigger trg_sync_customs_bank_paid_costs_v3991814 after insert or update of
  corroboration_cost_gtq, document_collection_cost_gtq, customs_case_id, organization_id, created_at
  on public.customs_case_finance for each row execute function public.sync_customs_bank_paid_costs_v3991814();
