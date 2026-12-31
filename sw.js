// Guarda o app no celular para abrir sem internet (a busca continua precisando dela).
const CACHE = 'leituras-v242';
// bibliotecas do leitor: versão fixa, então uma vez baixadas valem para sempre (inclusive sem internet)
const LEITORES = 'leituras-leitores-1';
const DE_LEITOR = /^https:\/\/cdn\.jsdelivr\.net\/npm\/(pdfjs-dist@4\.10\.38|epubjs@0\.3\.93|jszip@3\.10\.1|tesseract\.js@5\.1\.1|tesseract\.js-core@[\d.]+|@tesseract\.js-data\/por)\//;
const ARQUIVOS = ['./', 'index.html', 'estilo.css', 'design.css', 'app.js', 'diario.js', 'dicionario-proprio.js', 'caderno.js', 'cartao-citacao.js', 'citacoes.js', 'citacao-arte.js', 'citacao-dia.js', 'tempo.js', 'leitura.js', 'player.js', 'atividade.js', 'calendario.js', 'som.js', 'constelacao.js', 'viagem-cine.js', 'icones.js', 'memoria.js', 'companheiro.js', 'companheiro.css', 'folhas.css', 'scanner.js', 'scanner.css', 'viagem/s0.jpg', 'viagem/s1.jpg', 'viagem/s2.jpg', 'viagem/s3.jpg', 'viagem/s4.jpg', 'viagem/s5.jpg', 'viagem/s6.jpg', 'viagem/s7.jpg', 'viagem/s8.jpg', 'viagem/s9.jpg', 'viagem/s10.jpg', 'viagem/s11.jpg', 'viagem/s12.jpg', 'viagem/s13.jpg', 'viagem/s14.jpg', 'viagem/poster-0.jpg', 'viagem/poster-9.jpg', 'viagem/poster-14.jpg', 'retro-contas.js', 'retro-poster.js', 'retro-cenas.js', 'vocab.js', 'vocabulario.js', 'vocab.css', 'retro-viagem.js', 'retrospectiva.js', 'retro.css', 'arte/abertura-lua1.webp', 'arte/abertura-lua2.webp', 'arte/abertura-mundos.webp', 'arte/abertura-perto.webp', 'arte/abertura.webp', 'arte/aneis-lua1.webp', 'arte/aneis-lua2.webp', 'arte/aneis-pedrinha.webp', 'arte/aneis-planeta.webp', 'arte/aneis.webp', 'arte/asteroides-g1.webp', 'arte/asteroides-g2.webp', 'arte/asteroides-g3.webp', 'arte/asteroides-g4.webp', 'arte/asteroides-g5.webp', 'arte/asteroides-m1.webp', 'arte/asteroides-m2.webp', 'arte/asteroides-m3.webp', 'arte/asteroides-m4.webp', 'arte/asteroides-m5.webp', 'arte/asteroides-m6.webp', 'arte/asteroides-m7.webp', 'arte/asteroides-m8.webp', 'arte/asteroides-planeta.webp', 'arte/asteroides.webp', 'arte/nebulosa-veu.webp', 'arte/nebulosa.webp', 'arte/nuvem1.webp', 'arte/nuvem2.webp', 'arte/nuvem3.webp', 'arte/nuvem4.webp', 'arte/sistema-a.webp', 'arte/sistema-anelado.webp', 'arte/sistema-b.webp', 'arte/sistema-c.webp', 'arte/sistema-d.webp', 'arte/sistema-sol.webp', 'arte/sistema-terra.webp', 'arte/sistema.webp', 'metricas.js', 'estante.js', 'jornada.js', 'inicio.js', 'conquistas.js', 'biblioteca.js', 'nebulosa.jpg', 'central.js', 'telas.js', 'vitrine.js', 'perfil.js', 'sincronia.js', 'conta.js', 'config.js', 'universo.js', 'meu-universo/index.html', 'meu-universo/cena.js', 'meu-universo/dados.js', 'terra.jpg', 'anel.jpg', 'manifest.json', 'icone-180.png', 'icone-512.png', 'leitor.css', 'digital.js', 'arquivos.js', 'motores.js', 'leitor.js', 'spoiler.js', 'clubes.js', 'clube-telas.js', 'clube.css', 'contexto-regras.js', 'contexto.js', 'contexto.css', 'perfil-regras.js', 'perfil-leitor.js', 'perfil-leitor.css'];

