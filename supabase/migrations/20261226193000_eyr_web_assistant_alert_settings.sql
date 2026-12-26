alter table public.web_assistant_staff add column receives_alerts boolean not null default false;

insert into public.web_assistant_staff(user_id,can_edit_info,receives_alerts)
select p.id,upper(p.role::text)='ADMIN',true
from public.profiles p join public.organizations o on o.id=p.organization_id
where o.name='E&R Vehicle Import' and p.active
  and p.full_name in ('Edgar Barrientos','Ronaldo Barrientos','Alexis Antonio Hernandez Najera')
on conflict(user_id) do update set receives_alerts=true;

create function public.web_assistant_alert_settings(p_user uuid default null,p_enabled boolean default null)
returns table(user_id uuid,full_name text,receives_alerts boolean)
language plpgsql security definer set search_path='' as $$
declare office uuid;
begin
  select p.organization_id into office from public.profiles p
  join public.organizations o on o.id=p.organization_id
  join public.web_assistant_staff s on s.user_id=p.id
  where p.id=auth.uid() and p.active and o.active and o.name='E&R Vehicle Import'
    and upper(p.role::text)='ADMIN' and s.can_edit_info;
  if office is null then raise exception 'Acceso denegado' using errcode='42501'; end if;

  if p_user is not null then
    if p_enabled is null or not exists (
      select 1 from public.profiles p
      where p.id=p_user and p.organization_id=office and p.active
        and upper(p.role::text) in ('ADMIN','OPERADOR')
    ) then raise exception 'El usuario no es elegible para recibir avisos.'; end if;
    if p_enabled then
      insert into public.web_assistant_staff(user_id,receives_alerts)
        values(p_user,true)
        on conflict on constraint web_assistant_staff_pkey do update set receives_alerts=true;
    else
      update public.web_assistant_staff set receives_alerts=false
      where web_assistant_staff.user_id=p_user;
    end if;
  end if;

  return query select p.id,p.full_name::text,s.receives_alerts is true
  from public.profiles p left join public.web_assistant_staff s on s.user_id=p.id
  where p.organization_id=office and p.active and upper(p.role::text) in ('ADMIN','OPERADOR')
  order by p.full_name,p.id;
end $$;
revoke all on function public.web_assistant_alert_settings(uuid,boolean) from public,anon;
grant execute on function public.web_assistant_alert_settings(uuid,boolean) to authenticated;

create function public.web_assistant_alert_devices()
returns table(fcm_token text)
language sql stable security definer set search_path='' as $$
  select distinct d.fcm_token::text from public.web_assistant_staff s
  join public.profiles p on p.id=s.user_id and p.active and upper(p.role::text) in ('ADMIN','OPERADOR')
  join public.organizations o on o.id=p.organization_id and o.active and o.name='E&R Vehicle Import'
  join public.notification_devices d on d.user_id=p.id and d.organization_id=o.id and d.active
  where s.receives_alerts and nullif(d.fcm_token,'') is not null;
$$;
revoke all on function public.web_assistant_alert_devices() from public,anon,authenticated;
grant execute on function public.web_assistant_alert_devices() to service_role;
