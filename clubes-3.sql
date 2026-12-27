-- Capa do clube, escolhida pelo responsável (cole no SQL Editor do Supabase e execute uma vez, depois do clubes.sql).
-- Só acrescenta duas colunas e uma função; nada do que já existe é apagado.
alter table public.clubes add column if not exists capa text not null default ''
  check (capa in ('', 'cor:azul', 'cor:dourado', 'cor:roxo', 'cor:verde', 'cor:vinho', 'cosmico:nebulosa', 'cosmico:terra'));
alter table public.clubes add column if not exists capa_livro text not null default ''
  check (char_length(capa_livro) <= 60000 and (capa_livro = '' or capa_livro like 'https://%' or capa_livro like 'data:image/%'));

create or replace function public.capa_do_clube(p_clube uuid, p_capa text, p_capa_livro text)
returns public.clubes language plpgsql security definer set search_path = '' as $$
declare k public.clubes;
begin
  update public.clubes set capa = p_capa, capa_livro = coalesce(p_capa_livro, capa_livro)
    where id = p_clube and dono = auth.uid() returning * into k;
  if k.id is null then raise exception 'so o responsavel'; end if;
  return k;
end $$;
revoke execute on function public.capa_do_clube(uuid, text, text) from public, anon;
grant execute on function public.capa_do_clube(uuid, text, text) to authenticated;
