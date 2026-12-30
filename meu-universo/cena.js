/* Meu Universo, demonstração: cinco livros inventados, cada um um mundo.
   As superfícies foram feitas no Blender (arte-fonte/universo_texturas.py); aqui o Three.js ilumina e move. */
import * as THREE from './lib/three.module.js';

const $ = s => document.querySelector(s);
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const LIVROS = [
  { id: 'gigante', titulo: 'Cartas de Saturnino', autor: 'Helena Prado', p: 1, paginas: 612, r: 2.15, pos: V(.5, 4.3, -3), tex: 'gigante', deitado: V(-3, .5, -2.4), ar: '#ffcf96', capa: ['#4a2f4f', '#e2b47a'], incl: [.34, 0, .16], aneis: true },
  { id: 'oceano', titulo: 'O Farol Submerso', autor: 'Tiago Amaral', p: .62, paginas: 348, r: 1.12, pos: V(-1.75, .55, .6), tex: 'oceano', deitado: V(2.6, 1.5, .5), ar: '#58b8ff', capa: ['#06284f', '#49c6d8'], serie: 'Marés · livro 1', nuvens: 'nuvens-oceano', brilho: 'oceano-brilho', incl: [.3, 0, -.22] },
  { id: 'violeta', titulo: 'A Maré Violeta', autor: 'Tiago Amaral', p: .18, paginas: 402, r: .86, pos: V(1.3, -.75, -.9), tex: 'violeta', deitado: V(5, .2, -.8), ar: '#b07cff', capa: ['#1b0a45', '#a873ef'], serie: 'Marés · livro 2', nuvens: 'nuvens-finas', luz: 'violeta-luz', incl: [.18, 0, .3] },
  { id: 'deserto', titulo: 'Sal e Silêncio', autor: 'Nádia Ferraz', p: .41, paginas: 521, r: 1.14, pos: V(1.55, -3.75, .9), tex: 'deserto', deitado: V(2.9, -1.35, .9), ar: '#ffaa5c', capa: ['#43180f', '#e9a552'], incl: [.22, 0, .12] },
  { id: 'rochoso', titulo: 'Atlas das Pequenas Ruínas', autor: 'Caio Bentes', p: 1, paginas: 274, r: .82, pos: V(-1.45, -4.55, -.4), tex: 'rochoso', deitado: V(6.3, -1.2, -.2), ar: '#9fb2d8', capa: ['#22212a', '#b9ab98'], incl: [.1, 0, -.1], luas: 2 },
];
for (const l of LIVROS) l.empe = l.pos.clone();
const SOL = V(-.75, .42, .52).normalize();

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
  $('#plano').innerHTML = `<img src="plano.webp" alt="Os cinco mundos vistos de longe"><ul>${LIVROS.map(l =>
    `<li><b>${l.titulo}</b><small>${l.autor} · ${Math.round(l.p * 100)}% lido${l.serie ? ' · ' + l.serie : ''}</small></li>`).join('')}</ul>`;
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

