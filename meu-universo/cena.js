/* Meu Universo: cada livro é um mundo que muda conforme a leitura avança. Com ?demo, cinco livros inventados.
   As superfícies foram feitas no Blender (arte-fonte/universo_texturas.py); aqui o Three.js ilumina e move. */
import * as THREE from './lib/three.module.js';
import { TIPOS, mundosDe, mapear, novidades, estadoDe } from './dados.js';

const $ = s => document.querySelector(s);
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const DEMO = new URLSearchParams(location.search).has('demo');
const guardado = (chave, v) => {
  try { if (v === undefined) return JSON.parse(localStorage.getItem(chave) || 'null'); localStorage.setItem(chave, JSON.stringify(v)); } catch { return null; }
};

/* o que cada tipo de mundo é, e onde fica cada lugar de uma região */
const MODELOS = {
  gigante: { ar: '#ffcf96', capa: ['#4a2f4f', '#e2b47a'], incl: [.34, 0, .16] },
  oceano: { ar: '#58b8ff', capa: ['#06284f', '#49c6d8'], incl: [.3, 0, -.22], nuvens: 'nuvens-oceano', brilho: 'oceano-brilho' },
  violeta: { ar: '#b07cff', capa: ['#1b0a45', '#a873ef'], incl: [.18, 0, .3], nuvens: 'nuvens-finas', luz: 'violeta-luz' },
  deserto: { ar: '#ffaa5c', capa: ['#43180f', '#e9a552'], incl: [.22, 0, .12], nuvens: 'nuvens-finas' },
  rochoso: { ar: '#9fb2d8', capa: ['#22212a', '#b9ab98'], incl: [.1, 0, -.1] },
};
const LUGARES = [
  { r: 2.05, empe: V(.5, 4.3, -3), deitado: V(-4.4, .6, -2.4) }, { r: 1.12, empe: V(-1.75, .55, .6), deitado: V(-.4, 1, .5) },
  { r: .9, empe: V(1.3, -.75, -.9), deitado: V(2.6, -.1, -.8) }, { r: 1.14, empe: V(1.55, -3.75, .9), deitado: V(5.4, .9, .9) },
  { r: .9, empe: V(-1.45, -4.55, -.4), deitado: V(8.2, -.1, -.2) },
];
const INVENTADOS = [
  { id: 'd1', titulo: 'Cartas de Saturnino', autor: 'Helena Prado', p: 1, paginas: 612, tipo: 'gigante' },
  { id: 'd2', titulo: 'O Farol Submerso', autor: 'Tiago Amaral', p: .62, paginas: 348, tipo: 'oceano', serie: { chave: 'mares', nome: 'Marés', volume: 1 } },
  { id: 'd3', titulo: 'A Maré Violeta', autor: 'Tiago Amaral', p: .18, paginas: 402, tipo: 'violeta', serie: { chave: 'mares', nome: 'Marés', volume: 2 } },
  { id: 'd4', titulo: 'Sal e Silêncio', autor: 'Nádia Ferraz', p: .41, paginas: 521, tipo: 'deserto' },
  { id: 'd5', titulo: 'Atlas das Pequenas Ruínas', autor: 'Caio Bentes', p: 1, paginas: 274, tipo: 'rochoso' },
].map((l, i) => ({ ...l, status: l.p >= 1 ? 'lido' : 'lendo', pagina: Math.round(l.p * l.paginas), matiz: 0, giro: i * 1.9, tombo: 0, porte: 1 }));
const meus = DEMO ? null : guardado('minhas-leituras');
const origem = DEMO ? INVENTADOS : mundosDe(meus);
const mapa = DEMO ? Object.fromEntries(origem.map((l, i) => [l.id, [0, i]])) : mapear(origem, guardado('universo-mapa'));
if (!DEMO && origem.length) guardado('universo-mapa', mapa);
const usadas = [...new Set(origem.map(l => mapa[l.id][0]))].sort((a, b) => a - b); // regiões que ficaram vazias são puladas
const LIVROS = origem.map(l => {
  const [r, s] = mapa[l.id], lugar = LUGARES[s];
  return { ...MODELOS[l.tipo], ...l, tex: l.tipo, regiao: usadas.indexOf(r), vaga: s, r: (l.tipo === 'gigante' ? (s ? lugar.r * .9 : lugar.r) : Math.min(lugar.r, 1.6)) * l.porte, anel: s ? .78 : 1, empe: lugar.empe, deitado: lugar.deitado, pos: lugar.empe.clone() };
}).sort((a, b) => a.regiao - b.regiao || a.vaga - b.vaga);
const REGIOES = Math.max(1, usadas.length);
/* abre onde está a leitura mais recente */
const recente = [...(meus?.sessoes || [])].sort((a, b) => (b.fim || 0) - (a.fim || 0)).map(x => LIVROS.find(l => l.id === x.livro)).find(Boolean)
  || LIVROS.find(l => l.status === 'lendo') || LIVROS[0];
let regiao = recente?.regiao || 0;
const nomeDaRegiao = r => {
  const nela = LIVROS.filter(l => l.regiao === r), s = nela[0]?.serie;
  return s && nela.length > 1 && nela.every(l => l.serie?.chave === s.chave) ? `Sistema ${s.nome}` : `Região ${r + 1}`;
};
/* livros que ainda não tinham aparecido aqui ganham estreia */
const conhecidos = DEMO ? null : guardado('universo-conhecidos') || (guardado('universo-visto') && Object.keys(guardado('universo-visto')));
const estreias = conhecidos ? LIVROS.filter(l => !conhecidos.includes(l.id)).sort((a, b) => b.adicionado - a.adicionado).slice(0, 3) : [];

/* o que já foi visto: só para perceber o que mudou. Os dados de leitura nunca são tocados. */
const visto = DEMO ? null : guardado('universo-visto');
const revelados = new Set(DEMO ? ['d1', 'd5'] : guardado('universo-revelados') || []);
const mudou = new Map(novidades(LIVROS, visto).map(n => [n.id, n]));
const SOL = V(-.75, .42, .52).normalize();

$('#sub').innerHTML = DEMO ? 'Livros inventados · <a href="index.html">ver os meus</a>'
  : !LIVROS.length ? 'Nenhum livro ainda' : `${LIVROS.length === 1 ? '1 livro, 1 mundo' : `${LIVROS.length} livros, ${LIVROS.length} mundos`} · <a href="index.html?demo">demonstração</a>`;

/* ---------- o desenhista ---------- */
let desenhista;
try {
  desenhista = new THREE.WebGLRenderer({ canvas: $('#cena'), antialias: true, powerPreference: 'high-performance' });
  if (!desenhista.capabilities.isWebGL2) throw new Error('sem WebGL2');
} catch (e) { semTresDimensoes(); throw e; }
$('#cena').addEventListener('webglcontextlost', e => { e.preventDefault(); semTresDimensoes(); });
desenhista.debug.onShaderError = () => setTimeout(semTresDimensoes);
desenhista.outputColorSpace = THREE.LinearSRGBColorSpace; // as cores já vêm prontas para a tela
let nitidez = Math.min(devicePixelRatio, 2);
const nitidezAgora = () => abertura ? Math.min(nitidez, 1.5) : nitidez;

const cena = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, .1, 600);

function semTresDimensoes() {
  document.body.classList.remove('abrindo', 'focado');
  for (const s of ['#cena', '#nomes', '#rodape', '#pular', '#cartao', '#veu']) $(s).hidden = true;
  $('#plano').hidden = false;
  $('#plano').innerHTML = `<img src="plano.webp" alt="Mundos vistos de longe"><ul>${LIVROS.map(l =>
    `<li><b>${esc(l.titulo)}</b><small>${esc(l.autor)} · ${Math.round(l.p * 100)}% lido · ${estadoDe(l.tipo, l.p)}</small></li>`).join('')}</ul>`;
}

/* ---------- imagens ---------- */
const carregador = new THREE.TextureLoader();
const textura = (nome, cor) => new Promise((ok, erro) => carregador.load(`tex/${nome}.webp`, t => {
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = Math.min(8, desenhista.capabilities.getMaxAnisotropy());
  ok(t);
}, undefined, erro));
const lisa = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
const PRETO = lisa(0, 0, 0), PLANO = lisa(128, 128, 255);

