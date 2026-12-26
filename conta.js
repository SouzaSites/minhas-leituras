// Conta online (Supabase): login por e-mail e senha, e uma cópia dos dados por pessoa.
let nuvem = null;      // cliente do Supabase; null = modo só no aparelho
let usuario = null;
let carregando = false;
let modoLogin = 'entrar', recado = '', envio = null;
const ESPERA = 6000; // depois disso o app não fica mais parado esperando a conta
let semResposta = false, demorou = false, base = 0;

const contaLigada = () => !!nuvem;
/* Sem internet, quem já entrou neste aparelho continua usando. */
const precisaEntrar = () => contaLigada() && !usuario && !(dados.dono && (!navigator.onLine || semResposta));

function telaConta() {
  if (carregando) {
    tela.innerHTML = `<p class="centro fraco">Carregando sua conta…</p>
      ${demorou ? '<p class="centro fraco">Está demorando mais que o normal. Confira a internet.</p><button class="botao sec" id="recarregar">Tentar de novo</button>' : ''}`;
    return;
  }
  const criar = modoLogin === 'criar';
  tela.innerHTML = `<div class="quiz">
    <h1>${criar ? 'Criar conta' : 'Entrar'}</h1>
    <p class="fraco">Suas leituras guardadas e acessíveis em qualquer aparelho.</p>
    <form id="conta" class="quiz-corpo">
      <label>E-mail<input type="email" name="email" autocomplete="email" autocapitalize="off" required></label>
      <label>Senha<input type="password" name="senha" minlength="8" autocomplete="${criar ? 'new-password' : 'current-password'}" required></label>
      ${recado ? `<p>${esc(recado)}</p>` : ''}
      <button class="botao">${criar ? 'Criar conta' : 'Entrar'}</button>
    </form>
    <button class="botao sec" id="trocar-modo">${criar ? 'Já tenho conta' : 'Quero criar uma conta'}</button>
  </div>`;
}

function substituir(novos) {
  for (const k of Object.keys(dados)) delete dados[k];
  Object.assign(dados, { livros: [], sessoes: [], cronometro: null, meta: 20 }, novos);
  localStorage.setItem(CHAVE, JSON.stringify(dados));
}

async function enviarDados() {
  clearTimeout(envio);
  if (!usuario) return false;
  const { chaveGoogle, ...copia } = dados; // a chave do Google fica só no aparelho
  const { error } = await nuvem.from('leituras').upsert({ id: usuario.id, dados: copia, atualizado_em: new Date().toISOString() });
  return !error;
}

function agendarEnvio() {
  if (!usuario) return;
  clearTimeout(envio);
  envio = setTimeout(enviarDados, 1500);
}

/* Ao entrar: decide entre o que está no aparelho e o que está na conta. */
async function sincronizar() {
  const { data, error } = await nuvem.from('leituras').select('dados').eq('id', usuario.id).maybeSingle();
  if (error) return; // sem resposta: segue com o que há no aparelho e não sobrescreve a conta
  const remoto = data?.dados, meus = dados.dono === usuario.id, deOutro = dados.dono && !meus;
  // usou o app enquanto a conta não respondia: compara com o que havia ao abrir e não perde o que foi feito
  const mexeu = semResposta && meus && (dados.atualizado || 0) !== base;
  const chaveGoogle = dados.chaveGoogle;

  if (remoto && meus && ((mexeu ? base : dados.atualizado) || 0) > (remoto.atualizado || 0)) return enviarDados();
  if (remoto) {
    const soLocal = (lista, outra) => lista.filter(x => !outra.some(y => y.id === x.id));
    // Primeiro login num aparelho que já tinha leituras: junta as duas.
    const juntar = !dados.dono || mexeu;
    substituir({
      ...remoto, chaveGoogle, dono: usuario.id, cronometro: (mexeu && dados.cronometro) || remoto.cronometro,
      livros: juntar ? [...remoto.livros, ...soLocal(dados.livros, remoto.livros)] : remoto.livros,
      sessoes: juntar ? [...remoto.sessoes, ...soLocal(dados.sessoes, remoto.sessoes)] : remoto.sessoes,
      colecoes: juntar ? [...(remoto.colecoes || []), ...soLocal(dados.colecoes || [], remoto.colecoes || [])] : remoto.colecoes,
      diario: juntar ? [...(remoto.diario || []), ...soLocal(dados.diario || [], remoto.diario || [])] : remoto.diario,
      // medalhas e dias protegidos dos dois lados valem
      conquistas: juntar && (dados.conquistas || remoto.conquistas) ? { ...dados.conquistas, ...remoto.conquistas } : remoto.conquistas,
      protecoes: juntar ? [...new Set([...(remoto.protecoes || []), ...(dados.protecoes || [])])] : remoto.protecoes,
    });
    if (juntar) await enviarDados();
    return;
  }
  if (deOutro) substituir({});
  dados.dono = usuario.id;
  salvar();
  await enviarDados();
}

