// Cadastro e questionário de leitor. O perfil fica salvo só no aparelho.
/* [id, nome, descrição, minutos por dia sugeridos, livros por ano sugeridos] */
const TIPOS = [
  ['iniciante', 'Começando agora', 'Quero criar o hábito', 10, 6],
  ['casual', 'Leitor casual', 'Leio quando sobra um tempo', 20, 12],
  ['frequente', 'Leitor frequente', 'Leio quase todos os dias', 30, 24],
  ['devorador', 'Devorador de livros', 'Sempre com um livro na mão', 60, 48],
];
const PASSOS = 4;
let passo = 0, respostas = null;

/* Foto de perfil, ou a inicial do nome enquanto não há foto. */
const avatar = () => dados.perfil.foto
  ? `<img class="avatar" src="${esc(dados.perfil.foto)}" alt="Sua foto">`
  : `<span class="avatar">${esc(dados.perfil.nome.charAt(0).toUpperCase())}</span>`;

/* Guarda a foto inteira (reduzida), para o enquadramento poder ser refeito depois. */
async function prepararFoto(arquivo) {
  const img = await createImageBitmap(arquivo);
  const k = Math.min(1, 720 / Math.max(img.width, img.height));
  const cv = document.createElement('canvas');
  cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', .82);
}

/* ---------- enquadrar a foto: arrastar e dar zoom ---------- */
const LADO = 480, ZOOM_MAX = 4;
let edicao = null; // { img, original, x, y, z } — x e y: deslocamento do centro, em pixels do quadro

async function abrirAjuste(original, ajuste) {
  const img = new Image();
  img.src = original;
  await img.decode();
  edicao = { img, original, x: 0, y: 0, z: 1, ...ajuste };
  abrirFolha(`<h2 class="centro">Ajustar foto</h2>
    <p class="centro fraco">Arraste para posicionar. Use dois dedos ou a barra para o zoom.</p>
    <div class="recorte"><canvas id="quadro" width="${LADO}" height="${LADO}" aria-label="Prévia da foto"></canvas></div>
    <label class="zoom">Zoom<input type="range" id="zoom" min="1" max="${ZOOM_MAX}" step="0.01" value="${edicao.z}"></label>
    <button class="botao" id="usar-foto">Salvar foto</button>
    <label class="botao sec" for="foto-perfil">Escolher outra</label>
    <button class="botao sec" data-acao="fechar">Cancelar</button>`);
  prenderGestos(document.getElementById('quadro'));
  pintarQuadro();
}

/* A foto sempre cobre o círculo inteiro: o deslocamento para nas bordas. */
function pintarQuadro() {
  const cv = document.getElementById('quadro');
  if (!cv || !edicao) return;
  const { img } = edicao;
  edicao.z = Math.min(ZOOM_MAX, Math.max(1, edicao.z));
  const k = LADO / Math.min(img.width, img.height) * edicao.z;
  const w = img.width * k, h = img.height * k;
  edicao.x = Math.min((w - LADO) / 2, Math.max((LADO - w) / 2, edicao.x));
  edicao.y = Math.min((h - LADO) / 2, Math.max((LADO - h) / 2, edicao.y));
  cv.getContext('2d').drawImage(img, (LADO - w) / 2 + edicao.x, (LADO - h) / 2 + edicao.y, w, h);
  document.getElementById('zoom').value = edicao.z;
}

function prenderGestos(cv) {
  const dedos = new Map();
  const distancia = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  cv.addEventListener('pointermove', e => {
    const antes = dedos.get(e.pointerId);
    if (!antes) return;
    const abertura = dedos.size === 2 && distancia();
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const k = LADO / cv.getBoundingClientRect().width / dedos.size;
    edicao.x += (e.clientX - antes.x) * k;
    edicao.y += (e.clientY - antes.y) * k;
    if (abertura) edicao.z *= distancia() / abertura;
    pintarQuadro();
  });
  for (const fim of ['pointerup', 'pointercancel']) cv.addEventListener(fim, e => dedos.delete(e.pointerId));
}

document.addEventListener('change', async e => {
  if (e.target.id !== 'foto-perfil' || !e.target.files[0]) return;
  const arquivo = e.target.files[0];
  e.target.value = ''; // permite escolher a mesma foto de novo
  try { await abrirAjuste(await prepararFoto(arquivo)); }
  catch { alert('Não consegui ler essa imagem. Tente outra foto.'); }
});

document.addEventListener('input', e => {
  if (e.target.id !== 'zoom' || !edicao) return;
  edicao.z = +e.target.value;
  pintarQuadro();
});

document.addEventListener('click', e => {
  if (e.target.id === 'usar-foto') {
    const { original, x, y, z } = edicao;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 240;
    cv.getContext('2d').drawImage(document.getElementById('quadro'), 0, 0, 240, 240);
    Object.assign(dados.perfil, { foto: cv.toDataURL('image/jpeg', .85), fotoOriginal: original, ajuste: { x, y, z } });
    folha.close();
  } else if (e.target.id === 'ajustar-foto') {
    const p = dados.perfil; // fotos antigas não têm a original: ajusta a que existe
    return abrirAjuste(p.fotoOriginal || p.foto, p.ajuste);
  } else if (e.target.id === 'remover-foto') {
    delete dados.perfil.foto; delete dados.perfil.fotoOriginal; delete dados.perfil.ajuste;
  } else return;
  salvar(); desenhar();
});

