// PGLITE=<pasta node_modules> node testes/validacao-contexto.js [pasta-das-fotos]
// Contexto da Comunidade sobre um Postgres de verdade, com contas e livros inventados: nada toca a conta real.
const http = require('http'), crypto = require('crypto'), path = require('path');
const { servir, abrir, pasta, espera } = require('./isolado.js');
const { criarBanco } = require('./banco-de-teste.js');

const P = { Ana: crypto.randomUUID(), Bia: crypto.randomUUID(), Caio: crypto.randomUUID(), Duda: crypto.randomUUID() };
const FOTOS = process.argv[2];
const r = {};
const ok = (nome, v) => { r[nome] = !!v; };

const ligar = (uid, nome, livro) => `
  const pedir = c => window.semRede ? Promise.resolve({ data: null, error: { message: 'Failed to fetch' } })
    : fetch('http://127.0.0.1:8766/', { method: 'POST', body: JSON.stringify({ uid: '${uid}', ...c }) }).then(r => r.json());
  const consulta = q => ({
    select() { q.op = 'select'; return this; }, insert(v) { q.op = 'insert'; q.valores = v; return this; }, update(v) { q.op = 'update'; q.valores = v; return this; }, delete() { q.op = 'delete'; return this; },
    eq(k, v) { (q.filtros ||= []).push([k, v]); return this; }, order(o) { q.ordem = o; return this; }, range(de, ate) { q.de = de; q.ate = ate; return this; },
    maybeSingle: async () => ({ data: null, error: null }), upsert: async () => ({ error: null }),
    then(a, b) { return pedir(q).then(a, b); },
  });
  nuvem = { from: t => consulta({ t }), rpc: (rpc, args) => pedir({ rpc, args }), auth: { signOut: async () => {} } };
  usuario = { id: '${uid}' };
  Object.assign(dados, { dono: '${uid}', perfil: { nome: '${nome}', tipo: 'casual', generos: [] }, livros: [${JSON.stringify(livro)}] });
  window.confirm = () => true;
  salvar(); desenhar(); return 1;`;
const duna = x => ({ id: 'd', titulo: 'Duna', autor: 'Frank Herbert', status: 'lendo', paginas: 680, pagina: 100, adicionado: 1, genero: '', capa: '', ...x });