/* ---------- planetas ---------- */
const VERT = `
varying vec2 vUv; varying vec3 vN, vW, vP, vT;
void main(){ vUv = uv; vP = normalize(position); vN = normalize(mat3(modelMatrix) * normal);
  vT = mat3(modelMatrix) * vec3(vP.z, 0., -vP.x + 1e-5);
  vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const RUIDO = `
float sorteio(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float nz(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(sorteio(i), sorteio(i + vec3(1,0,0)), f.x), mix(sorteio(i + vec3(0,1,0)), sorteio(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(sorteio(i + vec3(0,0,1)), sorteio(i + vec3(1,0,1)), f.x), mix(sorteio(i + vec3(0,1,1)), sorteio(i + vec3(1,1,1)), f.x), f.y), f.z); }
float regioes(vec3 p){ return nz(p) * .57 + nz(p * 2.1) * .29 + nz(p * 4.3) * .14; }
vec3 matizar(vec3 c, float a){ const vec3 k = vec3(.57735); return max(c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1. - cos(a)), 0.); }
`;

/* tipo: 0 gigante, 1 oceano, 2 violeta, 3 deserto, 4 rochoso. vivo = quanto foi lido; fim = revelação final. */
const SUPERFICIE = RUIDO + `
uniform sampler2D mapa, relevo, brilho, luz, nuvens;
uniform vec3 sol, ar, centro, eixo; uniform float vivo, fim, tipo, matiz, semente, tempo, giroNuvem, forcaNuvem, raio, temAnel, escAnel;
varying vec2 vUv; varying vec3 vN, vW, vP, vT;
void main(){
  vec3 N = normalize(vN);
  vec3 T = normalize(vT);
  vec3 B = normalize(cross(N, T));
  vec3 m = texture2D(relevo, vUv).xyz * 2. - 1.;
  vec3 n = normalize(T * m.x + B * m.y + N * m.z);
  vec3 ver = normalize(cameraPosition - vW);
  float dia = smoothstep(-.12, .22, dot(N, sol));
  float noite = 1. - dia;
  float dif = max(dot(n, sol), 0.) * dia;
  vec3 base = texture2D(mapa, vUv).rgb;
  float tom = dot(base, vec3(.3, .58, .12));
  float p = vivo;
  float reg = clamp((regioes(vP * 2.4 + semente) - .25) * 2., 0., 1.);
  float acordou = smoothstep(-.06, .06, p * 1.12 - .06 - reg);            // a leitura chega a um pedaço de cada vez
  /* a revelação final varre o planeta de um lado ao outro */
  float onde = dot(vP, vec3(.55, .62, .56));
  float frente = 1.15 - fim * 2.45;
  float aqui = smoothstep(frente, frente + .18, onde);
  vec3 cor = mix(vec3(tom) * vec3(.82, .86, 1.), matizar(base, matiz), .14 + .86 * p);
  vec3 acende = vec3(0.);
  float agua = 0.;
  float lon = atan(vP.z, vP.x);
  float polo = smoothstep(.55, .76, abs(vP.y)) * (1. - smoothstep(.86, .97, abs(vP.y)));
  vec3 aurora = mix(vec3(.2, 1., .7), vec3(.75, .4, 1.), nz(vP * 3. + tempo * .12)) * polo * (.45 + .55 * sin(lon * 11. + tempo * 1.3 + nz(vP * 5.) * 7.));
  aurora = max(aurora, 0.) * (.25 + .9 * noite);

  if (tipo < .5) {                       // gigante: as cores se espalham do equador para os polos
    float chegou = 1. - smoothstep(p * 1.25 - .16, p * 1.25, abs(vP.y) + (reg - .5) * .22);
    cor = mix(vec3(mix(.42, tom, .35)) * vec3(.9, .88, 1.), matizar(base, matiz), max(chegou, aqui * .4));
    acende += aurora * aqui * .65;
  } else if (tipo < 1.5) {               // oceano: o gelo recua, depois as cidades acendem na costa
    float gelo = smoothstep(-.07, .07, abs(vP.y) + (reg - .5) * .6 - (p * 1.16 - .06));
    cor = mix(cor, vec3(.7, .79, .9) * (.78 + .42 * nz(vP * 13.)), gelo);
    agua = texture2D(brilho, vUv).r * (1. - gelo);
    float cidade = (1. - step(.3, texture2D(brilho, vUv).r)) * (1. - gelo) * step(.66, nz(vP * 34.)) * step(reg, (p - .45) * 1.9);
    acende += vec3(1., .76, .36) * cidade * noite * (1.1 + aqui);
    acende += aurora * aqui * .9;
  } else if (tipo < 2.5) {               // violeta: os veios acendem região por região
    float veio = texture2D(luz, vUv).r;
    acende += vec3(.45, .95, 1.) * veio * acordou * (.3 + .95 * noite) * 1.25;
    float cristal = smoothstep(.3, .62, tom);
    float pulso = .75 + .25 * sin(tempo * 1.7 + reg * 9.);
    acende += vec3(.82, .4, 1.) * cristal * aqui * (.22 + .5 * noite) * pulso + vec3(.6, 1., 1.) * veio * aqui * pulso;
  } else if (tipo < 3.5) {               // deserto: a água volta aos vales e as margens ficam verdes
    cor = mix(vec3(tom) * vec3(1.02, .8, .6), matizar(base, matiz), .35 + .65 * p);
    float vale = 1. - smoothstep(.2, .4, tom);
    float margem = (1. - smoothstep(.3, .52, tom)) * (1. - vale);
    float molhado = acordou * step(.001, p);
    cor = mix(cor, vec3(.02, .26, .36), vale * molhado);
    cor = mix(cor, vec3(.13, .34, .15) * (.6 + .8 * nz(vP * 22.)), margem * molhado * smoothstep(.3, .75, p) * .85);
    agua = vale * molhado;
    acende += vec3(1., .72, .3) * pow(max(dot(N, sol), 0.), 2.) * aqui * .07;
  } else {                               // rochoso: brasas nas crateras; no fim, rios de fogo
    float brasa = smoothstep(.6, .8, nz(vP * 8. + semente)) * (1. - smoothstep(.2, .5, tom));
    acende += vec3(1., .46, .1) * brasa * acordou * step(.001, p) * (.2 + noite) * .9;
    float rio = 1. - smoothstep(.006, .03, abs(regioes(vP * 3.1 + semente + 4.) - .5));
    acende += vec3(1., .5, .12) * rio * aqui * (.45 + .8 * noite) * (.8 + .2 * sin(tempo * 2. + reg * 12.));
  }

  float sombra = forcaNuvem * texture2D(nuvens, vUv + vec2(giroNuvem - .006, .004)).r;
  vec3 c = cor * (dif * 1.3 * (1. - sombra * .5) + vec3(.035, .045, .09));
  c += vec3(1., .9, .7) * agua * pow(max(dot(N, normalize(sol + ver)), 0.), 70.) * .9 * dia * (1. - sombra);
  c += acende;
  if (temAnel > 0.) {
    float t = dot(centro - vW, eixo) / dot(sol, eixo);
    if (t > 0.) { float d = length(vW + sol * t - centro) / raio / escAnel;
      c *= 1. - temAnel * .6 * smoothstep(1.32, 1.45, d) * (1. - smoothstep(2.15, 2.32, d)) * (1. - .7 * smoothstep(.03, .0, abs(d - 1.86))); }
  }
  /* o ar na borda, e a linha de luz da revelação */
  float borda = pow(1. - max(dot(N, ver), 0.), 2.6);
  c += mix(vec3(.4, .46, .62), ar, p) * borda * smoothstep(-.35, .5, dot(N, sol)) * (.25 + .9 * p);
  c += vec3(1., .45, .2) * borda * smoothstep(.3, 0., abs(dot(N, sol))) * .18 * p;
  c += vec3(1., .92, .72) * exp(-abs(onde - frente - .07) * 15.) * step(.002, fim) * step(fim, .998) * 1.4;
  gl_FragColor = vec4(c, 1.);
}`;

const NUVENS = `
uniform sampler2D nuvens; uniform vec3 sol; uniform float giroNuvem, forcaNuvem;
varying vec2 vUv; varying vec3 vN, vW, vP;
void main(){
  float a = texture2D(nuvens, vUv + vec2(giroNuvem, 0.)).r;
  float d = dot(normalize(vN), sol);
  vec3 c = mix(vec3(1., .55, .35), vec3(1.), smoothstep(0., .35, d)) * (smoothstep(-.15, .6, d) * 1.05 + .04);
  gl_FragColor = vec4(c, a * forcaNuvem);
}`;

const HALO = `
uniform vec3 sol, ar; uniform float vivo, fim;
varying vec2 vUv; varying vec3 vN, vW, vP;
void main(){
  vec3 N = normalize(vN), ver = normalize(cameraPosition - vW);
  float q = max(dot(-N, ver), 0.);          // 0 na beirada de fora, cresce em direção ao planeta
  float f = pow(smoothstep(0., .42, q), 2.2);
  float lado = smoothstep(-.45, .75, dot(N, sol));
  gl_FragColor = vec4(mix(vec3(.4, .46, .62), ar, vivo) * f * (.08 + lado) * (.22 + .85 * vivo + .35 * fim), 1.);
}`;

/* anéis: a faixa é desenhada aqui mesmo, um fio de cada vez */
function faixaDosAneis() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 4;
  const g = c.getContext('2d');
  let s = 9;
  const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const tons = ['214,182,140', '240,222,190', '160,130,120', '196,160,150', '232,200,150'];
  for (let x = 0; x < 1024;) {
    const l = 1 + Math.floor(sorte() * sorte() * 22), u = x / 1024;
    let a = .15 + sorte() * .8;
    if (u > .60 && u < .66) a *= .08;           // a grande fenda
    if (u < .14) a *= .35;
    g.fillStyle = `rgba(${tons[Math.floor(sorte() * tons.length)]},${a * Math.min(1, (1 - u) * 9)})`;
    g.fillRect(x, 0, l, 4); x += l;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}
const ANEL_VERT = `
varying float vR; varying vec3 vW; uniform float raio;
void main(){ vR = length(position.xy); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const ANEL = `
uniform sampler2D mapa; uniform vec3 sol, centro; uniform float raio, forca, cresce;
varying float vR; varying vec3 vW;
float sorte(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float grao(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(sorte(i), sorte(i + vec2(1, 0)), f.x), mix(sorte(i + vec2(0, 1)), sorte(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec4 f = texture2D(mapa, vec2((vR - 1.32) / (2.32 - 1.32), .5));
  vec3 oc = vW - centro; float b = dot(oc, sol), h = b * b - (dot(oc, oc) - raio * raio);
  float sombra = (h > 0. && -b > 0.) ? smoothstep(0., raio * raio * .12, h) : 0.;
  float perto = 1. - smoothstep(2., 9., distance(cameraPosition, vW));
  float pedrinhas = mix(1., .45 + 1.1 * smoothstep(.3, .75, grao(vW.xz * 26.)), perto);
  float ate = 1. - smoothstep(cresce - .08, cresce, vR);
  gl_FragColor = vec4(f.rgb * (1.15 - .95 * sombra), f.a * forca * pedrinhas * ate);
}`;

const aleatorio = semente => () => (semente = (semente * 16807) % 2147483647) / 2147483647;
const mundos = [];
const esfera = new THREE.SphereGeometry(1, 96, 64);

let aneisFeitos;
function criarMundo(l, i) {
  const grupo = new THREE.Group(); grupo.position.copy(l.pos);
  const inclinado = new THREE.Group(); inclinado.rotation.set(l.incl[0] + l.tombo, l.incl[1], l.incl[2] + l.tombo * .6); grupo.add(inclinado);
  const corDoAr = new THREE.Color().setStyle(l.ar, THREE.LinearSRGBColorSpace).offsetHSL(-l.matiz / 6.283, 0, 0);
  const u = {
    mapa: { value: PRETO }, relevo: { value: PLANO }, brilho: { value: PRETO }, luz: { value: PRETO }, nuvens: { value: PRETO },
    sol: { value: SOL }, ar: { value: corDoAr }, vivo: { value: l.p }, fim: { value: l.p >= 1 && revelados.has(l.id) ? 1 : 0 },
    tipo: { value: TIPOS.indexOf(l.tipo) }, matiz: { value: l.matiz }, semente: { value: l.giro }, tempo,
    giroNuvem: { value: 0 }, forcaNuvem: { value: 0 }, raio: { value: l.r }, centro: { value: l.pos }, eixo: { value: V(0, 1, 0).applyEuler(inclinado.rotation) }, temAnel: { value: 0 }, escAnel: { value: l.anel },
  };
  const material = (frag, extra) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: frag, ...extra });
  const corpo = new THREE.Mesh(esfera, material(SUPERFICIE));
  corpo.scale.setScalar(l.r); corpo.rotation.y = l.giro;
  if (l.espelho) corpo.rotation.z = Math.PI; // de cabeça para baixo: outro desenho de terras e faixas
  inclinado.add(corpo);
  const halo = new THREE.Mesh(esfera, material(HALO, { side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(l.r * 1.095); inclinado.add(halo);
  let ceuNuvem = null;
  if (l.nuvens) {
    ceuNuvem = new THREE.Mesh(esfera, material(NUVENS, { transparent: true, depthWrite: false }));
    ceuNuvem.scale.setScalar(l.r * 1.014); ceuNuvem.rotation.copy(corpo.rotation); inclinado.add(ceuNuvem);
  }
  const m = { l, grupo, inclinado, corpo, ceuNuvem, u, luas: [], aneis: null };

  if (l.tipo === 'gigante') { // só o gigante ganha anéis: eles se formam com a leitura
    const mat = new THREE.ShaderMaterial({
      uniforms: { mapa: { value: aneisFeitos ||= faixaDosAneis() }, sol: { value: SOL }, centro: { value: l.pos }, raio: { value: l.r }, forca: { value: 0 }, cresce: { value: 1.32 } },
      vertexShader: ANEL_VERT, fragmentShader: ANEL, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    });
    m.aneis = new THREE.Mesh(new THREE.RingGeometry(1.32, 2.32, 180, 1), mat);
    m.aneis.scale.setScalar(l.r * l.anel); m.aneis.rotation.x = -Math.PI / 2; inclinado.add(m.aneis);
    m.po = poeira(2600, 515, k => l.r * l.anel * (1.4 + k() * .88), .07, '#f3ddb8', .03);
    inclinado.add(m.po);
  }
  if (l.tipo === 'rochoso') { // fragmentos soltos que vão se juntando em luas
    m.cacos = poeira(700, 31 + i, k => l.r * (1.45 + k() * 1.0), .5 * l.r, '#cfc6bb', .05);
    m.cacos.rotation.z = -.25; grupo.add(m.cacos);
  }
  m.nome = document.createElement('span');
  if (l.serie) m.nome.className = 'serie';
  m.nome.innerHTML = rotulo(l);
  $('#nomes').append(m.nome);
  cena.add(grupo);
  mundos.push(m);
  return m;
}

/* os mundos de uma região só são montados quando ela é visitada: cem livros não pesam mais que cinco */
const feitas = new Set();
let imagens, moldesDeLua;
function garantir(r) {
  if (feitas.has(r)) return;
  feitas.add(r);
  for (const l of LIVROS.filter(l => l.regiao === r)) {
    const m = criarMundo(l);
    m.u.mapa.value = imagens.get(l.tex); m.u.relevo.value = imagens.get(l.tex + '-n');
    for (const k of ['brilho', 'luz', 'nuvens']) if (l[k]) m.u[k].value = imagens.get(l[k]);
    porLuas(m);
    const n = mudou.get(l.id);
    if (n?.cresceu != null) { m.u.vivo.value = n.cresceu; m.u.fim.value = 0; crescendo.set(m, { de: n.cresceu, ate: l.p, t: 0 }); }
    if (estreias.includes(l)) m.grupo.scale.setScalar(.001);
  }
}
function poeira(n, semente, raio, altura, cor, tamanho) {
  const s = aleatorio(semente), onde = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) { const a = s() * Math.PI * 2, r = raio(s); onde.set([Math.cos(a) * r, (s() - .5) * altura, Math.sin(a) * r], k * 3); }
  return new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(onde, 3)),
    new THREE.PointsMaterial({ color: cor, size: tamanho, map: brilhinho(), transparent: true, opacity: 0, depthWrite: false }));
}

