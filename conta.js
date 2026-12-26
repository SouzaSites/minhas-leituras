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

/* A conta: ler e gravar a linha da pessoa. Erro vira exceção, para nunca passar por "salvo". */
async function lerConta(uid) {
  const { data, error } = await nuvem.from('leituras').select('dados').eq('id', uid).maybeSingle();
  if (error) throw error;
  return data?.dados || null;
}
async function gravarConta(uid, copia) {
  const { error } = await nuvem.from('leituras').upsert({ id: uid, dados: copia, atualizado_em: new Date().toISOString() });
  if (error) throw error;
}

let vez = Promise.resolve(), tentativas = 0, novaTentativa = null, avisouFalha = false;

/* Uma rodada de cada vez. Devolve true quando aparelho e conta ficaram acertados. */
function sincronizar() {
  clearTimeout(envio);
  return (vez = vez.then(rodada, rodada));
}

async function rodada() {
  if (!usuario) return false;
  const uid = usuario.id;
  const mesmo = () => { if (usuario?.id !== uid) throw new Error('trocou de conta'); };
  clearTimeout(novaTentativa);
  try {
    const r = await Sincronia.executar({
      uid, dados: () => dados,
      ler: async () => { const d = await lerConta(uid); mesmo(); return d; },
      gravar: copia => gravarConta(uid, copia),
      trocar: substituir,
      guardar: () => { try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch { /* sem espaço */ } },
    });
    tentativas = 0;
    if (avisouFalha) { avisouFalha = false; avisarSalvo('✓ Enviado para a sua conta'); }
    if (r.mudouAqui) redesenharComCuidado();
    return true;
  } catch {
    if (usuario?.id !== uid) return false;
    if (Sincronia.pendente(dados) && !avisouFalha) { avisouFalha = true; avisarSalvo('Salvo no aparelho. Falta enviar para a conta.'); }
    novaTentativa = setTimeout(sincronizar, Math.min(300000, 15000 * 2 ** tentativas++));
    return false;
  }
}

/* Os dados mudaram por baixo: redesenha sem apagar o que a pessoa está digitando. */
function redesenharComCuidado() {
  delete vitrine.escolhas;
  if (fecho && dados.cronometro?.sid !== fecho.sid) { fecho = null; folha.close(); }
  if (!carregando && !document.activeElement?.matches('input, textarea, select')) desenhar();
}

function agendarEnvio() {
  if (!usuario) return;
  clearTimeout(envio);
  envio = setTimeout(sincronizar, 1500);
}

async function entrou(sessao) {
  const novo = sessao?.user || null;
  if (novo?.id === usuario?.id && !carregando) return;
  usuario = novo;
  if (usuario) {
    // quem já está usando os dados do aparelho não volta para a tela de espera
    if (!(semResposta && dados.dono === usuario.id)) { carregando = true; desenhar(); }
    try { await sincronizar(); } finally { carregando = false; }
    delete vitrine.escolhas;
  }
  carregando = false;
  semResposta = false;
  desenhar();
}

async function sair() {
  if (!await sincronizar() && !confirm('Não consegui salvar na conta agora. Sair mesmo assim e perder o que não foi enviado?')) return;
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
  if (dados.dono) { semResposta = true; carregando = false; dados.enviado ??= base; } // o que mudar daqui em diante é novidade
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

window.addEventListener('online', () => sincronizar());
// ao sair, manda o que falta; ao voltar, busca o que mudou em outro aparelho
document.addEventListener('visibilitychange', () => {
  if (usuario && !carregando && (!document.hidden || Sincronia.pendente(dados))) sincronizar();
});
document.addEventListener('DOMContentLoaded', iniciarConta);