const SUPERFICIE = `
uniform sampler2D mapa, relevo, brilho, luz, nuvens;
uniform vec3 sol, ar, centro, eixo; uniform float vivo, giroNuvem, temNuvem, raio, temAnel;
varying vec2 vUv; varying vec3 vN, vW, vP, vT;
void main(){
  vec3 N = normalize(vN);
  vec3 T = normalize(vT);
  vec3 B = normalize(cross(N, T));
  vec3 m = texture2D(relevo, vUv).xyz * 2. - 1.;
  vec3 n = normalize(T * m.x + B * m.y + N * m.z);
  vec3 ver = normalize(cameraPosition - vW);
  float dia = smoothstep(-.12, .22, dot(N, sol));
  float dif = max(dot(n, sol), 0.) * dia;
  vec3 cor = texture2D(mapa, vUv).rgb;
  float cinza = dot(cor, vec3(.3, .58, .12));
  cor = mix(vec3(cinza) * vec3(.82, .86, 1.), cor, .1 + .9 * vivo);
  /* a sombra das nuvens no chão */
  float sombra = temNuvem * texture2D(nuvens, vUv + vec2(giroNuvem - .006, .004)).r;
  vec3 c = cor * (dif * 1.3 * (1. - sombra * .5) + vec3(.035, .045, .09));
  /* o sol refletido no mar */
  float agua = texture2D(brilho, vUv).r;
  c += vec3(1., .9, .7) * agua * pow(max(dot(N, normalize(sol + ver)), 0.), 70.) * .9 * dia * (1. - sombra);
  /* veios que acendem no lado escuro conforme a leitura avança */
  c += texture2D(luz, vUv).r * vec3(.45, .95, 1.) * (.25 + .95 * (1. - dia)) * vivo * 1.2;
  /* a sombra dos anéis no planeta */
  if (temAnel > 0.) {
    float t = dot(centro - vW, eixo) / dot(sol, eixo);
    if (t > 0.) { float d = length(vW + sol * t - centro) / raio;
      c *= 1. - temAnel * .6 * smoothstep(1.32, 1.45, d) * (1. - smoothstep(2.15, 2.32, d)) * (1. - .7 * smoothstep(.03, .0, abs(d - 1.86))); }
  }
  /* o ar na borda */
  float borda = pow(1. - max(dot(N, ver), 0.), 2.6);
  c += ar * borda * smoothstep(-.35, .5, dot(N, sol)) * (.3 + .85 * vivo);
  c += vec3(1., .45, .2) * borda * smoothstep(.3, 0., abs(dot(N, sol))) * .18;
  gl_FragColor = vec4(c, 1.);
}`;

const NUVENS = `
uniform sampler2D nuvens; uniform vec3 sol; uniform float giroNuvem, vivo;
varying vec2 vUv; varying vec3 vN, vW, vP;
void main(){
  float a = texture2D(nuvens, vUv + vec2(giroNuvem, 0.)).r;
  float d = dot(normalize(vN), sol);
  vec3 c = mix(vec3(1., .55, .35), vec3(1.), smoothstep(0., .35, d)) * (smoothstep(-.15, .6, d) * 1.05 + .04);
  gl_FragColor = vec4(c, a * (.45 + .5 * vivo));
}`;

const HALO = `
uniform vec3 sol, ar; uniform float vivo;
varying vec2 vUv; varying vec3 vN, vW, vP;
void main(){
  vec3 N = normalize(vN), ver = normalize(cameraPosition - vW);
  float q = max(dot(-N, ver), 0.);          // 0 na beirada de fora, cresce em direção ao planeta
  float f = pow(smoothstep(0., .42, q), 2.2);
  float lado = smoothstep(-.45, .75, dot(N, sol));
  gl_FragColor = vec4(ar * f * (.08 + lado) * (.3 + .9 * vivo), 1.);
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
uniform sampler2D mapa; uniform vec3 sol, centro; uniform float raio, forca;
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
  gl_FragColor = vec4(f.rgb * (1.15 - .95 * sombra), f.a * forca * pedrinhas);
}`;

const aleatorio = semente => () => (semente = (semente * 16807) % 2147483647) / 2147483647;
const mundos = [];
const esfera = new THREE.SphereGeometry(1, 96, 64);