async function entrou(sessao) {
  const novo = sessao?.user || null;
  if (novo?.id === usuario?.id && !carregando) return;
  usuario = novo;
  if (usuario) {
    // quem já está usando os dados do aparelho não volta para a tela de espera
    if (!(semResposta && dados.dono === usuario.id)) { carregando = true; desenhar(); }
    try { await sincronizar(); } catch { /* sem rede: fica o que há no aparelho */ } finally { carregando = false; }
    delete vitrine.escolhas;
  }
  carregando = false;
  semResposta = false;
  desenhar();
}

async function sair() {
  if (!await enviarDados() && !confirm('Não consegui salvar na conta agora. Sair mesmo assim e perder o que não foi enviado?')) return;
  await nuvem.auth.signOut();
  usuario = null;
  substituir({});
  aba = 'estante'; livroAberto = null;
  desenhar();
}

function iniciarConta() {
  if (!CONTA.url || !CONTA.chave || !window.supabase) return;
  nuvem = window.supabase.createClient(CONTA.url, CONTA.chave);
  carregando = true;
  base = dados.atualizado || 0;
  desenhar();
  setTimeout(desistirDeEsperar, ESPERA);
  nuvem.auth.getSession().then(({ data }) => {
    // o link do e-mail traz o código de acesso no endereço: depois de usado, ele sai da barra
    if (location.hash.includes('access_token')) history.replaceState(null, '', location.pathname + location.search);
    entrou(data.session);
  }).catch(() => entrou(null));
  // O setTimeout evita chamar o Supabase de dentro do próprio aviso de login.
  nuvem.auth.onAuthStateChange((_, sessao) => setTimeout(() => entrou(sessao)));
}

/* A conta não respondeu a tempo: quem já usa este aparelho entra assim mesmo, e a sincronização continua por trás. */
function desistirDeEsperar() {
  if (!carregando) return;
  if (dados.dono) { semResposta = true; carregando = false; }
  else demorou = true; // aparelho novo: sem os dados da conta não há o que mostrar
  desenhar();
}

document.addEventListener('submit', async e => {
  if (e.target.id !== 'conta') return;
  const d = new FormData(e.target), credenciais = { email: d.get('email'), password: d.get('senha') };
  const botao = e.target.querySelector('button');
  botao.disabled = true;
  const { data, error } = modoLogin === 'criar'
    ? await nuvem.auth.signUp({ ...credenciais, options: { emailRedirectTo: location.origin + location.pathname } })
    : await nuvem.auth.signInWithPassword(credenciais);
  botao.disabled = false;
  if (error) recado = error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : 'Não deu certo: ' + error.message;
  else if (!data.session) { modoLogin = 'entrar'; recado = 'Enviamos um link de confirmação para o seu e-mail. Confirme e depois entre.'; }
  else return;
  desenhar();
});

document.addEventListener('click', e => {
  if (e.target.id === 'trocar-modo') { modoLogin = modoLogin === 'criar' ? 'entrar' : 'criar'; recado = ''; desenhar(); }
  if (e.target.id === 'recarregar') location.reload();
  if (e.target.id === 'sair' && confirm('Sair da sua conta neste aparelho?')) sair();
});

window.addEventListener('online', enviarDados);
document.addEventListener('visibilitychange', () => { if (document.hidden && usuario) enviarDados(); });
document.addEventListener('DOMContentLoaded', iniciarConta);