/* as luas: pedras de verdade, moldadas no Blender */
const LUA = `
uniform sampler2D mapa; uniform vec3 sol;
varying vec3 vN, vW, vP;
void main(){
  float u1 = atan(vP.z, vP.x) / 6.2831853, u2 = fract(u1 + .5) - .5;
  vec2 uv = vec2(fwidth(u1) <= fwidth(u2) + 1e-5 ? u1 : u2, asin(clamp(vP.y, -1., 1.)) / 3.14159265 + .5);
  float d = max(dot(normalize(vN), sol), 0.);
  gl_FragColor = vec4(texture2D(mapa, uv).rgb * (d * 1.4 + vec3(.04, .05, .09)), 1.);
}`;
const LUA_VERT = `
varying vec3 vN, vW, vP;
void main(){ vP = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

async function criarLuas(mapa) {
  const formas = await Promise.all([1, 2].map(i => fetch(`tex/lua${i}.json`).then(r => r.json())));
  const geo = formas.map(f => new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(f.p, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(f.n, 3)));
  const mat = new THREE.ShaderMaterial({ uniforms: { mapa: { value: mapa }, sol: { value: SOL } }, vertexShader: LUA_VERT, fragmentShader: LUA });
  moldesDeLua = { geo, mat };
}
function porLuas(m) {
  if (m.l.tipo !== 'rochoso') return;
  const { geo, mat } = moldesDeLua, i = m.l.vaga;
  for (let k = 0; k < 2; k++) {
    const lua = new THREE.Mesh(geo[(i + k) % 2], mat);
    lua.userData = { a: k * 2.4 + m.l.giro, vel: .22 - k * .05, dist: m.l.r * (1.6 + k * .42), alto: .28 - k * .34, nasce: [.18, .55][k], tam: m.l.r * (.17 - k * .045) };
    m.grupo.add(lua); m.luas.push(lua);
  }
}

/* ---------- céu ---------- */
let brilho_;
function brilhinho() {
  if (brilho_) return brilho_;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, '#fff'); d.addColorStop(.18, '#ffffffcc'); d.addColorStop(.45, '#ffffff30'); d.addColorStop(1, '#ffffff00');
  g.fillStyle = d; g.fillRect(0, 0, 64, 64);
  brilho_ = new THREE.CanvasTexture(c); brilho_.colorSpace = THREE.NoColorSpace;
  return brilho_;
}

const tempo = { value: 0 }, escalaEstrela = { value: 1 };
function estrelas(n, de, ate, menor, maior, semente) {
  const s = aleatorio(semente), pos = new Float32Array(n * 3), cor = new Float32Array(n * 3), tam = new Float32Array(n), fase = new Float32Array(n);
  const tons = [[1, 1, 1], [.75, .84, 1], [1, .9, .72], [.86, .76, 1]];
  for (let i = 0; i < n; i++) {
    const z = s() * 2 - 1, a = s() * Math.PI * 2, q = Math.sqrt(1 - z * z), r = de + s() * (ate - de);
    pos.set([q * Math.cos(a) * r, z * r, q * Math.sin(a) * r], i * 3);
    cor.set(tons[Math.floor(s() * tons.length)], i * 3);
    tam[i] = menor + s() * s() * s() * (maior - menor); fase[i] = s() * 6.28;
  }
  const g = new THREE.BufferGeometry();
  for (const [nome, v, k] of [['position', pos, 3], ['cor', cor, 3], ['tam', tam, 1], ['fase', fase, 1]]) g.setAttribute(nome, new THREE.BufferAttribute(v, k));
  const m = new THREE.ShaderMaterial({
    uniforms: { tempo, escala: escalaEstrela }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 cor; attribute float tam, fase; uniform float tempo, escala; varying vec4 vC;
      void main(){ vC = vec4(cor, .62 + .38 * sin(tempo * (.5 + fract(fase) * 1.4) + fase));
        vec4 v = modelViewMatrix * vec4(position, 1.); gl_PointSize = tam * escala; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec4 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., 0., d); gl_FragColor = vec4(vC.rgb, a * a * vC.a); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; cena.add(p); return p;
}

/* nuvens de gás soltas no espaço: é por dentro delas que a abertura passa */
function fumaca(semente) {
  const s = aleatorio(semente), c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 190; i++) {
    const a = s() * 6.28, d = Math.pow(s(), .8) * 92, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * .7, r = 8 + s() * s() * 46;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,255,255,${.02 + s() * .06})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}
const gases = [];
function gas() {
  const formas = [fumaca(5), fumaca(23), fumaca(71)], s = aleatorio(404);
  const por = (x, y, z, tam, cor, forca) => {
    const m = new THREE.SpriteMaterial({ map: formas[gases.length % 3], color: new THREE.Color().setStyle(cor, THREE.LinearSRGBColorSpace), transparent: true, opacity: forca, depthWrite: false, blending: THREE.AdditiveBlending, rotation: s() * 6.28 });
    const sp = new THREE.Sprite(m); sp.position.set(x, y, z); sp.scale.setScalar(tam); sp.userData.forca = forca; cena.add(sp); gases.push(sp);
  };
  /* ao fundo dos mundos */
  por(-9, 6, -20, 26, '#5b3bc4', .34); por(11, -4, -24, 30, '#1f4fbf', .34); por(-5, -11, -16, 18, '#8c3aa8', .25);
  por(7, 10, -30, 24, '#c28a46', .2); por(0, 0, -34, 46, '#27307f', .35);
  /* no caminho da abertura */
  const cores = ['#6a46d8', '#2f6fe0', '#a44fc9', '#d49a55'];
  for (let i = 0; i < 26; i++) { por(-6 + s() * 16, 1 + s() * 10, 14 + s() * 44, 6 + s() * 9, cores[i % 4], .22 + s() * .24); gases.at(-1).userData.passagem = true; }
}

/* galáxias distantes e algumas estrelas fortes: o céu fica cheio mesmo com um livro só */
function galaxia(semente, tom) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), s = aleatorio(semente);
  const meio = g.createRadialGradient(128, 128, 0, 128, 128, 56);
  meio.addColorStop(0, '#fff6e0'); meio.addColorStop(.25, tom + 'aa'); meio.addColorStop(1, tom + '00');
  g.fillStyle = meio; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const d = Math.pow(s(), .7) * 116, a = d * .055 + (i % 2) * Math.PI + (s() - .5) * (1.1 - d / 160);
    g.fillStyle = s() < .8 ? tom : '#ffffff';
    g.globalAlpha = (1 - d / 124) * (.25 + s() * .6);
    g.fillRect(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 1 + s() * 1.6, 1 + s() * 1.6);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}
function cruz() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.drawImage(brilhinho().image, 40, 40, 48, 48);
  for (const [w, h] of [[128, 2], [2, 128]]) {
    const d = g.createRadialGradient(64, 64, 0, 64, 64, 64); d.addColorStop(0, '#ffffffcc'); d.addColorStop(1, '#ffffff00');
    g.fillStyle = d; g.fillRect(64 - w / 2, 64 - h / 2, w, h);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}
function enfeites() {
  const por = (mapa, x, y, z, larga, alta, forca, gira = 0, cor = '#ffffff') => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mapa, color: new THREE.Color().setStyle(cor, THREE.LinearSRGBColorSpace), opacity: forca, rotation: gira, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.set(x, y, z); s.scale.set(larga, alta, 1); cena.add(s);
  };
  por(galaxia(91, '#9db4ff'), 7.5, 9, -30, 13, 5.5, .8, .5);
  por(galaxia(47, '#d8a0ff'), -10, -8, -34, 11, 5, .65, -.7);
  por(galaxia(13, '#ffd59a'), -12, 13, -46, 9, 6, .55, 1.2);
  const estrela = cruz(), s = aleatorio(222);
  for (let i = 0; i < 16; i++) por(estrela, (s() - .5) * 30, (s() - .5) * 36, -14 - s() * 24, .9 + s() * 1.8, .9 + s() * 1.8, .35 + s() * .45, 0, ['#cfe0ff', '#fff0d0', '#e8d0ff'][i % 3]);
}
/* cada região tem o seu tom de nebulosa */
function tingir() {
  const volta = ((regiao * .137) % 1) - (regiao % 2 ? .12 : 0);
  for (const s of gases) {
    s.userData.cor ||= s.material.color.clone();
    s.material.color.copy(s.userData.cor).offsetHSL(regiao ? volta * .5 : 0, 0, 0);
  }
}

let fundoCeu;
function ceuDistante(t) {
  fundoCeu = new THREE.Mesh(new THREE.SphereGeometry(280, 48, 32), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, depthWrite: false }));
  fundoCeu.material.color.setScalar(.62); fundoCeu.rotation.set(.5, 1.2, .35); fundoCeu.renderOrder = -1; cena.add(fundoCeu);
}
function solDistante() {
  for (const [tam, forca, cor] of [[46, .5, '#ffcf8a'], [13, .9, '#fff1d0']]) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilhinho(), color: new THREE.Color().setStyle(cor, THREE.LinearSRGBColorSpace), opacity: forca, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.set(-42, 30, -48); s.scale.setScalar(tam); cena.add(s);
  }
}

/* a órbita que liga os livros de uma mesma série */
function ligarDois(a, b) {
  const meio = a.l.pos.clone().add(b.l.pos).multiplyScalar(.5), eixo = a.l.pos.clone().sub(b.l.pos);
  const raio = eixo.length() / 2, x = eixo.normalize(), z = V(.1, .35, 1).cross(x).normalize().cross(x).normalize();
  const n = 420, pos = [], s = aleatorio(808);
  for (let i = 0; i < n; i++) {
    const t = i / n * Math.PI * 2, r = raio + (s() - .5) * .06;
    const p = meio.clone().addScaledVector(x, Math.cos(t) * r).addScaledVector(z, Math.sin(t) * raio * .62);
    pos.push(p.x, p.y, p.z);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const orbita_ = new THREE.Points(g, new THREE.PointsMaterial({ color: '#aebcff', size: .11, map: brilhinho(), transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending }));
  cena.add(orbita_); orbitas.push(orbita_);
}
/* na região à vista, cada série é ligada volume a volume */
const orbitas = [];
function ligarSeries() {
  for (const o of orbitas.splice(0)) { cena.remove(o); o.geometry.dispose(); o.material.dispose(); }
  const grupos = Map.groupBy ? Map.groupBy(daRegiao().filter(m => m.l.serie), m => m.l.serie.chave) : daRegiao().filter(m => m.l.serie).reduce((g, m) => g.set(m.l.serie.chave, [...g.get(m.l.serie.chave) || [], m]), new Map());
  for (const g of grupos.values()) {
    g.sort((a, b) => a.l.serie.volume - b.l.serie.volume);
    for (let i = 1; i < g.length; i++) ligarDois(g[i - 1], g[i]);
  }
}

/* ---------- câmera ---------- */
const orbita = { alvo: V(0, -.15, 0), giro: 0, alto: .04, longe: 20 };
const meta = { alvo: V(0, -.15, 0), giro: 0, alto: .04, longe: 20 };
let longeGeral = 20, foco = null, telaMedida = '';
let limites = [2, 3]; // até onde o dedo pode levar o céu para cada lado
const meioGeral = V(0, -.15, 0);
const daRegiao = () => mundos.filter(m => m.l.regiao === regiao);
function enquadrar() {
  const L = innerWidth, A = innerHeight, asp = L / A;
  desenhista.setPixelRatio(nitidezAgora()); desenhista.setSize(L, A, false);
  camera.aspect = asp;
  camera.fov = 40; camera.updateProjectionMatrix();
  const t = Math.tan(THREE.MathUtils.degToRad(20));
  const deitado = asp > 1.05;
  for (const l of LIVROS) l.pos.copy(deitado ? l.deitado : l.empe); // os planetas se rearrumam com o aparelho
  for (const m of mundos) m.grupo.position.copy(m.l.pos);
  ligarSeries();
  /* a câmera se ajusta a quantos mundos há */
  const x = [], y = [];
  for (const { l } of daRegiao()) {
    const lado = l.r * (l.tipo === 'gigante' ? 2.05 * l.anel : 1.35);
    x.push(l.pos.x - lado, l.pos.x + lado); y.push(l.pos.y - l.r - (deitado ? 2.8 : 1.2), l.pos.y + l.r + .4);
  }
  const [x0, x1, y0, y1] = x.length ? [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)] : [-3, 3, -5, 6];
  meioGeral.set((x0 + x1) / 2, (y0 + y1) / 2 - .2, 0);
  longeGeral = Math.max(12, Math.max((y1 - y0) / 2 / (t * .8), (x1 - x0) / 2 / (t * asp)) * 1.05);
  escalaEstrela.value = nitidezAgora();
  limites = [Math.max(1.5, (x1 - x0) / 2), Math.max(2, (y1 - y0) / 2)];
  // só volta à visão geral se a tela ou a região mudaram: o zoom e o lugar escolhidos pela pessoa ficam
  const medida = `${L}x${A}:${regiao}`;
  if (!foco && medida !== telaMedida) { meta.longe = longeGeral; meta.alvo.copy(meioGeral); }
  telaMedida = medida;
}
addEventListener('resize', () => { enquadrar(); if (window.universoPronto) desenhista.render(cena, camera); });
function posCamera(o) {
  return V(Math.sin(o.giro) * Math.cos(o.alto), Math.sin(o.alto), Math.cos(o.giro) * Math.cos(o.alto)).multiplyScalar(o.longe).add(o.alvo);
}

/* a abertura: sai de dentro da nebulosa, raspa os anéis e se afasta até mostrar todos os mundos */
const DURA = calmo ? 0 : 5.6;
let abertura = null;
function prepararAbertura() {
  const g = daRegiao()[0].l.pos, R = daRegiao()[0].l.r;
  const fim = posCamera({ alvo: meioGeral, giro: 0, alto: .04, longe: longeGeral });
  const caminho = new THREE.CatmullRomCurve3([V(-6, 9, 56), V(-5.5, 7, 30), V(g.x - R * 2.5, g.y + R * .78, g.z + R * 1.7), V(g.x - R * .2, g.y + R * .6, g.z + R * 2.45), V(g.x + 2.4, g.y - .8, g.z + 11), fim], false, 'centripetal');
  const olhar = new THREE.CatmullRomCurve3([V(34, 26, 30), g.clone(), V(g.x - .5, g.y, g.z), V(g.x + .9, g.y - .2, g.z), V(0, 2, -1), meioGeral.clone()], false, 'centripetal');
  return { caminho, olhar };
}
function abrir() {
  focar(null);
  if (!DURA) return terminar();
  abertura = { ...prepararAbertura(), t: 0 };
  nevoa = 1;
  enquadrar();
  document.body.classList.add('abrindo'); $('#pular').hidden = false;
}
function terminar() {
  const vinha = !!abertura;
  abertura = null;
  if (vinha) { enquadrar(); desenhista.render(cena, camera); }
  document.body.classList.remove('abrindo'); $('#pular').hidden = true;
  Object.assign(orbita, { giro: 0, alto: .04, longe: longeGeral }); orbita.alvo.copy(meioGeral);
  Object.assign(meta, { giro: 0, alto: .04, longe: longeGeral }); meta.alvo.copy(orbita.alvo);
  guardado(CHAVE_ABERTURA, 1);
  chegou = performance.now();
}
$('#pular').onclick = terminar;
$('#rever').onclick = () => abrir();
$('#geral').onclick = () => focar(null);

/* ---------- cartão do livro ---------- */
function desenharCapa(c, l) {
  c.width = 136; c.height = 204;
  const g = c.getContext('2d'), s = aleatorio(l.paginas), d = g.createLinearGradient(0, 0, 60, 204);
  d.addColorStop(0, l.capa[0]); d.addColorStop(1, '#05040c'); g.fillStyle = d; g.fillRect(0, 0, 136, 204);
  g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { g.globalAlpha = s() * .6; g.fillRect(s() * 136, s() * 204, 1.4, 1.4); }
  g.globalAlpha = 1;
  const p = g.createRadialGradient(50, 108, 4, 68, 130, 66); p.addColorStop(0, l.capa[1]); p.addColorStop(1, l.capa[0]);
  g.fillStyle = p; g.beginPath(); g.arc(68, 132, 38, 0, 6.29); g.fill();
  g.fillStyle = '#fff4dc'; g.textAlign = 'center'; g.font = '600 17px Lora, Georgia, serif';
  const palavras = l.titulo.split(' '), linhas = [''];
  for (const w of palavras) { const t = (linhas.at(-1) + ' ' + w).trim(); if (g.measureText(t).width > 112 && linhas.at(-1)) linhas.push(w); else linhas[linhas.length - 1] = t; }
  linhas.forEach((t, i) => g.fillText(t, 68, 32 + i * 20));
  g.font = '700 9px Manrope, sans-serif'; g.fillText(l.autor.toUpperCase(), 68, 190);
}

function cartao(m) {
  const l = m.l;
  const pct = () => porCento(m.u.vivo.value);
  const botao = l.status === 'lido' ? 'Ver o livro' : l.p > 0 ? 'Continuar lendo' : 'Começar a ler';
  $('#cartao').innerHTML = `<div class="livro">${l.capaUrl ? `<img src="${esc(l.capaUrl)}" alt="">` : '<canvas></canvas>'}<div>${l.serie ? `<p class="marca">${esc(daSerie(l))}</p>` : ''}<h2>${esc(l.titulo)}</h2><p>${esc(l.autor)}</p><p id="andamento"></p></div></div>
    <div class="barra"><i></i></div><p id="estado"></p>
    ${DEMO ? `<label>Experimente<input type="range" min="0" max="100" value="${pct()}" aria-label="Ver o planeta com outro progresso"></label>` : ''}
    <div class="acoes"><button class="dourado" id="ler">${botao}</button><button id="voltar">Visão geral</button></div><p id="aviso" role="status"></p>`;
  if (!l.capaUrl) desenharCapa($('#cartao canvas'), l);
  else $('#cartao img').onerror = e => { const c = document.createElement('canvas'); e.target.replaceWith(c); desenharCapa(c, l); };
  const mostrar = () => {
    const p = m.u.vivo.value;
    $('#andamento').textContent = DEMO ? `${pct()}% · página ${Math.round(p * l.paginas)} de ${l.paginas}`
      : l.status === 'lido' ? 'Concluído' : l.paginas && !l.digital ? `${pct()}% · página ${l.pagina} de ${l.paginas}` : `${pct()}% lido`;
    $('#cartao .barra i').style.width = pct() + '%';
    $('#estado').textContent = estadoDe(l.tipo, p);
  };
  mostrar();
  m.mostrar = mostrar;
  if (DEMO) $('#cartao input').oninput = e => {
    const p = e.target.value / 100, antes = m.u.vivo.value;
    m.u.vivo.value = p; m.u.fim.value = 0; mostrar();
    if (p >= 1 && antes < 1) revelar(m);
  };
  $('#voltar').onclick = () => focar(null);
  $('#ler').onclick = () => {
    if (DEMO) $('#aviso').textContent = 'Na demonstração o livro não abre. No seu universo, ele leva à sua leitura.';
    else location.href = `../index.html#ler=${encodeURIComponent(l.id)}`;
  };
}

