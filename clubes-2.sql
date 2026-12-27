-- Trocar o código do convite (cole no SQL Editor do Supabase depois do clubes.sql e execute uma vez).
create or replace function public.trocar_codigo(p_clube uuid)
returns public.clubes language plpgsql security definer set search_path = '' as $$
declare k public.clubes;
begin
  update public.clubes set codigo = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
    where id = p_clube and dono = auth.uid() returning * into k;
  if k.id is null then raise exception 'so o responsavel'; end if;
  return k;
end $$;
revoke execute on function public.trocar_codigo(uuid) from public, anon;
grant execute on function public.trocar_codigo(uuid) to authenticated;
