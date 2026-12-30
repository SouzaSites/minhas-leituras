-- Contexto da Comunidade: perguntas e explicações de leitores sobre um livro.
-- Cole TUDO no SQL Editor do Supabase e execute uma vez (depois do clubes.sql).
-- Só cria coisas novas: nada do que já existe é alterado ou apagado. Nenhum arquivo de livro vem para o banco.

create table public.contexto (
  id uuid primary key,
  autor uuid not null,
  autor_nome text not null check (char_length(autor_nome) between 1 and 40),
  avatar text not null default '' check (char_length(avatar) <= 8000 and (avatar = '' or avatar like 'data:image/%')),
  pai uuid references public.contexto (id),   -- sem cascata: ninguém apaga a resposta dos outros
  clube_id uuid references public.clubes (id) on delete cascade, -- vazio = toda a comunidade
  obra text not null check (char_length(obra) between 1 and 200),
  obra_autor text not null default '' check (char_length(obra_autor) <= 80),
  edicao text not null default '' check (char_length(edicao) <= 120),
  edicao_nome text not null default '' check (char_length(edicao_nome) <= 120),
  assunto text not null default 'outro' check (assunto in ('situacao', 'personagem', 'palavra', 'acontecimento', 'outro')),
  pergunta boolean not null default false,
  texto text not null default '' check (char_length(texto) <= 1200), -- cabe uma explicação, não um capítulo
  capitulo_num int check (capitulo_num between 0 and 999),
  pagina int check (pagina between 1 and 100000),
  cap_min int check (cap_min between 0 and 999),  -- até onde é preciso ter lido
  sem_spoiler boolean not null default false,
  apagado boolean not null default false,
  oculto boolean not null default false,          -- escondido depois de três denúncias
  criado timestamptz not null default now(),
  editado timestamptz
);
create index contexto_da_obra_idx on public.contexto (obra, criado);
create index contexto_do_pai_idx on public.contexto (pai);

create table public.contexto_votos (
  post_id uuid not null references public.contexto (id) on delete cascade,
  usuario uuid not null,
  primary key (post_id, usuario)
);

create table public.contexto_denuncias (
  post_id uuid not null references public.contexto (id) on delete cascade,
  usuario uuid not null,
  motivo text not null check (motivo in ('spoiler', 'copia', 'ofensivo', 'outro')),
  criado timestamptz not null default now(),
  primary key (post_id, usuario)
);

create function public.preparar_contexto() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p public.contexto;
begin
  if tg_op = 'INSERT' then
    new.autor := auth.uid();
    new.criado := now(); new.editado := null; new.apagado := false; new.oculto := false;
    if btrim(new.texto) = '' then raise exception 'texto vazio'; end if;
    if new.pai is not null then
      select * into p from public.contexto where id = new.pai and pai is null;
      if p.id is null or (p.clube_id is not null and not public.membro_de(p.clube_id)) then raise exception 'resposta sem conversa'; end if;
      -- a resposta fica no mesmo livro e com o mesmo público da conversa
      new.obra := p.obra; new.obra_autor := p.obra_autor; new.clube_id := p.clube_id; new.pergunta := false; new.assunto := p.assunto;
    end if;
    -- freio contra quem tentar despejar um livro aos pedaços
    if (select count(*) >= 40 or coalesce(sum(char_length(texto)), 0) + char_length(new.texto) > 15000
        from public.contexto where autor = new.autor and criado > now() - interval '1 day') then
      raise exception 'limite do dia';
    end if;
  elsif new.texto is distinct from old.texto and not new.apagado then
    new.editado := now();
  end if;
  return new;
end $$;
create trigger preparar_contexto before insert or update on public.contexto
  for each row execute function public.preparar_contexto();

-- tudo o que há sobre um livro, com a contagem dos votos (sem dizer quem votou)
create function public.contexto_do_livro(p_obra text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(c) || jsonb_build_object(
      'votos', (select count(*) from public.contexto_votos v where v.post_id = c.id),
      'votei', exists (select 1 from public.contexto_votos v where v.post_id = c.id and v.usuario = auth.uid()),
      'denunciei', exists (select 1 from public.contexto_denuncias d where d.post_id = c.id and d.usuario = auth.uid())
    ) order by c.criado), '[]'::jsonb)
  from public.contexto c
  where auth.uid() is not null and c.obra = p_obra
    and (c.clube_id is null or public.membro_de(c.clube_id))
    and (not c.oculto or c.autor = auth.uid())
$$;

-- respostas que os outros deram ao que eu escrevi
create function public.contexto_respostas() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select r.pai, r.obra, r.criado
    from public.contexto r join public.contexto m on m.id = r.pai
    where m.autor = auth.uid() and r.autor <> auth.uid() and not r.apagado and not r.oculto
      and (r.clube_id is null or public.membro_de(r.clube_id))
      and r.criado > now() - interval '90 days'
    order by r.criado desc limit 100) x
$$;

create function public.contexto_denunciar(p_post uuid, p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.contexto;
begin
  select * into c from public.contexto where id = p_post;
  if auth.uid() is null or c.id is null or (c.clube_id is not null and not public.membro_de(c.clube_id)) then raise exception 'sem acesso'; end if;
  insert into public.contexto_denuncias (post_id, usuario, motivo) values (p_post, auth.uid(), p_motivo) on conflict do nothing;
  if (select count(*) >= 3 from public.contexto_denuncias where post_id = p_post) then
    update public.contexto set oculto = true where id = p_post;
  end if;
end $$;

alter table public.contexto enable row level security;
alter table public.contexto_votos enable row level security;
alter table public.contexto_denuncias enable row level security;

revoke all on public.contexto, public.contexto_votos, public.contexto_denuncias from anon, authenticated;
grant select, insert, delete on public.contexto to authenticated;
grant update (texto, capitulo_num, pagina, cap_min, sem_spoiler, apagado) on public.contexto to authenticated;
grant select, insert, delete on public.contexto_votos to authenticated;

create policy "ler o publico e o do meu clube" on public.contexto for select to authenticated
  using ((clube_id is null or public.membro_de(clube_id)) and (not oculto or autor = (select auth.uid())));
create policy "escrever" on public.contexto for insert to authenticated
  with check (autor = (select auth.uid()) and (clube_id is null or public.membro_de(clube_id)));
create policy "editar o meu" on public.contexto for update to authenticated
  using (autor = (select auth.uid())) with check (autor = (select auth.uid()));
create policy "apagar o meu" on public.contexto for delete to authenticated using (autor = (select auth.uid()));

create policy "ver meus votos" on public.contexto_votos for select to authenticated using (usuario = (select auth.uid()));
-- voto só no que se pode ver, e nunca no próprio
create policy "votar" on public.contexto_votos for insert to authenticated with check (
  usuario = (select auth.uid()) and exists (select 1 from public.contexto c where c.id = post_id and c.autor <> (select auth.uid())));
create policy "tirar voto" on public.contexto_votos for delete to authenticated using (usuario = (select auth.uid()));

revoke execute on function public.contexto_do_livro(text), public.contexto_respostas(),
  public.contexto_denunciar(uuid, text), public.preparar_contexto() from public, anon;
grant execute on function public.contexto_do_livro(text), public.contexto_respostas(),
  public.contexto_denunciar(uuid, text) to authenticated;

-- Para ver as denúncias (só quem entra no Supabase), rode quando quiser:
--   select d.motivo, d.criado, c.autor_nome, c.texto, c.id from public.contexto_denuncias d join public.contexto c on c.id = d.post_id order by d.criado desc;
-- Para apagar um texto denunciado:  delete from public.contexto where id = 'cole-o-id-aqui';