function focar(m) {
  if (revelando?.novo) formar(revelando);
  foco = m;
  revelando = null;
  document.body.classList.remove('revelando');
  $('#revela').hidden = true;
  document.body.classList.toggle('focado', !!m);
  if (!m) {
    meta.alvo.copy(meioGeral); meta.longe = longeGeral; meta.alto = .04;
    meta.giro = Math.round(orbita.giro / (Math.PI * 2)) * Math.PI * 2;
    return;
  }
  cartao(m);
  aproximarDe(m);
  if (m.u.vivo.value >= 1 && m.u.fim.value < 1) revelar(m); // um mundo concluído se mostra na primeira visita
}
function aproximarDe(m, semCartao) {
  const t = Math.tan(THREE.MathUtils.degToRad(20)), largo = m.l.r * (m.aneis ? 2.45 * m.l.anel : m.luas.length ? 2.2 : 1.75);
  const deitado = camera.aspect > 1.05;
  meta.longe = deitado ? Math.max(largo / (t * camera.aspect * (semCartao ? .9 : .55)), m.l.r * 3.6) : Math.max(largo / (t * camera.aspect), m.l.r * 4.4);
  meta.alto = .12;
  meta.giro = -.34; /* vira para o lado iluminado, sem perder o relevo da sombra */
  meta.alvo.copy(m.l.pos);
  if (semCartao) return;
  /* o planeta fica fora do cartão: acima dele, ou ao lado quando a tela está deitada */
  if (deitado) { meta.alvo.x += Math.cos(meta.giro) * meta.longe * t * camera.aspect * .45; meta.alvo.z -= Math.sin(meta.giro) * meta.longe * t * camera.aspect * .45; }
  else meta.alvo.y -= meta.longe * t * .42;
}