(async () => {
  const { db, pedir } = await criarBanco(Object.values(P));
  const api = http.createServer((req, res) => {
    let corpo = '';
    res.setHeader('access-control-allow-origin', '*');
    req.on('data', d => corpo += d);
    req.on('end', async () => { const { uid, ...p } = JSON.parse(corpo || '{}'); res.end(JSON.stringify(await pedir(uid, p))); });
  });
  await new Promise(f => api.listen(8766, '127.0.0.1', f));
  const s = await servir();
  const aparelho = async (nome, livro, largura, altura) => {
    const n = await abrir({ perfil: pasta('cx' + nome + Date.now()), largura, altura });
    await n.ir(); await n.rodar(ligar(P[nome], nome, livro)); return n;
  };
  const a = await aparelho('Ana', duna({ capituloAtual: 3 })), b = await aparelho('Bia', duna({ titulo: 'Duna (Crônicas de Duna, #1)', capituloAtual: 12 }), 320, 568);
  const foto = (n, nome) => FOTOS ? n.foto(path.join(FOTOS, nome + '.jpg')) : null;
  const texto = n => n.rodar(`await espera(500); return q('#folha .cx')?.textContent.replace(/\\s+/g, ' ') || ''`);
  const abrirNo = n => n.rodar(`if (folha.open) folha.close(); await Comunidade.abrir('d'); await espera(700); return 1`);
  try {
    await a.rodar(`vista = null; livroAberto = 'd'; aba = 'minha'; desenhar(); await espera(400); return 1`);
    ok('botao_no_livro', await a.rodar(`document.querySelector('#citacao-dia')?.close(); return !!q('#tela [data-cx=abrir]')`));
    await a.rodar(`q('#tela [data-cx=abrir]').scrollIntoView({ block: 'center' }); return 1`); await foto(a, 'cx1-livro');
    await abrirNo(a);
    ok('vazio', (await texto(a)).includes('Ainda não há explicações'));
    await foto(a, 'cx2-vazio');
    await a.rodar(`q('[data-cx=novo][data-v="1"]').click(); await espera(200); q('#cx-form [name=texto]').value = 'Quem é o doutor da família e o que ele faz?'; q('#cx-form [name=assunto]').value = 'personagem'; return 1`);
    await foto(a, 'cx3-pergunta');
    await a.rodar(`q('#cx-form').requestSubmit(); await espera(1500); return 1`);
    ok('perguntou', (await texto(a)).includes('Ainda sem resposta'));

    await abrirNo(b);
    ok('outra_edicao_ve_a_pergunta', (await texto(b)).includes('doutor da família'));
    await b.rodar(`q('.cx-cartao[data-cx=conversa]').click(); await espera(300); q('#cx-form [name=texto]').value = 'É quem cuida da saúde da casa; repare nas conversas dele.'; q('#cx-form').requestSubmit(); await espera(1500); return 1`);
    // uma resposta que só faz sentido mais adiante
    await b.rodar(`q('#cx-form [name=texto]').value = 'Segredo do capítulo dez.'; q('#cx-form [name=cap_min]').value = '10'; q('#cx-form').requestSubmit(); await espera(1500); return 1`);
    ok('respondeu', (await texto(b)).includes('2 respostas'));
    await foto(b, 'cx4-conversa-320');

    await a.rodar(`await Comunidade.avisos(); await espera(400); return 1`);
    ok('aviso_de_resposta', (await a.rodar(`desenhar(); await espera(300); return q('#tela [data-cx=abrir] small').textContent`)).includes('2 respostas novas'));
    await abrirNo(a); await a.rodar(`q('.cx-cartao[data-cx=conversa]').click(); await espera(400); return 1`);
    let t = await texto(a);
    ok('spoiler_escondido', t.includes('cuida da saúde') && !t.includes('capítulo dez') && t.includes('capítulo 10'));
    await foto(a, 'cx5-spoiler');
    await a.rodar(`q('[data-cx=votar]').click(); await espera(1200); return 1`);
    ok('voto', (await texto(a)).includes('Útil · 1'));
    await a.rodar(`q('[data-cx=revelar]').click(); await espera(300); return 1`);
    ok('revelar', (await texto(a)).includes('capítulo dez'));
    ok('aviso_some', await a.rodar(`folha.close(); desenhar(); await espera(300); return !q('#tela [data-cx=abrir].chama')`));

    /* capítulo muda o que aparece */
    await b.rodar(`folha.close(); return 1`);
    await abrirNo(b); await b.rodar(`q('[data-cx=novo][data-v=""]').click(); await espera(200); q('#cx-form [name=texto]').value = 'A virada do capítulo vinte muda tudo.'; q('#cx-form [name=cap_min]').value = '20'; q('#cx-form').requestSubmit(); await espera(1500); return 1`);
    await abrirNo(a);
    t = await texto(a);
    ok('adiante_fora_da_lista', !t.includes('capítulo vinte') && t.includes('1 conversa escondida'));
    await a.rodar(`q('#cx-capitulo').value = '20'; q('#cx-capitulo').dispatchEvent(new Event('change', { bubbles: true })); await espera(300); return 1`);
    ok('capitulo_libera', (await texto(a)).includes('capítulo vinte'));
    await foto(a, 'cx6-lista');
    await a.rodar(`q('#cx-filtro-capitulo').value = '3'; q('#cx-filtro-capitulo').dispatchEvent(new Event('change', { bubbles: true })); await espera(300); return 1`);
    t = await texto(a);
    ok('filtro_por_capitulo', t.includes('doutor da família') && !t.includes('capítulo vinte'));

    /* cópia do livro e sem rede */
    await a.rodar(`q('[data-cx=novo][data-v=""]').click(); await espera(200); q('#cx-form [name=texto]').value = '"' + 'palavra '.repeat(40) + '"'; q('#cx-form').requestSubmit(); await espera(400); return 1`);
    ok('barra_trecho_longo', (await texto(a)).includes('Explique com as suas palavras'));
    await a.rodar(`window.semRede = true; q('#cx-form [name=texto]').value = 'Sem rede agora.'; q('#cx-form [name=texto]').dispatchEvent(new Event('input', { bubbles: true })); q('#cx-form').requestSubmit(); await espera(600); return 1`);
    ok('sem_rede_avisa', (await texto(a)).includes('Sem conexão'));
    ok('rascunho_volta', await a.rodar(`window.semRede = false; folha.close(); await Comunidade.abrir('d'); await espera(700); q('[data-cx=novo][data-v=""]').click(); await espera(200); return q('#cx-form [name=texto]').value === 'Sem rede agora.'`));

    /* regras do banco, direto */
    const como = (n, p) => pedir(P[n], p);
    const obra = async n => (await como(n, { rpc: 'contexto_do_livro', args: { p_obra: 'duna' } })).data;
    const todos = await obra('Caio'), pergunta = todos.find(p => p.pergunta), resposta = todos.find(p => p.pai);
    ok('nao_edita_o_alheio', !(await como('Caio', { t: 'contexto', op: 'update', valores: { texto: 'invadido' }, filtros: [['id', resposta.id]] })).data?.length);
    ok('nao_apaga_o_alheio', !(await como('Caio', { t: 'contexto', op: 'delete', filtros: [['id', resposta.id]] })).data?.length);
    ok('nao_vota_no_proprio', !!(await como('Ana', { t: 'contexto_votos', op: 'insert', valores: { post_id: pergunta.id, usuario: P.Ana } })).error);
    ok('nao_assina_por_outro', await (async () => { const id = crypto.randomUUID(); await como('Caio', { t: 'contexto', op: 'insert', valores: { id, autor: P.Ana, autor_nome: 'Caio', obra: 'x', texto: 'oi oi' } }); return (await db.query('select autor from public.contexto where id=$1', [id])).rows[0]?.autor !== P.Ana; })());
    ok('nao_oculta_na_mao', !!(await como('Caio', { t: 'contexto', op: 'update', valores: { oculto: true }, filtros: [['id', resposta.id]] })).error);
    for (const n of ['Ana', 'Caio', 'Duda']) await como(n, { rpc: 'contexto_denunciar', args: { p_post: resposta.id, p_motivo: 'copia' } });
    ok('tres_denuncias_escondem', !(await obra('Ana')).some(p => p.id === resposta.id) && (await obra('Bia')).some(p => p.id === resposta.id));
    const clube = (await como('Ana', { rpc: 'criar_clube', args: { p_nome: 'C', p_titulo: 'Duna', p_autor: '', p_isbn: '', p_meu_nome: 'Ana', p_avatar: '' } })).data;
    await como('Ana', { t: 'contexto', op: 'insert', valores: { id: crypto.randomUUID(), autor: P.Ana, autor_nome: 'Ana', obra: 'duna', clube_id: clube.id, texto: 'só do clube' } });
    ok('clube_so_para_membros', (await obra('Ana')).some(p => p.texto === 'só do clube') && !(await obra('Caio')).some(p => p.texto === 'só do clube'));
    ok('anonimo_nao_le', !!(await como('', { rpc: 'contexto_do_livro', args: { p_obra: 'duna' } })).data?.length === false);
    let limite = false;
    for (let i = 0; i < 42 && !limite; i++) limite = /limite do dia/.test((await como('Duda', { t: 'contexto', op: 'insert', valores: { id: crypto.randomUUID(), autor: P.Duda, autor_nome: 'Duda', obra: 'y', texto: 'texto ' + i } })).error?.message || '');
    ok('limite_diario', limite);
    /* apagar pergunta com resposta deixa a conversa */
    await abrirNo(a); await a.rodar(`q('[data-cx=filtro][data-v=todas]').click(); q('#cx-filtro-capitulo').value = ''; q('#cx-filtro-capitulo').dispatchEvent(new Event('change', { bubbles: true })); await espera(300); q('[data-cx=conversa][data-v="${pergunta.id}"]').click(); await espera(300); q('[data-cx=apagar][data-v="${pergunta.id}"]').click(); await espera(1500); return 1`);
    ok('apagada_mantem_respostas', (await texto(a)).includes('Texto apagado'));
  } catch (e) { r.excecao = String(e.stack || e).slice(0, 500); }
  console.log(JSON.stringify(r, null, 1), JSON.stringify({ Ana: a.erros.slice(0, 3), Bia: b.erros.slice(0, 3) }));
  await a.fechar(); await b.fechar(); await s.parar(); api.close(); process.exit(Object.values(r).every(v => v === true) ? 0 : 1);
})();