function telaQuestionario() {
  const p = dados.perfil || {};
  respostas ||= {
    nome: p.nome || '', tipo: p.tipo || '', generos: [...(p.generos || [])],
    minutos: p.tipo ? dados.meta : 20, livros: dados.metaLivros || 12,
  };
  const r = respostas;
  const telas = [
    ['Crie seu perfil', 'Como você quer ser chamado?',
      `<input id="q-nome" maxlength="30" autocomplete="given-name" placeholder="Seu nome" value="${esc(r.nome)}">`],
    ['Que tipo de leitor é você?', 'Isso ajuda a sugerir suas metas.',
      TIPOS.map(([id, nome, desc]) => `<button class="opcao ${r.tipo === id ? 'ativo' : ''}" data-q="tipo" data-v="${id}"><b>${nome}</b><small>${desc}</small></button>`).join('')],
    ['Do que você gosta?', 'Escolha um ou mais gêneros.',
      `<div class="generos">${CATEGORIAS.map(([g, nome, cor]) => `<button class="${r.generos.includes(g) ? 'ativo' : ''}" style="--cor:${cor}" data-q="genero" data-v="${g}">${nome}</button>`).join('')}</div>`],
    ['Defina suas metas', 'Você pode mudar depois em Ajustes.',
      `<label>Minutos de leitura por dia<input id="q-minutos" type="number" inputmode="numeric" min="1" max="600" value="${r.minutos}"></label>
       <label>Livros por ano<input id="q-livros" type="number" inputmode="numeric" min="1" max="500" value="${r.livros}"></label>`],
  ];
  const [titulo, sub, corpo] = telas[passo];
  tela.innerHTML = `<div class="quiz">
    <div class="etapas">${telas.map((_, i) => `<i class="${i <= passo ? 'on' : ''}"></i>`).join('')}</div>
    <h1>${titulo}</h1><p class="fraco">${sub}</p>
    <div class="quiz-corpo">${corpo}</div>
    <button class="botao" data-q="avancar" ${podeAvancar() ? '' : 'disabled'}>${passo === PASSOS - 1 ? 'Concluir' : 'Continuar'}</button>
    ${passo ? '<button class="botao sec" data-q="voltar">Voltar</button>' : ''}
  </div>`;
}

const podeAvancar = () => [respostas.nome.trim(), respostas.tipo, respostas.generos.length, true][passo];

function concluir() {
  const r = respostas;
  dados.perfil = { ...dados.perfil, nome: r.nome.trim(), tipo: r.tipo, generos: r.generos };
  dados.meta = Math.max(1, +r.minutos || 20);
  dados.metaLivros = Math.max(1, +r.livros || 12);
  delete vitrine.escolhas; // os gêneros podem ter mudado
  salvar();
  passo = 0; respostas = null; aba = 'estante';
  desenhar(); scrollTo(0, 0);
}

function refazerQuestionario() {
  dados.refazendo = true;
  desenhar(); scrollTo(0, 0);
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-q]');
  if (!b) return;
  const { q, v } = b.dataset;
  if (q === 'refazer') return refazerQuestionario();
  if (q === 'tipo') {
    const [, , , minutos, livros] = TIPOS.find(t => t[0] === v);
    Object.assign(respostas, { tipo: v, minutos, livros });
  } else if (q === 'genero') {
    const g = +v;
    respostas.generos = respostas.generos.includes(g) ? respostas.generos.filter(x => x !== g) : [...respostas.generos, g];
  } else if (q === 'voltar') passo--;
  else if (q === 'avancar') {
    if (passo === PASSOS - 1) { delete dados.refazendo; return concluir(); }
    passo++;
  }
  telaQuestionario();
});

document.addEventListener('input', e => {
  const campo = { 'q-nome': 'nome', 'q-minutos': 'minutos', 'q-livros': 'livros' }[e.target.id];
  if (!campo) return;
  respostas[campo] = e.target.value;
  document.querySelector('[data-q=avancar]').disabled = !podeAvancar();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'q-nome') document.querySelector('[data-q=avancar]').click();
});

/* Intercala os mais populares de cada gênero escolhido, sem repetir o que já está na estante. */
async function escolhas() {
  const listas = await Promise.all((dados.perfil.generos.length ? dados.perfil.generos : [undefined]).map(g => ranking(g)));
  const vistos = new Set(dados.livros.map(l => l.titulo.toLowerCase()));
  const saida = [];
  for (let i = 0; i < 20 && saida.length < 20; i++) {
    for (const lista of listas) {
      const l = lista[i];
      const genero = dados.perfil.generos[listas.indexOf(lista)];
      if (l && saida.length < 20 && !vistos.has(l.titulo.toLowerCase())) {
        vistos.add(l.titulo.toLowerCase());
        saida.push({ ...l, genero, descricao: l.descricao.slice(0, 700) });
      }
    }
  }
  return saida;
}