/* a revelação de um livro concluído: a câmera chega perto e uma onda de luz traz a aparência final */
let revelando = null;
function revelar(m) {
  foco = m;
  document.body.classList.add('focado', 'revelando');
  cartao(m);
  aproximarDe(m, true);
  meta.giro = -.9;
  revelando = { m, t: calmo ? 1 : 0 };
  $('#revela').innerHTML = `<small>Mundo concluído</small><b>${esc(m.l.titulo)}</b>`;
  $('#revela').hidden = false;
}
function formar({ m, po }) { m.grupo.scale.setScalar(1); po.removeFromParent(); po.geometry.dispose(); po.material.dispose(); }
function terminarRevelacao() {
  if (!revelando) return;
  if (revelando.novo) { chegou = performance.now() - 400; return focar(null); }
  const { m } = revelando;
  revelando = null;
  m.u.fim.value = 1;
  document.body.classList.remove('revelando');
  $('#revela').hidden = true;
  aproximarDe(m);
  if (!DEMO) { revelados.add(m.l.id); guardado('universo-revelados', [...revelados]); }
}

/* ---------- toque ----------
   Na visão geral o céu anda junto com o dedo; com um mundo aberto, o dedo gira em volta dele. */
const dedos = new Map();
let andou = 0, afastamento = 0, meioDosDedos = null, mexeu = false;
const tela = $('#cena');
const esquecerDedos = () => { dedos.clear(); afastamento = 0; meioDosDedos = null; };
tela.addEventListener('pointerdown', e => {
  // o primeiro dedo que encosta prova que não há outro na tela: um que o aparelho não avisou que saiu não fica preso
  if (e.isPrimary) esquecerDedos();
  try { tela.setPointerCapture(e.pointerId); } catch { /* o dedo já saiu */ }
  dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
  andou = dedos.size === 1 ? 0 : 99;
  afastamento = 0; meioDosDedos = null;
});
/* quanto do céu cabe em um ponto da tela, na distância atual */
const passoDaTela = () => 2 * meta.longe * Math.tan(THREE.MathUtils.degToRad(20)) / innerHeight;
function arrastarCeu(dx, dy) {
  const u = passoDaTela(), [lx, ly] = limites;
  meta.alvo.x = THREE.MathUtils.clamp(meta.alvo.x - dx * u, meioGeral.x - lx, meioGeral.x + lx);
  meta.alvo.y = THREE.MathUtils.clamp(meta.alvo.y + dy * u, meioGeral.y - ly, meioGeral.y + ly);
  orbita.alvo.copy(meta.alvo); // sem atraso: o que está sob o dedo vai junto
}
tela.addEventListener('pointermove', e => {
  const d = dedos.get(e.pointerId);
  if (!d || abertura || revelando) { if (d) andou += 1; return; }
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  d.x = e.clientX; d.y = e.clientY;
  if (dx || dy) mexeu = true;
  if (dedos.size >= 2) {
    const [a, b] = [...dedos.values()], novo = Math.hypot(a.x - b.x, a.y - b.y), meio = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (afastamento && novo) {
      const antes = passoDaTela();
      aproximar(afastamento / novo);
      orbita.longe = meta.longe;
      if (!foco) { // o zoom acontece onde os dedos estão, não no meio da tela
        const muda = (antes - passoDaTela()) / passoDaTela();
        arrastarCeu(meio.x - meioDosDedos.x - (meio.x - innerWidth / 2) * muda, meio.y - meioDosDedos.y - (meio.y - innerHeight / 2) * muda);
      }
    }
    afastamento = novo; meioDosDedos = meio;
    return;
  }
  andou += Math.abs(dx) + Math.abs(dy);
  if (!foco) return arrastarCeu(dx, dy);
  meta.giro -= dx * .006;
  meta.alto = THREE.MathUtils.clamp(meta.alto + dy * .004, -.9, 1.1);
});
function soltar(e) {
  if (!dedos.delete(e.pointerId)) return;
  afastamento = 0; meioDosDedos = null;
  if (abertura || andou >= 9 || e.type !== 'pointerup') return;
  if (revelando) return terminarRevelacao();
  tocar(e.clientX, e.clientY);
}
tela.addEventListener('pointerup', soltar);
tela.addEventListener('pointercancel', soltar);
tela.addEventListener('lostpointercapture', e => dedos.delete(e.pointerId));
addEventListener('blur', esquecerDedos);
document.addEventListener('visibilitychange', esquecerDedos);
// no iPhone, pinçar fora do céu ampliaria a página inteira
document.addEventListener('gesturestart', e => e.preventDefault());
const aproximar = k => {
  const m = foco ? foco.l.r * 3 : 6;
  meta.longe = THREE.MathUtils.clamp(meta.longe * k, m, longeGeral * 1.6);
};
tela.addEventListener('wheel', e => { e.preventDefault(); if (!abertura) aproximar(Math.exp(e.deltaY * .0012)); }, { passive: false });

