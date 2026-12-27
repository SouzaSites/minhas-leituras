-- Clubes de leitura e comentários por trecho.
-- Cole TUDO no SQL Editor do Supabase e execute uma vez (depois do supabase.sql).
-- Nenhum arquivo de livro vem para o banco: só comentários e a referência da posição.

create table public.clubes (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 1 and 60),
  dono uuid not null references auth.users (id) on delete cascade,
  codigo text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  livro_titulo text not null check (char_length(livro_titulo) between 1 and 200),
  livro_autor text not null default '' check (char_length(livro_autor) <= 200),
  livro_isbn text not null default '' check (char_length(livro_isbn) <= 20),
  criado timestamptz not null default now()
);

create table public.membros (
  clube_id uuid not null references public.clubes (id) on delete cascade,
  usuario uuid not null references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 40),
  avatar text not null default '' check (char_length(avatar) <= 40000 and (avatar = '' or avatar like 'data:image/%')),
  entrou timestamptz not null default now(),
  primary key (clube_id, usuario)
);

create table public.comentarios (
  id uuid primary key,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  autor uuid not null,
  autor_nome text not null default '',
  pai uuid references public.comentarios (id),   -- sem cascata: ninguém apaga a resposta dos outros
  para text not null default '' check (char_length(para) <= 40),
  texto text not null default '' check (char_length(texto) <= 2000),
  capitulo text not null default '' check (char_length(capitulo) <= 80),
  capitulo_num int check (capitulo_num between 0 and 100000),
  pagina int check (pagina between 1 and 100000),
  pct real check (pct between 0 and 1),
  pos jsonb check (pg_column_size(pos) <= 6000),  -- onde fica no arquivo (nunca o texto do livro)
  spoiler boolean not null default false,
  spoiler_ref jsonb check (pg_column_size(spoiler_ref) <= 1000),
  cor text not null default '' check (cor in ('', 'dourado', 'azul', 'verde', 'roxo', 'rosa')),
  sinalizado boolean not null default false,
  apagado boolean not null default false,
  criado timestamptz not null default now(),
  editado timestamptz
);
create index comentarios_do_clube on public.comentarios (clube_id, criado);

create table public.reacoes (
  comentario_id uuid not null references public.comentarios (id) on delete cascade,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  usuario uuid not null,
  tipo text not null check (tipo in ('gostei', 'concordo', 'interessante')),
  primary key (comentario_id, usuario, tipo)
);

create table public.sinalizacoes (
  comentario_id uuid not null references public.comentarios (id) on delete cascade,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  usuario uuid not null,
  criado timestamptz not null default now(),
  primary key (comentario_id, usuario)
);

-- ---------- quem é do clube ----------
create function public.membro_de(c uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.membros m where m.clube_id = c and m.usuario = auth.uid()) $$;

create function public.dono_de(c uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.clubes k where k.id = c and k.dono = auth.uid()) $$;

-- ---------- o que o banco preenche sozinho (ninguém assina com o nome de outro) ----------
create function public.preparar_comentario() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.autor := auth.uid();
    select m.nome into new.autor_nome from public.membros m where m.clube_id = new.clube_id and m.usuario = new.autor;
    new.autor_nome := coalesce(new.autor_nome, '');
    new.criado := now(); new.editado := null; new.sinalizado := false; new.apagado := false;
    if new.pai is not null and not exists (
      select 1 from public.comentarios p where p.id = new.pai and p.clube_id = new.clube_id and p.pai is null) then
      raise exception 'resposta sem conversa';
    end if;
    if new.texto = '' and new.cor = '' then raise exception 'comentario vazio'; end if;
  elsif new.texto is distinct from old.texto and not new.apagado then
    new.editado := now();
  end if;
  return new;
end $$;
create trigger preparar_comentario before insert or update on public.comentarios
  for each row execute function public.preparar_comentario();

-- ---------- criar, entrar e moderar ----------
create function public.criar_clube(p_nome text, p_titulo text, p_autor text, p_isbn text, p_meu_nome text, p_avatar text)
returns public.clubes language plpgsql security definer set search_path = '' as $$
declare k public.clubes;
begin
  if auth.uid() is null then raise exception 'sem conta'; end if;
  insert into public.clubes (nome, dono, livro_titulo, livro_autor, livro_isbn)
    values (p_nome, auth.uid(), p_titulo, coalesce(p_autor, ''), coalesce(p_isbn, '')) returning * into k;
  insert into public.membros (clube_id, usuario, nome, avatar) values (k.id, auth.uid(), p_meu_nome, coalesce(p_avatar, ''));
  return k;
end $$;

