// Conta online (Supabase): login por e-mail e senha, e uma cópia dos dados por pessoa.
let nuvem = null;      // cliente do Supabase; null = modo só no aparelho
let usuario = null;
let carregando = false;
let modoLogin = 'entrar', recado = '', envio = null; // modoLogin: entrar, criar, esqueci ou nova (senha)
const ESPERA = 6000; // depois disso o app não fica mais parado esperando a conta
let semResposta = false, demorou = false, base = 0;
let comGoogle = false; // o botão só aparece depois que o Google for ligado no Supabase

const contaLigada = () => !!nuvem;
/* Sem internet, quem já entrou neste aparelho continua usando. */
const precisaEntrar = () => contaLigada() && !usuario && !(dados.dono && (!navigator.onLine || semResposta));

function telaConta() {
  if (carregando) {
    tela.innerHTML = `<p class="centro fraco">Carregando sua conta…</p>
      ${demorou ? '<p class="centro fraco">Está demorando mais que o normal. Confira a internet.</p><button class="botao sec" id="recarregar">Tentar de novo</button>' : ''}`;
    return;
  }
  const criar = modoLogin === 'criar', esqueci = modoLogin === 'esqueci', nova = modoLogin === 'nova';
  const titulo = criar ? 'Criar conta' : esqueci ? 'Recuperar a senha' : nova ? 'Nova senha' : 'Entrar';
  const texto = esqueci ? 'Escreva o e-mail da conta. Enviamos um link para você criar outra senha.'
    : nova ? 'Escolha a sua nova senha, com pelo menos 8 letras ou números.' : 'Suas leituras guardadas e acessíveis em qualquer aparelho.';
  tela.innerHTML = `<div class="quiz">
    <h1>${titulo}</h1>
    <p class="fraco">${texto}</p>
    <form id="conta" class="quiz-corpo">
      ${nova ? '' : '<label>E-mail<input type="email" name="email" autocomplete="email" autocapitalize="off" required></label>'}
      ${esqueci ? '' : `<label>${nova ? 'Nova senha' : 'Senha'}<input type="password" name="senha" minlength="8" autocomplete="${criar || nova ? 'new-password' : 'current-password'}" required></label>`}
      ${recado ? `<p role="status">${esc(recado)}</p>` : ''}
      <button class="botao">${esqueci ? 'Enviar o link' : nova ? 'Salvar senha' : titulo}</button>
    </form>
    ${comGoogle && (criar || modoLogin === 'entrar') ? '<button class="botao sec" id="google">Entrar com Google</button>' : ''}
    ${nova ? '' : `<button class="botao sec" id="trocar-modo">${criar ? 'Já tenho conta' : esqueci ? 'Voltar para entrar' : 'Quero criar uma conta'}</button>`}
    ${modoLogin === 'entrar' ? '<button class="l-link" id="esqueci">Esqueci minha senha</button>' : ''}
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
    Conversas.atualizar();
    Comunidade.avisos(true);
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
  Clubes.esquecer();
  Perfil.esquecer();
  substituir({});
  aba = 'estante'; livroAberto = null;
  desenhar();
}

function iniciarConta() {
  if (!CONTA.url || !CONTA.chave || !window.supabase) return;
  // lido antes de criar o cliente, que consome o endereço do link recebido por e-mail
  if (/type=recovery/.test(location.hash)) modoLogin = 'nova';
  if (/error_code=otp_expired/.test(location.hash)) { modoLogin = 'esqueci'; recado = 'Esse link venceu ou já foi usado. Peça outro.'; history.replaceState(null, '', location.pathname); }
  else if (/[#&?]error=/.test(location.hash + location.search)) { recado = 'Não foi possível entrar. Tente de novo.'; history.replaceState(null, '', location.pathname); }
  nuvem = window.supabase.createClient(CONTA.url, CONTA.chave);
  verGoogle();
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
  nuvem.auth.onAuthStateChange((evento, sessao) => setTimeout(async () => {
    if (evento === 'PASSWORD_RECOVERY') modoLogin = 'nova';
    await entrou(sessao);
    if (evento === 'PASSWORD_RECOVERY') desenhar();
  }));
}

async function verGoogle() {
  try {
    const r = await fetch(`${CONTA.url}/auth/v1/settings`, { headers: { apikey: CONTA.chave } });
    comGoogle = !!(await r.json()).external?.google;
  } catch { return; } // sem internet: fica só o e-mail
  if (comGoogle && precisaEntrar() && !carregando && !document.activeElement?.matches('input')) desenhar();
}

/* A conta não respondeu a tempo: quem já usa este aparelho entra assim mesmo, e a sincronização continua por trás. */
function desistirDeEsperar() {
  if (!carregando) return;
  if (dados.dono) { semResposta = true; carregando = false; dados.enviado ??= base; } // o que mudar daqui em diante é novidade
  else demorou = true; // aparelho novo: sem os dados da conta não há o que mostrar
  desenhar();
}

const ERROS_DA_CONTA = {
  'Invalid login credentials': 'E-mail ou senha incorretos.',
  'Email not confirmed': 'Falta confirmar o e-mail: abra o link que enviamos.',
  'New password should be different from the old password.': 'A senha nova precisa ser diferente da antiga.',
};
const explicarErro = erro => ERROS_DA_CONTA[erro.message]
  || (/rate limit|security purposes/i.test(erro.message) ? 'Muitos pedidos seguidos. Espere alguns minutos e tente de novo.'
    : /fetch|network|load failed/i.test(erro.message) ? 'Sem resposta. Confira a internet e tente de novo.' : 'Não deu certo: ' + erro.message);

document.addEventListener('submit', async e => {
  if (e.target.id !== 'conta') return;
  e.preventDefault();
  const d = new FormData(e.target), email = d.get('email'), password = d.get('senha');
  const botao = e.target.querySelector('button');
  botao.disabled = true;
  const volta = location.origin + location.pathname;
  const { data, error } = modoLogin === 'criar' ? await nuvem.auth.signUp({ email, password, options: { emailRedirectTo: volta } })
    : modoLogin === 'esqueci' ? await nuvem.auth.resetPasswordForEmail(email, { redirectTo: volta })
    : modoLogin === 'nova' ? await nuvem.auth.updateUser({ password })
    : await nuvem.auth.signInWithPassword({ email, password });
  botao.disabled = false;
  if (error) recado = explicarErro(error);
  else if (modoLogin === 'esqueci') { modoLogin = 'entrar'; recado = 'Se esse e-mail tiver conta, o link chega em alguns minutos. Olhe também no spam.'; }
  else if (modoLogin === 'nova') { modoLogin = 'entrar'; recado = ''; desenhar(); return avisarSalvo('✓ Senha trocada'); }
  else if (!data.session) { modoLogin = 'entrar'; recado = 'Enviamos um link de confirmação para o seu e-mail. Confirme e depois entre.'; }
  else return;
  desenhar();
});

document.addEventListener('click', e => {
  if (e.target.id === 'trocar-modo') { modoLogin = modoLogin === 'entrar' ? 'criar' : 'entrar'; recado = ''; desenhar(); }
  if (e.target.id === 'esqueci') { modoLogin = 'esqueci'; recado = ''; desenhar(); }
  if (e.target.id === 'recarregar') location.reload();
  if (e.target.id === 'google') nuvem.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } })
    .then(({ error }) => { if (error) { recado = explicarErro(error); desenhar(); } });
  if (e.target.id === 'sair' && confirm('Sair da sua conta neste aparelho?')) sair();
});

window.addEventListener('online', () => sincronizar());
// ao sair, manda o que falta; ao voltar, busca o que mudou em outro aparelho
document.addEventListener('visibilitychange', () => {
  if (usuario && !carregando && (!document.hidden || Sincronia.pendente(dados))) sincronizar();
});
document.addEventListener('DOMContentLoaded', iniciarConta);
