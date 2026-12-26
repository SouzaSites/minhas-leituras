// Guarda o app no celular para abrir sem internet (a busca continua precisando dela).
const CACHE = 'leituras-v119';
const ARQUIVOS = ['./', 'index.html', 'estilo.css', 'design.css', 'app.js', 'diario.js', 'caderno.js', 'cartao-citacao.js', 'tempo.js', 'leitura.js', 'player.js', 'atividade.js', 'calendario.js', 'retrospectiva.js', 'metricas.js', 'estante.js', 'jornada.js', 'inicio.js', 'conquistas.js', 'biblioteca.js', 'nebulosa.jpg', 'central.js', 'telas.js', 'vitrine.js', 'perfil.js', 'sincronia.js', 'conta.js', 'config.js', 'universo.js', 'terra.jpg', 'anel.jpg', 'manifest.json', 'icone-180.png', 'icone-512.png'];

// Uma versão nova assume na hora, e sempre confere com o servidor: nunca mistura arquivo velho com novo.
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE)
  .then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' }))))
  .then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(nomes => Promise.all(nomes.filter(n => n !== CACHE).map(n => caches.delete(n))))
  .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (new URL(e.request.url).origin !== location.origin) return;
  // Rede primeiro, para receber atualizações; cache quando estiver offline.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
