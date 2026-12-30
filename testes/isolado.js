// Navegador isolado para validação: Edge sem janela, com perfil descartável, dirigido pelo protocolo de depuração.
// O config.js é servido em branco, então nada aqui toca a conta real. "Sem internet" = servidor desligado e DNS morto.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { spawn, execFileSync } = require('child_process');

const APP = path.join(__dirname, '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORTA = 8765, ENDERECO = `http://127.0.0.1:${PORTA}/`;
const TIPOS = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.epub': 'application/epub+zip' };
const espera = ms => new Promise(r => setTimeout(r, ms));

function servir(extras) {
  const conexoes = new Set();
  const s = http.createServer((req, res) => {
    const nome = decodeURIComponent(req.url.split('?')[0]).replace(/^\//, '') || 'index.html';
    let corpo = null;
    if (nome === 'config.js') corpo = "const CONTA = { url: '', chave: '' };";
    else {
      const alvo = nome.startsWith('arquivos/') ? path.join(extras, path.basename(nome)) : path.join(APP, nome);
      try { corpo = fs.readFileSync(alvo); } catch { /* 404 */ }
    }
    res.writeHead(corpo === null ? 404 : 200, { 'content-type': TIPOS[path.extname(nome)] || 'text/plain', 'cache-control': 'no-store' });
    res.end(corpo ?? 'nada');
  });
  s.on('connection', c => { conexoes.add(c); c.on('close', () => conexoes.delete(c)); });
  return new Promise(ok => s.listen(PORTA, '127.0.0.1', () => ok({ parar: () => new Promise(f => { conexoes.forEach(c => c.destroy()); s.close(f); }) })));
}

/* perfil: pasta do "aparelho". semRede: nenhum nome resolve, nem o do próprio servidor. */
async function abrir({ perfil, semRede = false, largura = 393, altura = 852 }) {
  const marca = path.join(perfil, 'DevToolsActivePort');
  fs.rmSync(marca, { force: true });
  const proc = spawn(EDGE, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--enable-precise-memory-info',
    ...(semRede ? ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] : []), ...(process.env.EDGE_EXTRA || '').split(' ').filter(Boolean), 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 100 && !fs.existsSync(marca); i++) await espera(100);
  await espera(200);
  const [porta, caminho] = fs.readFileSync(marca, 'utf8').trim().split('\n');
  const ws = new WebSocket(`ws://127.0.0.1:${porta}${caminho}`);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let n = 0;
  const esperando = new Map(), erros = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) { const p = esperando.get(m.id); esperando.delete(m.id); return m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); }
    if (m.method === 'Runtime.exceptionThrown') erros.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 200));
    if (m.method === 'Page.javascriptDialogOpening') mandar('Page.handleJavaScriptDialog', { accept: true }, m.sessionId);
  };
  const mandar = (method, params = {}, sessionId) => new Promise((ok, no) => { const id = ++n; esperando.set(id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  const { targetId } = await mandar('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await mandar('Target.attachToTarget', { targetId, flatten: true });
  const p = (metodo, params) => mandar(metodo, params, sessionId);
  for (const d of ['Page', 'Runtime', 'Performance']) await p(d + '.enable');
  const tela = async (w, h) => {
    await p('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
    await p('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  };
  await tela(largura, altura);

  const rodar = async expressao => {
    const r = await p('Runtime.evaluate', { expression: `(async () => { ${expressao} })()`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const ir = async () => {
    await p('Page.navigate', { url: ENDERECO });
    for (let i = 0; i < 100; i++) {
      await espera(100);
      if (await rodar("return document.readyState === 'complete' && typeof Leitor !== 'undefined'").catch(() => false)) break;
    }
    await rodar(AJUDA);
  };
  const toque = (type, pontos) => p('Input.dispatchTouchEvent', { type, touchPoints: pontos.map(([x, y], id) => ({ x, y, id })) });
  return {
    rodar, ir, tela, erros, toque,
    async escolherArquivo(seletor, caminho) {
      const { root } = await p('DOM.getDocument'), { nodeId } = await p('DOM.querySelector', { nodeId: root.nodeId, selector: seletor });
      await p('DOM.setFileInputFiles', { nodeId, files: [caminho] });
    },
    async arrastar(de, ate) { await toque('touchStart', de); for (let i = 1; i <= 6; i++) { await toque('touchMove', de.map(([x, y], k) => [x + (ate[k][0] - x) * i / 6, y + (ate[k][1] - y) * i / 6])); await espera(16); } await toque('touchEnd', []); },
    async tocar(x, y, ms = 60) { await toque('touchStart', [[x, y]]); await espera(ms); await toque('touchEnd', []); },
    async foto(arquivo) { const { data } = await p('Page.captureScreenshot', { format: 'jpeg', quality: 70 }); fs.writeFileSync(arquivo, Buffer.from(data, 'base64')); },
    limparCacheTemporario: async () => { await p('Network.enable'); await p('Network.clearBrowserCache'); },
    async memoria() {
      await p('HeapProfiler.collectGarbage');
      const { metrics } = await p('Performance.getMetrics');
      return Math.round(metrics.find(m => m.name === 'JSHeapUsedSize').value / 1048576);
    },
    /* Soma a memória de todos os processos deste Edge (aba, trabalhadores e vídeo). */
    memoriaTotal() {
      const nome = path.basename(perfil);
      const s = execFileSync('powershell', ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "name='msedge.exe'" | Where-Object { $_.CommandLine -like '*${nome}*' } | Measure-Object WorkingSetSize -Sum).Sum`]).toString();
      return Math.round(+s.trim() / 1048576);
    },
    async fechar() { await mandar('Browser.close').catch(() => {}); await new Promise(f => { proc.on('exit', f); setTimeout(() => { proc.kill(); f(); }, 5000); }); await espera(500); },
  };
}

/* Funções postas na página antes de cada cenário. */
const AJUDA = `
  window.espera = ms => new Promise(r => setTimeout(r, ms));
  window.ate = async (fn, ms = 20000) => { const fim = Date.now() + ms; while (Date.now() < fim) { try { const v = fn(); if (v) return v; } catch {} await espera(100); } return null; };
  window.q = s => document.querySelector(s);
  window.confirm = () => true; window.alert = () => {};
  window.porScript = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.onload = ok; s.onerror = no; document.head.append(s); });
  window.importarDe = async (url, nome) => {
    const blob = await (await fetch(url)).blob();
    const antes = dados.livros.length, t0 = performance.now();
    Arquivos.escolher();
    await Arquivos.receber(new File([blob], nome));
    if (!q('#dg-form')) throw new Error('não importou: ' + q('#dg-erro')?.textContent);
    q('#dg-form').requestSubmit();
    await ate(() => dados.livros.length > antes, 60000);
    return Math.round(performance.now() - t0);
  };
`;

/* Cada perfil de teste pesa dezenas de MB: o que se cria aqui sai quando o teste termina.
   Só no fim do processo, porque há teste que fecha e reabre o mesmo "aparelho". */
const criadas = new Set();
const apagar = p => { try { fs.rmSync(p, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch { /* fica para a próxima rodada */ } };
process.on('exit', () => criadas.forEach(apagar));
// sobras de um teste interrompido no meio
for (const d of fs.readdirSync(os.tmpdir(), { withFileTypes: true })) {
  if (!d.isDirectory() || !d.name.startsWith('leitor-')) continue;
  const p = path.join(os.tmpdir(), d.name);
  try { if (Date.now() - fs.statSync(p).mtimeMs > 86400000) apagar(p); } catch { /* já saiu */ }
}
const pasta = nome => { const p = fs.mkdtempSync(path.join(os.tmpdir(), `leitor-${nome}-`)); criadas.add(p); return p; };
module.exports = { servir, abrir, pasta, espera, ENDERECO };
