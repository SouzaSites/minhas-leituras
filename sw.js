// Guarda o app no celular para abrir sem internet (a busca continua precisando dela).
const CACHE = 'leituras-v120';
// bibliotecas do leitor: versão fixa, então uma vez baixadas valem para sempre (inclusive sem internet)
const LEITORES = 'leituras-leitores-1';
const DE_LEITOR = /^https:\/\/cdn\.jsdelivr\.net\/npm\/(pdfjs-dist@4\.10\.38|epubjs@0\.3\.93|jszip@3\.10\.1)\//;
const ARQUIVOS = ['./', 'index.html', 'estilo.css', 'design.css', 'app.js', 'diario.js', 'caderno.js', 'cartao-citacao.js', 'tempo.js', 'leitura.js', 'player.js', 'atividade.js', 'calendario.js', 'retrospectiva.js', 'metricas.js', 'estante.js', 'jornada.js', 'inicio.js', 'conquistas.js', 'biblioteca.js', 'nebulosa.jpg', 'central.js', 'telas.js', 'vitrine.js', 'perfil.js', 'sincronia.js', 'conta.js', 'config.js', 'universo.js', 'terra.jpg', 'anel.jpg', 'manifest.json', 'icone-180.png', 'icone-512.png', 'leitor.css', 'digital.js', 'arquivos.js', 'motores.js', 'leitor.js'];

const CDN = 'https://cdn.jsdelivr.net/npm/';
const BIBLIOTECAS = ['pdfjs-dist@4.10.38/legacy/build/pdf.min.mjs', 'pdfjs-dist@4.10.38/legacy/build/pdf.worker.min.mjs', 'jszip@3.10.1/dist/jszip.min.js', 'epubjs@0.3.93/dist/epub.min.js'].map(a => CDN + a);
// se uma falhar, a instalação segue e ela é buscada no primeiro uso
const guardarBibliotecas = () => caches.open(LEITORES).then(c => Promise.allSettled(BIBLIOTECAS.map(u => c.match(u).then(tem => tem || c.add(u)))));

// Uma versão nova assume na hora, e sempre confere com o servidor: nunca mistura arquivo velho com novo.
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE)
  .then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' }))))
  .then(guardarBibliotecas)
  .then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(nomes => Promise.all(nomes.filter(n => n !== CACHE && n !== LEITORES).map(n => caches.delete(n))))
  .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (DE_LEITOR.test(e.request.url)) return e.respondWith(caches.open(LEITORES).then(c => c.match(e.request.url).then(tem => tem
    || fetch(e.request).then(r => { if (r.ok) c.put(e.request.url, r.clone()); return r; }))));
  if (new URL(e.request.url).origin !== location.origin) return;
  // Rede primeiro, para receber atualizações; cache quando estiver offline.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
