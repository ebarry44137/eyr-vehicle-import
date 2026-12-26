create table public.web_assistant_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  can_edit_info boolean not null default false
);
create table public.web_assistant_info (
  id boolean primary key default true check (id),
  content text not null check (length(trim(content)) between 1 and 12000)
);
insert into public.web_assistant_info(content) values ($info$EMPRESA: EyR Solutions, agencia aduanal y servicios logísticos.
Oficina: 9 calle, 1 avenida, Puerto Barrios, Izabal, Guatemala.
WhatsApp: +502 5528-9158. Web: eyrsolutionsgt.com. Instagram: @eyrsolutions.gt. Facebook: EyR Solutions.
Horario (Guatemala): lunes a viernes 8:00-12:00 y 14:00-18:00; sábados 8:00-12:00.

SERVICIOS: importación y aduana de automóviles, pickups, camionetas y motos (motos sujetas a revisión); despacho de vehículos enviados por otros embarcadores (previa evaluación); envío marítimo Baltimore a Santo Tomás de Castilla; grúas y transporte en USA (cotización); maquinaria, contenedores, mercancía general y carga consolidada (según evaluación); puerta a puerta según cotización; digitación de DUCA para terceros; asesoría; plataforma de seguimiento por expediente con documentos y fotos cuando estén disponibles. Terrestre: solo asesoría, no despacho directo en frontera.

LOGÍSTICA: yarda de recepción en 1031 68TH ST, Rosedale, MD 21237. Coordinar y confirmar la recepción antes de llevar el vehículo. Tránsito marítimo aproximado: 21 días, no incluye recepción, espera de salida ni gestión aduanal; no es fecha garantizada. Entrega en puerto o traslado en tacuacina según destino, con costo y punto por confirmar.

TARIFAS Y PAGOS: asesoría personalizada US$25, descontables del servicio si contrata. La orientación general no tiene costo. Fletes, aduana, transporte y demás servicios: los cotiza un asesor. Único medio de pago: transferencia a cuentas autorizadas; las instrucciones las da el equipo. Un comprobante recibido no es un pago confirmado.

PREGUNTAS FRECUENTES:
- Sin factura: no significa que no se pueda importar; hay que evaluar documentos y método de valoración.
- Carro chocado: no necesariamente paga menos; depende de la valoración aplicable.$info$);
create table public.web_assistant_chats (
  id uuid primary key,
  created_at timestamptz not null default now(),
  source text not null check (source in ('web','whatsapp')),
  messages jsonb not null default '[]',
  details jsonb not null default '{}',
  summary text not null default '',
  name text,
  phone text,
  vin text,
  consent_at timestamptz,
  status text not null default 'nueva' check(status in ('nueva','contactada','cotizada','ganada','descartada')),
  assigned_to uuid references public.web_assistant_staff(user_id) on delete set null,
  lease uuid,
  lease_until timestamptz
);
create table public.web_assistant_limits (
  day date not null,
  bucket text not null,
  usage int not null default 1,
  primary key(day,bucket)
);
alter table public.web_assistant_staff enable row level security;
alter table public.web_assistant_info enable row level security;
alter table public.web_assistant_chats enable row level security;
alter table public.web_assistant_limits enable row level security;

revoke all on public.web_assistant_staff,public.web_assistant_info,public.web_assistant_chats,public.web_assistant_limits from anon, authenticated;
grant select, insert, update, delete on public.web_assistant_staff,public.web_assistant_info,public.web_assistant_chats,public.web_assistant_limits to service_role;
grant select on public.web_assistant_staff,public.web_assistant_info,public.web_assistant_chats to authenticated;
grant update (status,assigned_to) on public.web_assistant_chats to authenticated;
grant update (content) on public.web_assistant_info to authenticated;

create policy own_web_assistant_access on public.web_assistant_staff for select to authenticated using (user_id=auth.uid());
create policy read_web_assistant_chats on public.web_assistant_chats for select to authenticated
using (exists (select 1 from public.web_assistant_staff where user_id=auth.uid()));
create policy update_web_assistant_chats on public.web_assistant_chats for update to authenticated
using (exists (select 1 from public.web_assistant_staff where user_id=auth.uid()))
with check (exists (select 1 from public.web_assistant_staff where user_id=auth.uid()));
create policy read_web_assistant_info on public.web_assistant_info for select to authenticated
using (exists (select 1 from public.web_assistant_staff where user_id=auth.uid()));
create policy update_web_assistant_info on public.web_assistant_info for update to authenticated
using (exists (select 1 from public.web_assistant_staff where user_id=auth.uid() and can_edit_info))
with check (exists (select 1 from public.web_assistant_staff where user_id=auth.uid() and can_edit_info));

create function public.web_assistant_begin(p_id uuid,p_ip text,p_source text,p_lease uuid,p_message text)
returns public.web_assistant_chats language plpgsql set search_path='' as $$
declare d date := timezone('America/Guatemala',now())::date; n integer; c public.web_assistant_chats;
begin
  insert into public.web_assistant_limits(day,bucket) values(d,'global')
  on conflict(day,bucket) do update set usage=public.web_assistant_limits.usage+1 returning usage into n;
  if n>2000 then raise exception 'Límite diario del asistente alcanzado.'; end if;
  insert into public.web_assistant_limits(day,bucket) values(d,p_ip)
  on conflict(day,bucket) do update set usage=public.web_assistant_limits.usage+1 returning usage into n;
  if n>70 then raise exception 'Límite diario del visitante alcanzado.'; end if;
  insert into public.web_assistant_chats(id,source) values(p_id,p_source) on conflict(id) do nothing;
  update public.web_assistant_chats set lease=p_lease, lease_until=now()+interval '60 seconds',
    messages=messages || jsonb_build_array(jsonb_build_object('role','user','content',p_message,'at',now()))
  where id=p_id and (lease_until is null or lease_until < now())
    and jsonb_array_length(messages)<40 and consent_at is null returning * into c;
  if c.id is null then raise exception 'La conversación está ocupada, completada o llegó a su límite.'; end if;
  return c;
end $$;
revoke all on function public.web_assistant_begin(uuid,text,text,uuid,text) from public, anon, authenticated;
grant execute on function public.web_assistant_begin(uuid,text,text,uuid,text) to service_role;

create function public.web_assistant_month_metrics()
returns jsonb language sql stable security invoker set search_path='' as $$
  with cutoff as (
    select date_trunc('month',timezone('America/Guatemala',now())) at time zone 'America/Guatemala' as starts
  )
  select jsonb_build_object(
    'chats', (select count(*) from public.web_assistant_chats,cutoff where created_at>=starts),
    'contacts', (select count(*) from public.web_assistant_chats,cutoff where consent_at>=starts),
    'client', (select count(*) from public.web_assistant_chats c cross join lateral jsonb_array_elements(c.messages) m,cutoff where m->>'role'='user' and coalesce((m->>'at')::timestamptz,c.created_at)>=starts),
    'assistant', (select count(*) from public.web_assistant_chats c cross join lateral jsonb_array_elements(c.messages) m,cutoff where m->>'role'='assistant' and coalesce((m->>'at')::timestamptz,c.created_at)>=starts)
  );
$$;
revoke all on function public.web_assistant_month_metrics() from public, anon;
grant execute on function public.web_assistant_month_metrics() to authenticated;