function criarMundo(l, i, baixa) {
  const grupo = new THREE.Group(); grupo.position.copy(l.pos);
  const inclinado = new THREE.Group(); inclinado.rotation.set(...l.incl); grupo.add(inclinado);
  const u = {
    mapa: { value: baixa }, relevo: { value: PLANO }, brilho: { value: PRETO }, luz: { value: PRETO }, nuvens: { value: PRETO },
    sol: { value: SOL }, ar: { value: new THREE.Color().setStyle(l.ar, THREE.LinearSRGBColorSpace) }, vivo: { value: l.p },
    giroNuvem: { value: 0 }, temNuvem: { value: 0 }, raio: { value: l.r }, centro: { value: l.pos }, eixo: { value: V(0, 1, 0).applyEuler(inclinado.rotation) }, temAnel: { value: 0 },
  };
  const material = (frag, extra) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: frag, ...extra });
  const corpo = new THREE.Mesh(esfera, material(SUPERFICIE));
  corpo.scale.setScalar(l.r); corpo.rotation.y = i * 1.9;
  inclinado.add(corpo);
  const halo = new THREE.Mesh(esfera, material(HALO, { side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(l.r * 1.095); inclinado.add(halo);
  let ceuNuvem = null;
  if (l.nuvens) {
    ceuNuvem = new THREE.Mesh(esfera, material(NUVENS, { transparent: true, depthWrite: false }));
    ceuNuvem.scale.setScalar(l.r * 1.014); ceuNuvem.rotation.y = corpo.rotation.y; ceuNuvem.visible = false; inclinado.add(ceuNuvem);
  }
  const m = { l, grupo, inclinado, corpo, ceuNuvem, u, luas: [], aneis: null, premio: null };

  if (l.aneis) {
    const g = new THREE.RingGeometry(1.32, 2.32, 180, 1);
    const mat = new THREE.ShaderMaterial({
      uniforms: { mapa: { value: faixaDosAneis() }, sol: { value: SOL }, centro: { value: l.pos }, raio: { value: l.r }, forca: { value: 1 } },
      vertexShader: ANEL_VERT, fragmentShader: ANEL, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    });
    m.aneis = new THREE.Mesh(g, mat); m.aneis.scale.setScalar(l.r); m.aneis.rotation.x = -Math.PI / 2; inclinado.add(m.aneis);
    const po = aleatorio(515), n = 2600, onde = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { const a = po() * Math.PI * 2, r = l.r * (1.4 + po() * .88); onde.set([Math.cos(a) * r, (po() - .5) * .07, Math.sin(a) * r], k * 3); }
    m.po = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(onde, 3)),
      new THREE.PointsMaterial({ color: '#f3ddb8', size: .03, map: brilhinho(), transparent: true, opacity: .7, depthWrite: false }));
    inclinado.add(m.po);
  }

  /* o que só aparece quando o livro termina: um aro de poeira dourada e uma pequena companheira */
  const premio = new THREE.Group(); m.premio = premio; grupo.add(premio);
  const s = aleatorio(31 + i * 97), n = 900, pos = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) {
    const a = s() * Math.PI * 2, r = l.r * ((l.aneis ? 2.55 : 1.62) + (s() - .5) * s() * .5);
    pos.set([Math.cos(a) * r, (s() - .5) * .05 * l.r, Math.sin(a) * r], k * 3);
  }
  const aro = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)),
    new THREE.PointsMaterial({ color: '#ffd98a', size: .045, transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending, map: brilhinho() }));
  aro.rotation.set(.42, 0, -.3); premio.add(aro); m.aro = aro;
  cena.add(grupo);
  mundos.push(m);
  return m;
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
  mundos.forEach((m, i) => {
    const fixas = m.l.luas || 0;
    for (let k = 0; k <= fixas; k++) {
      const lua = new THREE.Mesh(geo[(i + k) % 2], mat);
      lua.userData = { a: k * 2.4 + i, vel: .22 - k * .05, dist: m.l.r * ((m.l.aneis ? 2.75 : 1.55) + k * .38), alto: .28 - k * .2, premio: k === fixas };
      lua.scale.setScalar(m.l.r * (.17 - k * .04));
      m.grupo.add(lua); m.luas.push(lua);
    }
  });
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
let orbitaSerie = null;
function ligarSerie(a, b) {
  const meio = a.l.pos.clone().add(b.l.pos).multiplyScalar(.5), eixo = a.l.pos.clone().sub(b.l.pos);
  const raio = eixo.length() / 2, x = eixo.normalize(), z = V(.1, .35, 1).cross(x).normalize().cross(x).normalize();
  const n = 420, pos = [], s = aleatorio(808);
  for (let i = 0; i < n; i++) {
    const t = i / n * Math.PI * 2, r = raio + (s() - .5) * .06;
    const p = meio.clone().addScaledVector(x, Math.cos(t) * r).addScaledVector(z, Math.sin(t) * raio * .62);
    pos.push(p.x, p.y, p.z);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  orbitaSerie = new THREE.Points(g, new THREE.PointsMaterial({ color: '#aebcff', size: .075, map: brilhinho(), transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending }));
  cena.add(orbitaSerie);
}

/* ---------- câmera ---------- */
const orbita = { alvo: V(0, -.15, 0), giro: 0, alto: .04, longe: 20 };
const meta = { alvo: V(0, -.15, 0), giro: 0, alto: .04, longe: 20 };
let longeGeral = 20, foco = null;
function enquadrar() {
  const L = innerWidth, A = innerHeight, asp = L / A;
  desenhista.setPixelRatio(nitidezAgora()); desenhista.setSize(L, A, false);
  camera.aspect = asp;
  camera.fov = 40; camera.updateProjectionMatrix();
  const t = Math.tan(THREE.MathUtils.degToRad(20));
  const deitado = asp > 1.05;
  for (const l of LIVROS) l.pos.copy(deitado ? l.deitado : l.empe); // os planetas se rearrumam com o aparelho
  for (const m of mundos) m.grupo.position.copy(m.l.pos);
  if (orbitaSerie) { cena.remove(orbitaSerie); orbitaSerie.geometry.dispose(); ligarSerie(mundos[1], mundos[2]); }
  longeGeral = (deitado ? Math.max(4.6 / t, 8.6 / (t * asp)) : Math.max(8.1 / t, 3.5 / (t * asp))) * 1.04;
  escalaEstrela.value = nitidezAgora();
  if (!foco) meta.longe = longeGeral;
}
addEventListener('resize', () => { enquadrar(); if (window.universoPronto) desenhista.render(cena, camera); });
function posCamera(o) {
  return V(Math.sin(o.giro) * Math.cos(o.alto), Math.sin(o.alto), Math.cos(o.giro) * Math.cos(o.alto)).multiplyScalar(o.longe).add(o.alvo);
}

/* a abertura: sai de dentro da nebulosa, raspa os anéis e se afasta até mostrar todos os mundos */
const DURA = calmo ? 0 : 5.6;
let abertura = null;
function prepararAbertura() {
  const g = LIVROS[0].pos, R = LIVROS[0].r;
  const fim = posCamera({ alvo: V(0, -.15, 0), giro: 0, alto: .04, longe: longeGeral });
  const caminho = new THREE.CatmullRomCurve3([V(-6, 9, 56), V(-5.5, 7, 30), V(g.x - R * 2.5, g.y + R * .78, g.z + R * 1.7), V(g.x - R * .2, g.y + R * .6, g.z + R * 2.45), V(g.x + 2.4, g.y - .8, g.z + 11), fim], false, 'centripetal');
  const olhar = new THREE.CatmullRomCurve3([V(34, 26, 30), g.clone(), V(g.x - .5, g.y, g.z), V(g.x + .9, g.y - .2, g.z), V(0, 2, -1), V(0, -.15, 0)], false, 'centripetal');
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
  Object.assign(orbita, { giro: 0, alto: .04, longe: longeGeral }); orbita.alvo.set(0, -.15, 0);
  Object.assign(meta, { giro: 0, alto: .04, longe: longeGeral }); meta.alvo.copy(orbita.alvo);
  try { localStorage.setItem('universo-demo-visto-2', '1'); } catch {}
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

const texto = p => p >= 1 ? 'Concluído: este mundo ganhou um aro de poeira dourada e uma nova companheira.'
  : p <= 0 ? 'Ainda adormecido. As cores e a atmosfera despertam conforme a leitura avança.'
    : 'As cores, a atmosfera e as luzes despertam conforme a leitura avança. Ao concluir, algo novo aparece.';
function cartao(m) {
  const l = m.l, pct = () => Math.round(m.u.vivo.value * 100);
  $('#cartao').innerHTML = `<div class="livro"><canvas></canvas><div>${l.serie ? `<p class="marca">${l.serie}</p>` : ''}<h2>${l.titulo}</h2><p>${l.autor}</p><p id="andamento"></p></div></div>
    <div class="barra"><i></i></div><p id="estado"></p>
    <label>Experimente<input type="range" min="0" max="100" value="${pct()}" aria-label="Ver o planeta com outro progresso"></label>
    <div class="acoes"><button class="dourado" id="ler">${pct() >= 100 ? 'Reler' : 'Continuar lendo'}</button><button id="voltar">Visão geral</button></div><p id="aviso" role="status"></p>`;
  desenharCapa($('#cartao canvas'), l);
  const mostrar = () => {
    const p = m.u.vivo.value;
    $('#andamento').textContent = `${pct()}% · página ${Math.round(p * l.paginas)} de ${l.paginas}`;
    $('#cartao .barra i').style.width = pct() + '%';
    $('#estado').textContent = texto(p);
  };
  mostrar();
  $('#cartao input').oninput = e => { m.u.vivo.value = e.target.value / 100; mostrar(); };
  $('#voltar').onclick = () => focar(null);
  $('#ler').onclick = () => { $('#aviso').textContent = 'Na demonstração o livro não abre. Na estante de verdade, ele leva à sua leitura.'; };
}

function focar(m) {
  foco = m;
  document.body.classList.toggle('focado', !!m);
  if (!m) {
    meta.alvo.set(0, -.15, 0); meta.longe = longeGeral; meta.alto = .04;
    meta.giro = Math.round(orbita.giro / (Math.PI * 2)) * Math.PI * 2;
    return;
  }
  cartao(m);
  const t = Math.tan(THREE.MathUtils.degToRad(20)), largo = m.l.r * (m.l.aneis ? 2.45 : 1.75);
  meta.longe = Math.max(largo / (t * camera.aspect) , m.l.r * 4.4);
  meta.alto = .12;
  const deitado = camera.aspect > 1.05;
  if (deitado) meta.longe = Math.max(largo / (t * camera.aspect * .55), m.l.r * 3.6);
  /* vira para o lado iluminado, sem perder o relevo da sombra */
  meta.giro = -.34;
  meta.alvo.copy(m.l.pos);
  /* o planeta fica fora do cartão: acima dele, ou ao lado quando a tela está deitada */
  if (deitado) { meta.alvo.x += Math.cos(meta.giro) * meta.longe * t * camera.aspect * .45; meta.alvo.z -= Math.sin(meta.giro) * meta.longe * t * camera.aspect * .45; }
  else meta.alvo.y -= meta.longe * t * .42;
}

/* ---------- toque ---------- */
const dedos = new Map();
let andou = 0, afastamento = 0;
const tela = $('#cena');
tela.addEventListener('pointerdown', e => {
  tela.setPointerCapture(e.pointerId);
  dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (dedos.size === 1) andou = 0; else andou = 99;
  afastamento = 0;
});
tela.addEventListener('pointermove', e => {
  const d = dedos.get(e.pointerId);
  if (!d || abertura) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  d.x = e.clientX; d.y = e.clientY;
  if (dedos.size === 2) {
    const [a, b] = [...dedos.values()], novo = Math.hypot(a.x - b.x, a.y - b.y);
    if (afastamento) aproximar(afastamento / novo);
    afastamento = novo;
    return;
  }
  andou += Math.abs(dx) + Math.abs(dy);
  meta.giro -= dx * .006;
  meta.alto = THREE.MathUtils.clamp(meta.alto + dy * .004, -.9, 1.1);
});
function soltar(e) {
  if (!dedos.delete(e.pointerId)) return;
  afastamento = 0;
  if (!abertura && andou < 9 && e.type === 'pointerup') tocar(e.clientX, e.clientY);
}
tela.addEventListener('pointerup', soltar);
tela.addEventListener('pointercancel', soltar);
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
  const achados = mundos.map(m => ({ m, t: naTela(m) }))
    .filter(({ t }) => !t.atras && Math.hypot(t.x - x, t.y - y) < Math.max(t.r * 1.15, 34))
    .sort((a, b) => a.t.d - b.t.d);
  if (achados.length) return focar(achados[0].m);
  if (foco) focar(null);
}
addEventListener('keydown', e => { if (e.key === 'Escape') abertura ? terminar() : focar(null); });

const nomes = LIVROS.map(l => {
  const el = document.createElement('span');
  if (l.serie) el.className = 'serie';
  el.innerHTML = `${l.titulo}<small>${l.serie || (l.p >= 1 ? 'concluído' : Math.round(l.p * 100) + '% lido')}</small>`;
  $('#nomes').append(el); return el;
});

/* ---------- o tempo ---------- */
let antes = 0, lentos = 0, quadro = 0, nevoa = 0;
function passo(agora) {
  quadro = requestAnimationFrame(passo);
  const dt = Math.min((agora - (antes || agora)) / 1000, .05); antes = agora;
  tempo.value += dt;
  const vivo = calmo ? 0 : 1;

  for (const m of mundos) {
    m.corpo.rotation.y += dt * .045 * vivo;
    if (m.po) m.po.rotation.y += dt * .02 * vivo;
    if (m.ceuNuvem) { m.ceuNuvem.rotation.y = m.corpo.rotation.y; m.u.giroNuvem.value = (m.u.giroNuvem.value + dt * .0022 * vivo) % 1; }
    const p = m.u.vivo.value, pronto = p >= 1 ? 1 : 0;
    m.premio.visible = !!pronto;
    m.aro.rotation.y += dt * .05 * vivo;
    if (m.aneis) { m.aneis.material.uniforms.forca.value = .35 + .65 * p; m.u.temAnel.value = .35 + .65 * p; }
    for (const lua of m.luas) {
      const d = lua.userData;
      if (d.premio) lua.visible = !!pronto;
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
    const o = foco ? orbita : { ...orbita, giro: orbita.giro + Math.sin(tempo.value * .09) * .05 * vivo };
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

  mundos.forEach((m, i) => {
    const t = naTela(m), el = nomes[i];
    el.style.transform = `translate(${t.x}px, ${t.y + t.r * (m.l.aneis ? 1.16 : 1.22) + 6}px)`;
    el.style.opacity = t.atras ? 0 : 1;
  });
}
document.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(quadro); antes = 0;
  if (!document.hidden) quadro = requestAnimationFrame(passo);
});

/* ---------- começar: tudo pronto antes da abertura, para ela não engasgar ---------- */
(async () => {
  try {
    let feitos = 0;
    const total = LIVROS.length * 2 + LIVROS.filter(l => l.brilho).length + LIVROS.filter(l => l.luz).length + LIVROS.filter(l => l.nuvens).length + 3;
    const contar = v => { $('#veu p').textContent = `Acendendo os mundos… ${Math.round(++feitos / total * 90)}%`; return v; };
    /* baixar, abrir a imagem e mandar para a placa: as três coisas travam se acontecerem no meio do movimento */
    const pronta = async nome => {
      const t = await textura(nome);
      await t.image.decode?.().catch(() => {});
      desenhista.initTexture(t);
      return contar(t);
    };
    enquadrar();
    LIVROS.forEach((l, i) => criarMundo(l, i, PRETO));
    ligarSerie(mundos[1], mundos[2]);
    estrelas(2600, 150, 240, 1.2, 3.4, 11);
    estrelas(700, 60, 130, 1.4, 5.5, 27);
    estrelas(260, 14, 55, 1, 4.5, 39);
    gas(); solDistante();
    const [ceu, lua] = await Promise.all([pronta('nebulosa'), pronta('lua'), ...mundos.map(async m => {
      const l = m.l;
      const [mapa, relevo, brilho, luz, nuvens] = await Promise.all([l.tex, l.tex + '-n', l.brilho, l.luz, l.nuvens].map(n => n && pronta(n)));
      m.u.mapa.value = mapa; m.u.relevo.value = relevo;
      if (brilho) m.u.brilho.value = brilho;
      if (luz) m.u.luz.value = luz;
      if (nuvens) { m.u.nuvens.value = nuvens; m.u.temNuvem.value = 1; m.ceuNuvem.visible = true; }
    })]);
    ceuDistante(ceu);
    await criarLuas(lua); contar();
    await aquecer();
    window.universoPronto = true;
    comecar();
  } catch (e) { console.error(e); semTresDimensoes(); }
})();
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
  let visto = false;
  try { visto = !!localStorage.getItem('universo-demo-visto-2'); } catch {}
  if (visto) terminar(); else abrir();
  quadro = requestAnimationFrame(passo);
  $('#veu').classList.add('some');
}

/* para os testes */
window.universo = { mundos: () => mundos.map(naTela), focar: i => focar(i == null ? null : mundos[i]), pular: terminar, rever: abrir, progresso: (i, p) => { mundos[i].u.vivo.value = p; }, abertura: () => abertura && abertura.t, ir: t => { if (abertura) abertura.t = t; }, nitidez: () => nitidez };