create function public.entrar_no_clube(p_codigo text, p_nome text, p_avatar text)
returns public.clubes language plpgsql security definer set search_path = '' as $$
declare k public.clubes;
begin
  if auth.uid() is null then raise exception 'sem conta'; end if;
  select * into k from public.clubes where codigo = upper(trim(p_codigo));
  if k.id is null then raise exception 'convite invalido'; end if;
  insert into public.membros (clube_id, usuario, nome, avatar) values (k.id, auth.uid(), p_nome, coalesce(p_avatar, ''))
    on conflict (clube_id, usuario) do update set nome = excluded.nome, avatar = excluded.avatar;
  return k;
end $$;

create function public.sinalizar_spoiler(p_comentario uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  select clube_id into c from public.comentarios where id = p_comentario;
  if c is null or not public.membro_de(c) then raise exception 'sem acesso'; end if;
  insert into public.sinalizacoes (comentario_id, clube_id, usuario) values (p_comentario, c, auth.uid()) on conflict do nothing;
  update public.comentarios set sinalizado = true where id = p_comentario;
end $$;

create function public.revisar_spoiler(p_comentario uuid, p_confirma boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  select clube_id into c from public.comentarios where id = p_comentario;
  if c is null or not public.dono_de(c) then raise exception 'so o responsavel'; end if;
  update public.comentarios set sinalizado = false, spoiler = spoiler or p_confirma where id = p_comentario;
  delete from public.sinalizacoes where comentario_id = p_comentario;
end $$;

-- ---------- permissões: cada um só vê e faz o que é do seu clube ----------
alter table public.clubes enable row level security;
alter table public.membros enable row level security;
alter table public.comentarios enable row level security;
alter table public.reacoes enable row level security;
alter table public.sinalizacoes enable row level security;

revoke all on public.clubes, public.membros, public.comentarios, public.reacoes, public.sinalizacoes from anon, authenticated;
grant select, delete on public.clubes to authenticated;
grant select, delete on public.membros to authenticated;
grant update (nome, avatar) on public.membros to authenticated;
grant select, insert, delete on public.comentarios to authenticated;
grant update (texto, spoiler, spoiler_ref, capitulo, capitulo_num, pagina, pct, pos, cor, apagado) on public.comentarios to authenticated;
grant select, insert, delete on public.reacoes to authenticated;
grant select on public.sinalizacoes to authenticated;

create policy "ver meus clubes" on public.clubes for select to authenticated using (public.membro_de(id));
create policy "apagar meu clube" on public.clubes for delete to authenticated using (dono = (select auth.uid()));

create policy "ver colegas" on public.membros for select to authenticated using (public.membro_de(clube_id));
create policy "mudar meu nome" on public.membros for update to authenticated
  using (usuario = (select auth.uid())) with check (usuario = (select auth.uid()));
-- sair do clube (o responsável não sai, apaga o clube) ou, sendo responsável, remover alguém
create policy "sair ou remover" on public.membros for delete to authenticated
  using ((usuario = (select auth.uid()) and not public.dono_de(clube_id)) or (usuario <> (select auth.uid()) and public.dono_de(clube_id)));

create policy "ler do clube" on public.comentarios for select to authenticated using (public.membro_de(clube_id));
create policy "comentar no clube" on public.comentarios for insert to authenticated
  with check (autor = (select auth.uid()) and public.membro_de(clube_id));
create policy "editar o proprio" on public.comentarios for update to authenticated
  using (autor = (select auth.uid()) and public.membro_de(clube_id)) with check (autor = (select auth.uid()));
create policy "excluir o proprio" on public.comentarios for delete to authenticated
  using (autor = (select auth.uid()) and public.membro_de(clube_id));

create policy "ver reacoes" on public.reacoes for select to authenticated using (public.membro_de(clube_id));
create policy "reagir" on public.reacoes for insert to authenticated with check (
  usuario = (select auth.uid()) and public.membro_de(clube_id)
  and exists (select 1 from public.comentarios c where c.id = comentario_id and c.clube_id = reacoes.clube_id));
create policy "tirar reacao" on public.reacoes for delete to authenticated using (usuario = (select auth.uid()));

create policy "responsavel revisa" on public.sinalizacoes for select to authenticated
  using (usuario = (select auth.uid()) or public.dono_de(clube_id));

revoke execute on function public.criar_clube(text, text, text, text, text, text), public.entrar_no_clube(text, text, text),
  public.sinalizar_spoiler(uuid), public.revisar_spoiler(uuid, boolean), public.preparar_comentario() from public, anon;
grant execute on function public.criar_clube(text, text, text, text, text, text), public.entrar_no_clube(text, text, text),
  public.sinalizar_spoiler(uuid), public.revisar_spoiler(uuid, boolean) to authenticated;
