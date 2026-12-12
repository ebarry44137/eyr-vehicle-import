create or replace function public.auto_assign_duca_to_customs_case()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  perform * from public.assign_next_duca_correlative('CUSTOMS_CASE', new.id);

  if not found and exists (
    select 1 from public.organizations o
    where o.id = new.organization_id and o.slug = 'eyr-solutions'
  ) then
    raise exception 'No hay correlativos DUCA disponibles. Registrá un nuevo lote en Correlativos DUCA antes de crear el expediente.';
  end if;

  return new;
end;
$function$;
