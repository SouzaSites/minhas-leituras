-- Perfil de leitor (cole no SQL Editor do Supabase depois do clubes.sql e execute uma vez).
-- "publico" guarda só o que a pessoa escolheu mostrar; o resto nunca sai do aparelho e da conta dela.
create table public.perfis (
  usuario uuid primary key references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 40),
  avatar text not null default '' check (char_length(avatar) <= 60000 and (avatar = '' or avatar like 'data:image/%')),
  publico jsonb not null default '{}' check (octet_length(publico::text) <= 80000),
  atualizado timestamptz not null default now()
);

-- as duas pessoas estão em algum clube juntas?
create or replace function public.colega_de(p_outro uuid)
returns boolean language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.membros a join public.membros b on a.clube_id = b.clube_id
    where a.usuario = auth.uid() and b.usuario = p_outro);
$$;
revoke execute on function public.colega_de(uuid) from public, anon;
grant execute on function public.colega_de(uuid) to authenticated;

alter table public.perfis enable row level security;
revoke all on public.perfis from anon, authenticated;
grant select, insert, delete on public.perfis to authenticated;
grant update (nome, avatar, publico, atualizado) on public.perfis to authenticated;

create policy "ver o meu e o de colegas" on public.perfis for select to authenticated
  using (usuario = (select auth.uid()) or public.colega_de(usuario));
create policy "criar o meu" on public.perfis for insert to authenticated with check (usuario = (select auth.uid()));
create policy "mudar o meu" on public.perfis for update to authenticated
  using (usuario = (select auth.uid())) with check (usuario = (select auth.uid()));
create policy "apagar o meu" on public.perfis for delete to authenticated using (usuario = (select auth.uid()));