const CDN = 'https://cdn.jsdelivr.net/npm/';
const BIBLIOTECAS = ['pdfjs-dist@4.10.38/legacy/build/pdf.min.mjs', 'pdfjs-dist@4.10.38/legacy/build/pdf.worker.min.mjs', 'jszip@3.10.1/dist/jszip.min.js', 'epubjs@0.3.93/dist/epub.min.js'].map(a => CDN + a);
// a biblioteca da conta: sem ela, abrindo sem internet o app não voltava a sincronizar sozinho
const DA_CONTA = CDN + '@supabase/supabase-js@2';
// capas de livros vêm de fora e não mudam: baixadas uma vez, abrem direto do aparelho
const CAPAS = 'leituras-capas-1', MAX_CAPAS = 300;
const DE_CAPA = /^https:\/\/([a-z0-9-]+\.mzstatic\.com|covers\.openlibrary\.org|books\.google\.com|books\.googleusercontent\.com)\//;
async function capaGuardada(pedido) {
  const caixa = await caches.open(CAPAS), tem = await caixa.match(pedido.url);
  if (tem) return tem;
  let r;
  try { r = await fetch(pedido.url, { mode: 'cors', credentials: 'omit' }); }
  catch { return fetch(pedido); } // servidor sem liberação: mostra normalmente, só não guarda
  if (r.ok) caixa.put(pedido.url, r.clone()).then(async () => {
    const todas = await caixa.keys();
    await Promise.all(todas.slice(0, Math.max(0, todas.length - MAX_CAPAS)).map(k => caixa.delete(k)));
  }).catch(() => {});
  return r;
}
// se uma falhar, a instalação segue e ela é buscada no primeiro uso
const guardarBibliotecas = () => caches.open(LEITORES).then(c => Promise.allSettled([...BIBLIOTECAS, DA_CONTA].map(u => c.match(u).then(tem => tem || c.add(u)))));

// Uma versão nova assume na hora, e sempre confere com o servidor: nunca mistura arquivo velho com novo.
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE)
  .then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' }))))
  .then(guardarBibliotecas)
  .then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(nomes => Promise.all(nomes.filter(n => n !== CACHE && n !== LEITORES && n !== CAPAS).map(n => caches.delete(n))))
  .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (DE_LEITOR.test(e.request.url)) return e.respondWith(caches.open(LEITORES).then(c => c.match(e.request.url).then(tem => tem
    || fetch(e.request).then(r => { if (r.ok) c.put(e.request.url, r.clone()); return r; }))));
  // versão que muda com o tempo: responde com a guardada e busca a nova por trás
  if (e.request.url === DA_CONTA) {
    const guardada = caches.open(LEITORES).then(c => c.match(DA_CONTA));
    const nova = fetch(DA_CONTA, { mode: 'cors' }).then(async r => { if (r.ok) await (await caches.open(LEITORES)).put(DA_CONTA, r.clone()); return r; });
    e.waitUntil(nova.catch(() => {}));
    return e.respondWith(guardada.then(tem => tem || nova));
  }
  if (e.request.destination === 'image' && DE_CAPA.test(e.request.url)) return e.respondWith(capaGuardada(e.request));
  if (new URL(e.request.url).origin !== location.origin) return;
  if (new URL(e.request.url).pathname.includes('/demo-viagem/') || /\/viagem\/[^/]+\.mp4$/.test(new URL(e.request.url).pathname)) return; // vídeo e cena de demonstração vão direto à internet
  // as imagens do app só mudam junto com a versão: a guardada responde sem esperar a internet
  if (/\.(jpg|png|webp)$/.test(new URL(e.request.url).pathname)) return e.respondWith(caches.open(CACHE)
    .then(c => c.match(e.request, { ignoreSearch: true })).then(tem => tem || fetch(e.request)));
  // Rede primeiro, para receber atualizações; cache quando estiver offline.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