/* onde cada mundo aparece na tela, e o tamanho dele ali */
function naTela(m) {
  const p = m.l.pos.clone().project(camera);
  const d = camera.position.distanceTo(m.l.pos);
  return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, r: m.l.r / (d * Math.tan(THREE.MathUtils.degToRad(20))) * innerHeight / 2, atras: p.z > 1, d };
}
function tocar(x, y) {
  const achados = daRegiao().map(m => ({ m, t: naTela(m) }))
    .filter(({ t }) => !t.atras && Math.hypot(t.x - x, t.y - y) < Math.max(t.r * 1.15, 34))
    .sort((a, b) => a.t.d - b.t.d);
  if (achados.length) return focar(achados[0].m);
  if (foco) focar(null);
}
addEventListener('keydown', e => { if (e.key === 'Escape') abertura ? terminar() : focar(null); });

const porCento = p => p >= 1 ? 100 : Math.min(99, Math.round(p * 100));
const daSerie = l => !l.serie.volume ? l.serie.nome : l.titulo.toLowerCase().includes(l.serie.nome.toLowerCase()) ? `livro ${l.serie.volume}` : `${l.serie.nome} · livro ${l.serie.volume}`;
const rotulo = (l, extra) => `<b>${esc(l.titulo)}</b><small>${esc(extra || (l.serie && daSerie(l))) || (l.p >= 1 ? (revelados.has(l.id) ? 'concluído' : 'toque para revelar') : l.p > 0 ? porCento(l.p) + '% lido' : 'a começar')}</small>`;

