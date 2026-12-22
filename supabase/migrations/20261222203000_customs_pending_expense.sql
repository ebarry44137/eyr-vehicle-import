-- A pending supplier payment is a customer charge without a cash movement.
alter table eyr_finance_private.case_disbursements
 drop constraint case_disbursements_source_check,
 drop constraint case_disbursements_check,
 add constraint case_disbursements_source_check check (source in ('BANK','CASH','DIRECT','PENDING')),
 add constraint case_disbursements_check check ((source in ('DIRECT','PENDING'))=(expense_id is null));

create or replace function public.customs_register_expense(p_case uuid,p_request uuid,p_date date,p_concept text,
 p_payee text,p_amount numeric,p_source text,p_existing uuid default null,p_receipt text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare org uuid:=eyr_finance_private.expense_case_org(p_case);
 ledger_id uuid; existing eyr_finance_private.case_disbursements%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select * into existing from eyr_finance_private.case_disbursements where id=p_request;
 if found then
  if (existing.case_id,existing.created_by,existing.spent_on,existing.concept,existing.beneficiary,existing.amount,existing.source)
   is distinct from (p_case,auth.uid(),p_date,trim(p_concept),trim(p_payee),p_amount,p_source)
   then raise exception 'El registro cambió. Actualizá antes de volver a guardar.'; end if;
  return existing.id;
 end if;
 if p_date>(now() at time zone 'America/Guatemala')::date or round(p_amount,2)<>p_amount then raise exception 'Revisá la fecha y el monto.'; end if;
 if p_receipt is not null and (length(p_receipt)>2800000 or p_receipt !~ '^data:image/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$') then raise exception 'Comprobante inválido.'; end if;
 if p_source='PENDING' and p_existing is not null then
  raise exception 'Un gasto pendiente no puede vincularse a una salida de Finanzas.';
 end if;
 if p_existing is not null then
  select e.id into ledger_id from public.finance_expenses e where e.id=p_existing and e.organization_id=org
    and e.amount_gtq=p_amount and e.money_account=p_source and e.expense_date=p_date for update;
  if ledger_id is null then raise exception 'El movimiento ya no coincide con el gasto.'; end if;
 elsif p_source in ('BANK','CASH') then ledger_id:=gen_random_uuid();
 end if;
 insert into eyr_finance_private.case_disbursements(id,case_id,org_id,created_by,spent_on,concept,beneficiary,amount,source,expense_id,receipt)
 values(p_request,p_case,org,auth.uid(),p_date,trim(p_concept),trim(p_payee),p_amount,p_source,ledger_id,p_receipt);
 if p_source in ('BANK','CASH') and p_existing is null then
  insert into public.finance_expenses(id,organization_id,created_by,expense_date,category,description,payee,amount_gtq,payment_method,money_account)
  select ledger_id,org,auth.uid(),p_date,'OTROS',concat(c.case_code,' · ',trim(p_concept)),trim(p_payee),p_amount,
   case p_source when 'BANK' then 'Transferencia' else 'Efectivo' end,p_source from public.customs_cases c where c.id=p_case;
 end if;
 if p_source<>'DIRECT' then
  update public.customs_case_finance set client_charge_gtq=coalesce(client_charge_gtq,0)+p_amount,
    reimbursable_gtq=reimbursable_gtq+p_amount where customs_case_id=p_case and organization_id=org;
  if not found then raise exception 'Falta la ficha financiera del expediente.'; end if;
 end if;
 return p_request;
end $$;