/* ---------- regiões: cinco mundos de cada vez ---------- */
function irParaRegiao(r) {
  if (abertura) terminar();
  regiao = (r + REGIOES) % REGIOES;
  focar(null);
  garantir(regiao);
  for (const m of mundos) m.grupo.visible = m.l.regiao === regiao;
  tingir();
  enquadrar();
  Object.assign(orbita, { giro: 0, alto: .04, longe: longeGeral * 1.5 }); orbita.alvo.copy(meioGeral);
  Object.assign(meta, { giro: 0, alto: .04, longe: longeGeral });
  marcarRegiao();
  chegou = performance.now();
}
$('#antes').onclick = () => irParaRegiao(regiao - 1);
$('#depois').onclick = () => irParaRegiao(regiao + 1);
$('#regioes').hidden = REGIOES < 2;
const marcarRegiao = () => { $('#regiao').textContent = `${nomeDaRegiao(regiao)} · ${regiao + 1}/${REGIOES}`; };
marcarRegiao();

/* o mapa: todas as regiões de uma vez, para não passar uma a uma */
const CORES = { gigante: '#e2b47a', oceano: '#49c6d8', violeta: '#a873ef', deserto: '#e9a552', rochoso: '#b9ab98' };
$('#regiao').onclick = () => {
  const m = $('#mapa');
  m.innerHTML = `<h2>Regiões do seu universo</h2>${Array.from({ length: REGIOES }, (_, r) => {
    const nela = LIVROS.filter(l => l.regiao === r);
    return `<button class="item" data-r="${r}" ${r === regiao ? 'aria-current="true"' : ''}><span>${esc(nomeDaRegiao(r))}<small>${esc(nela[0].titulo.length > 24 ? nela[0].titulo.slice(0, 23).trim() + '…' : nela[0].titulo)}${nela.length > 1 ? ` e mais ${nela.length - 1}` : ''}</small></span><span>${nela.map(l => `<i style="background:${CORES[l.tipo]}"></i>`).join('')}</span></button>`;
  }).join('')}<button class="fechar">Fechar</button>`;
  m.hidden = false;
  m.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
};
$('#mapa').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  $('#mapa').hidden = true;
  if (b.dataset.r != null) irParaRegiao(+b.dataset.r);
};

/* quem cresceu desde a última visita começa como estava e muda diante dos olhos */
let chegou = 0;
const crescendo = new Map();
function lembrar() {
  if (DEMO) return;
  guardado('universo-visto', Object.fromEntries(LIVROS.map(l => [l.id, l.p])));
  guardado('universo-conhecidos', LIVROS.map(l => l.id));
}
/* a estreia de um mundo: a poeira se junta, o planeta se forma e a câmera o recebe */
function estrear() {
  const l = estreias.shift();
  if (!l) return;
  if (l.regiao !== regiao) irParaRegiao(l.regiao);
  const m = mundos.find(x => x.l === l);
  foco = m;
  document.body.classList.add('focado', 'revelando');
  aproximarDe(m, true);
  meta.giro = -.5;
  const po = poeira(900, l.giro * 100 + 3, k => .2 + k() * k() * 1.6, 1.6, '#ffe2a8', .07);
  m.grupo.parent.add(po); po.position.copy(l.pos);
  revelando = { m, t: calmo ? 1 : 0, novo: true, po };
  $('#revela').innerHTML = `<small>Novo mundo</small><b>${esc(l.titulo)}</b>`;
  $('#revela').hidden = false;
}
function crescer(dt, agora) {
  if (abertura || revelando || agora - chegou < 1100) return;
  if (estreias.length && !foco) return estrear();
  for (const [m, c] of crescendo) {
    if (m.l.regiao !== regiao) continue;
    c.t = Math.min(1, c.t + dt / (calmo ? .01 : 4.5));
    const k = c.t * c.t * (3 - 2 * c.t);
    m.u.vivo.value = c.de + (c.ate - c.de) * k;
    m.nome.innerHTML = rotulo(m.l, `+${Math.max(1, Math.round((c.ate - c.de) * 100))}% desde a última visita`);
    if (foco === m) m.mostrar?.();
    if (c.t >= 1) {
      crescendo.delete(m);
      if (mudou.get(m.l.id).concluiu && !foco) revelar(m);
    }
  }
}

/* ---------- o tempo ---------- */
let antes = 0, lentos = 0, quadro = 0, nevoa = 0;
function passo(agora) {
  quadro = requestAnimationFrame(passo);
  const dt = Math.min((agora - (antes || agora)) / 1000, .05); antes = agora;
  tempo.value += dt;
  const vivo = calmo ? 0 : 1;

  crescer(dt, agora);
  if (revelando?.novo) {
    revelando.t = Math.min(1, revelando.t + dt / 4.6);
    const k = revelando.t, { m, po } = revelando, cresce = THREE.MathUtils.smoothstep(k, .22, .7);
    m.grupo.scale.setScalar(Math.max(.001, cresce * (1 + .12 * Math.sin(cresce * Math.PI))));
    po.scale.setScalar(m.l.r * (4.2 - 3 * THREE.MathUtils.smoothstep(k, 0, .7)));
    po.rotation.y += dt * (2.2 - 1.8 * k);
    po.material.opacity = Math.min(1, k * 5) * (1 - THREE.MathUtils.smoothstep(k, .55, .9));
    meta.giro = -.5 + .3 * k;
    if (k >= 1) terminarRevelacao();
  } else if (revelando) {
    revelando.t = Math.min(1, revelando.t + dt / 5.2);
    const k = revelando.t, onda = THREE.MathUtils.smoothstep(k, .16, .82);
    revelando.m.u.fim.value = onda;
    meta.giro = -.9 + .7 * k;
    if (k >= 1) terminarRevelacao();
  }
  const liso = THREE.MathUtils.smoothstep;
  for (const m of mundos) {
    if (!m.grupo.visible) continue;
    const p = m.u.vivo.value, tipo = m.l.tipo, fim = m.u.fim.value;
    m.corpo.rotation.y += dt * .045 * vivo;
    m.u.forcaNuvem.value = tipo === 'oceano' ? .1 + .85 * liso(p, .15, .8) : tipo === 'violeta' ? .15 + .55 * p : tipo === 'deserto' ? .95 * fim : 0;
    if (m.ceuNuvem) { m.ceuNuvem.rotation.y = m.corpo.rotation.y; m.u.giroNuvem.value = (m.u.giroNuvem.value + dt * .0022 * vivo) % 1; }
    if (m.aneis) {
      const forca = liso(p, .08, .3) * (.45 + .55 * p);
      m.aneis.material.uniforms.forca.value = forca; m.aneis.material.uniforms.cresce.value = 1.5 + .9 * liso(p, .1, 1);
      m.u.temAnel.value = forca; m.po.material.opacity = .7 * liso(p, .03, .3); m.po.rotation.y += dt * .02 * vivo;
    }
    if (m.cacos) { m.cacos.material.opacity = .9 * (1 - .82 * liso(p, .15, .9)); m.cacos.rotation.y += dt * .05 * vivo; }
    for (const lua of m.luas) {
      const d = lua.userData, nasceu = liso(p, d.nasce, d.nasce + .25);
      lua.visible = nasceu > .01;
      lua.scale.setScalar(Math.max(.001, d.tam * nasceu));
      d.a += dt * d.vel * vivo;
      lua.position.set(Math.cos(d.a) * d.dist, Math.sin(d.a) * d.dist * d.alto, Math.sin(d.a) * d.dist * .9);
      lua.rotation.y += dt * .2 * vivo;
    }
  }

  if (abertura) {
    abertura.t += dt / DURA;
    const t = Math.min(abertura.t, 1), k = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    camera.position.copy(abertura.caminho.getPoint(k));
    camera.lookAt(abertura.olhar.getPoint(k));
    if (abertura.t >= 1) terminar();
  } else {
    const k = 1 - Math.exp(-dt * 4.2);
    for (const c of ['giro', 'alto', 'longe']) orbita[c] += (meta[c] - orbita[c]) * k;
    orbita.alvo.lerp(meta.alvo, k);
    // o balanço leve da visão geral para assim que a pessoa pega no céu
    const o = foco || mexeu ? orbita : { ...orbita, giro: orbita.giro + Math.sin(tempo.value * .09) * .05 * vivo };
    camera.position.copy(posCamera(o));
    camera.lookAt(orbita.alvo);
  }
  /* o gás some quando fica em cima da câmera, para não virar um véu chapado */
  nevoa += ((abertura ? 1 : 0) - nevoa) * Math.min(1, dt * 2.5);
  for (const s of gases) s.material.opacity = s.userData.forca * (s.userData.passagem ? nevoa : 1) * THREE.MathUtils.smoothstep(camera.position.distanceTo(s.position), 2, 11);
  if (fundoCeu) fundoCeu.position.copy(camera.position).multiplyScalar(.85);

  /* aparelho mais fraco: desenha com menos pontos em vez de engasgar */
  lentos = dt > .034 ? lentos + 1 : Math.max(0, lentos - 1);
  if (lentos > 45 && !abertura && nitidez > 1) { nitidez = Math.max(1, nitidez - .5); lentos = 0; enquadrar(); }
  desenhista.render(cena, camera);

  mundos.forEach(m => {
    const t = naTela(m), el = m.nome;
    el.style.transform = `translate(${t.x}px, ${t.y + t.r * (m.aneis ? 1.16 : 1.22) + 6}px)`;
    el.style.opacity = t.atras || !m.grupo.visible || m.grupo.scale.x < .9 ? 0 : 1;
  });
}
document.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(quadro); antes = 0;
  if (!document.hidden) quadro = requestAnimationFrame(passo);
});

/* ---------- começar: tudo pronto antes da abertura, para ela não engasgar ---------- */
const CHAVE_ABERTURA = DEMO ? 'universo-demo-visto-2' : 'universo-abertura';
(async () => {
  try {
    if (!LIVROS.length) return semLivros();
    const nomesDasImagens = [...new Set(LIVROS.flatMap(l => [l.tex, l.tex + '-n', l.brilho, l.luz, l.nuvens].filter(Boolean)))];
    let feitos = 0;
    const total = nomesDasImagens.length + 3;
    const contar = v => { $('#veu p').textContent = `Acendendo os mundos… ${Math.round(++feitos / total * 90)}%`; return v; };
    /* baixar, abrir a imagem e mandar para a placa: as três coisas travam se acontecerem no meio do movimento */
    const pronta = async nome => {
      const t = await textura(nome);
      await t.image.decode?.().catch(() => {});
      desenhista.initTexture(t);
      return contar(t);
    };
    enquadrar();
    estrelas(2600, 150, 240, 1.2, 3.4, 11);
    estrelas(700, 60, 130, 1.4, 5.5, 27);
    estrelas(260, 14, 55, 1, 4.5, 39);
    gas(); solDistante(); enfeites();
    imagens = new Map();
    const [ceu, lua] = await Promise.all([pronta('nebulosa'), pronta('lua'), ...nomesDasImagens.map(async n => imagens.set(n, await pronta(n)))]);
    ceuDistante(ceu);
    await criarLuas(lua); contar();
    garantir(regiao);
    enquadrar();
    await aquecer();
    tingir();
    lembrar();
    window.universoPronto = true;
    comecar();
  } catch (e) { console.error(e); semTresDimensoes(); }
})();
function semLivros() {
  semTresDimensoes();
  $('#plano').innerHTML = '<img src="plano.webp" alt="Cinco mundos de exemplo"><ul><li><b>Seu universo ainda está vazio</b><small>Adicione um livro na estante e ele vira um mundo aqui.</small></li><li><a class="botao" href="index.html?demo">Ver a demonstração</a></li></ul>';
}
/* desenha tudo uma vez, escondido atrás do véu: compila os sombreadores e sobe as formas */
async function aquecer() {
  await document.fonts?.ready;
  const todos = [];
  cena.traverse(o => { todos.push([o, o.frustumCulled]); o.frustumCulled = false; });
  await desenhista.compileAsync?.(cena, camera);
  camera.position.copy(posCamera(orbita)); camera.lookAt(orbita.alvo);
  for (let i = 0; i < 3; i++) { desenhista.render(cena, camera); await new Promise(f => requestAnimationFrame(f)); }
  for (const [o, v] of todos) o.frustumCulled = v;
}
function comecar() {
  let visto_ = false;
  try { visto_ = !!localStorage.getItem(CHAVE_ABERTURA); } catch {}
  if (visto_) terminar(); else abrir();
  quadro = requestAnimationFrame(passo);
  $('#veu').classList.add('some');
}

/* para os testes */
window.universo = { mundos: () => daRegiao().map(naTela), focar: i => focar(i == null ? null : daRegiao()[i]), pular: () => { terminar(); terminarRevelacao(); }, rever: abrir, progresso: (i, p) => { daRegiao()[i].u.vivo.value = p; daRegiao()[i].u.fim.value = p >= 1 ? 1 : 0; },
  abertura: () => abertura && abertura.t, ir: t => { if (abertura) abertura.t = t; }, nitidez: () => nitidez, regiao: irParaRegiao,
  camera: () => ({ longe: +meta.longe.toFixed(2), x: +meta.alvo.x.toFixed(2), y: +meta.alvo.y.toFixed(2), giro: +meta.giro.toFixed(3), dedos: dedos.size }),
  info: () => ({ regioes: REGIOES, regiao, criados: mundos.length, estreias: estreias.length, lugares: Object.fromEntries(LIVROS.map(l => [l.id, [l.regiao, l.vaga]])) }),
  estado: () => daRegiao().map(m => ({ id: m.l.id, tipo: m.l.tipo, vivo: +m.u.vivo.value.toFixed(3), fim: +m.u.fim.value.toFixed(2) })), revelando: () => !!revelando };
addEventListener('pageshow', e => { if (e.persisted) location.reload(); }); // voltando de outra tela, o progresso é relido
