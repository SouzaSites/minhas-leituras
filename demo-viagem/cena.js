// O filme é pré-renderizado no Blender; quando ele acaba, a mesma cena continua ao vivo em Three.js,
// com as mesmas coordenadas (Z para cima) e a câmera exatamente onde o filme parou.
import * as THREE from 'three';

const $ = s => document.querySelector(s);
const palco = $('#palco'), filme = $('#filme'), frase = $('#frase'), base = $('#base');
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SOL = V(.72, -.12, .46).normalize();

const tela = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
tela.setPixelRatio(Math.min(devicePixelRatio, 2));
tela.toneMapping = THREE.AgXToneMapping;
tela.toneMappingExposure = 1.25;
palco.prepend(tela.domElement);

const cena = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(67.4, 1, .1, 2000);
camera.up.set(0, 0, 1);

const carregador = new THREE.TextureLoader();
const textura = nome => { const t = carregador.load('tex/' + nome); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// ---------- céu: as seis faces renderizadas no Blender ----------
const ceu = new THREE.Group(); cena.add(ceu);
[[90, 0, 0], [90, 0, 90], [90, 0, 180], [90, 0, 270], [180, 0, 0], [0, 0, 0]].forEach((e, i) => {
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1002, 1002), new THREE.MeshBasicMaterial({ map: textura(`ceu${i}.jpg`), depthWrite: false, depthTest: false, toneMapped: false }));
  face.rotation.set(...e.map(THREE.MathUtils.degToRad), 'ZYX');
  face.position.set(0, 0, -500).applyEuler(face.rotation);
  face.renderOrder = -10; ceu.add(face);
});

// ---------- luz ----------
const sol = new THREE.DirectionalLight(new THREE.Color(1, .88, .7), 4.4); sol.position.copy(SOL); cena.add(sol);
const contra = new THREE.DirectionalLight(new THREE.Color(.3, .36, 1), .55); contra.position.set(-.8, -.3, -.2); cena.add(contra);

// ---------- atmosfera: mesmo cálculo raio a raio usado no filme ----------
function atmosfera(raio, cor, forca) {
  return new THREE.Mesh(new THREE.SphereGeometry(raio * 1.32, 64, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, side: THREE.BackSide, depthTest: false,
    uniforms: { centro: { value: V(0, 0, 0) }, raio: { value: raio }, cor: { value: V(...cor).divideScalar(255) }, forca: { value: forca }, luz: { value: SOL } },
    vertexShader: 'varying vec3 p; void main(){ vec4 w = modelMatrix * vec4(position,1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 centro, cor, luz; uniform float raio, forca; varying vec3 p;
      void main(){
        vec3 d = normalize(p - cameraPosition), oc = centro - cameraPosition;
        float b = dot(d, oc), imp = sqrt(max(dot(oc, oc) - b*b, 0.)), u = imp / raio;
        float dist = u < 1. ? b - sqrt(max(raio*raio - imp*imp, 0.)) : b;
        vec3 n = normalize(d * dist - oc);
        float lado = clamp(dot(n, luz) * .8 + .42, .05, 1.);
        float g = u < 1. ? pow(1. - sqrt(clamp(1. - u*u, 0., 1.)), 2.4) * 1.07
                         : exp(-(u - 1.) / .028) * .85 + exp(-(u - 1.) / .14) * .22;
        g *= smoothstep(1.32, 1.18, u);
        gl_FragColor = vec4(cor * clamp(g * lado * forca, 0., 1.), 1.);
      }`,
  }));
}

// ---------- planetas ----------
const mundos = {};
function planeta(nome, raio, pos, rot, mat, ar) {
  const eixo = new THREE.Group(); eixo.position.set(...pos);
  const geo = new THREE.SphereGeometry(raio, 128, 96); geo.rotateX(Math.PI / 2);
  const corpo = new THREE.Mesh(geo, mat); corpo.rotation.set(...rot, 'ZYX');
  eixo.add(corpo); cena.add(eixo);
  if (ar) { const halo = atmosfera(raio, ...ar); halo.position.copy(eixo.position); halo.material.uniforms.centro.value = eixo.position; halo.renderOrder = 5; cena.add(halo); }
  return (mundos[nome] = { eixo, corpo, raio });
}
const padrao = (nome, rugoso, brilho) => {
  const map = textura(nome);
  return new THREE.MeshStandardMaterial({ map, roughness: rugoso, metalness: 0, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: brilho });
};
planeta('azul', 7.5, [-2.5, 108, -7.5], [-.45, .15, 1.24], padrao('azul.jpg', .6, 0), [[92, 172, 255], 1.15]);
planeta('gigante', 9, [13.5, 50, -1], [.297, -.244, .28], padrao('gigante.jpg', .9, .075), [[255, 178, 96], .7]);
planeta('violeta', 3.2, [-4.3, 17, -2.6], [.3, .25, .35], padrao('violeta.jpg', .8, .07), [[165, 105, 255], 1]);
planeta('lua', 1.5, [.2, 50.5, 4.6], [.4, .2, 1.2], padrao('lua.jpg', .95, 0));

// anéis
{
  const geo = new THREE.RingGeometry(11.4, 20.5, 240, 1), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - 11.4) / 9.1, .5);
  const map = textura('aneis.png');
  const anel = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, transparent: true, opacity: .92, side: THREE.DoubleSide, roughness: 1, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .11, depthWrite: false }));
  anel.position.set(13.5, 50, -1); anel.rotation.set(THREE.MathUtils.degToRad(17), THREE.MathUtils.degToRad(-14), 0, 'ZYX'); cena.add(anel);
}

// pedras e poeira (sorteio fixo: a mesma cena sempre)
let semente = 11; const sorte = (a = 0, b = 1) => { semente = (semente * 16807) % 2147483647; return a + (b - a) * semente / 2147483647; };
{
  const geo = new THREE.IcosahedronGeometry(1, 3), p = geo.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + .2 * Math.sin(v.x * 4.1 + v.y * 2.3) + .16 * Math.sin(v.y * 6.7 - v.z * 3.9) + .1 * Math.sin(v.z * 11 + v.x * 7)); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals();
  const pedras = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: textura('lua.jpg'), roughness: 1, flatShading: true }), 520);
  const inc = new THREE.Euler(THREE.MathUtils.degToRad(17), THREE.MathUtils.degToRad(-14), 0, 'ZYX'), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  const soltas = [[-3.4, 63, -1.2, .55], [2.4, 74, 2.2, .42], [-2.2, 80, -2.4, .3], [3, 31, -2.8, .7], [-2.1, 27, 1.9, .5], [2.6, 9, 2.6, .34]];
  for (let i = 0; i < pedras.count; i++) {
    let pos, t;
    if (i < soltas.length) { pos = V(...soltas[i].slice(0, 3)); t = soltas[i][3]; }
    else { const a = sorte(0, Math.PI * 2), r = sorte(12, 24); pos = V(r * Math.cos(a), r * Math.sin(a), sorte(-.35, .35)).applyEuler(inc).add(V(13.5, 50, -1)); t = sorte(.025, .11); }
    q.setFromEuler(new THREE.Euler(sorte(0, 6), sorte(0, 6), sorte(0, 6)));
    pedras.setMatrixAt(i, m.compose(pos, q, V(t, t * sorte(.6, 1), t * sorte(.5, .9))));
  }
  cena.add(pedras);
}
{
  const n = 650, pos = new Float32Array(n * 3), cor = new Float32Array(n * 3), cores = [[.55, .7, 1], [1, .78, .4], [.8, .55, 1]];
  for (let i = 0; i < n; i++) { pos.set([sorte(-14, 14), sorte(0, 100), sorte(-14, 14)], i * 3); cor.set(cores[i % 3], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  cena.add(new THREE.Points(g, new THREE.PointsMaterial({ size: .05, vertexColors: true, transparent: true, opacity: .9 })));
}

// ---------- vistas de cada mundo ----------
const FIM = { olho: V(1, 88.5, -1), alvo: V(-.2, 112, -3.4) };   // último quadro do filme
const vistas = {
  azul: FIM,
  gigante: { olho: V(-4, 6, 13), alvo: V(13.5, 50, -3.5) },
  violeta: { olho: V(-3.2, 6.6, -1), alvo: V(-4.3, 17, -3.1) },
};
let atual = 'azul', viagem = null, olho = FIM.olho.clone(), alvo = FIM.alvo.clone();

// o astro do filme, atrás do mundo azul
const astro = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.translate(256, 256);
  const disco = (r, cores) => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); cores.forEach(([p, cor]) => gr.addColorStop(p, cor)); g.fillStyle = gr; g.fillRect(-256, -256, 512, 512); };
  disco(250, [[0, 'rgba(255,214,160,.55)'], [.18, 'rgba(255,190,120,.2)'], [1, 'rgba(255,170,100,0)']]);
  for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3 - .09); const gr = g.createLinearGradient(0, 0, 250, 0); gr.addColorStop(0, 'rgba(255,224,180,.5)'); gr.addColorStop(1, 'rgba(255,224,180,0)'); g.fillStyle = gr; g.fillRect(0, -1.5, 250, 3); g.restore(); }
  disco(26, [[0, '#fff'], [.45, '#fff6e4'], [1, 'rgba(255,220,170,0)']]);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const p = mundos.azul.eixo.position, ao = p.clone().sub(FIM.olho), d = ao.length(); ao.normalize();
  const lado = ao.clone().cross(V(0, 0, 1)).normalize(), cima = lado.clone().cross(ao).normalize();
  const rumo = lado.multiplyScalar(.55).add(cima.multiplyScalar(.84)).normalize(), a = Math.asin(7.86 / d) * .985;
  s.position.copy(FIM.olho).add(ao.multiplyScalar(Math.cos(a)).add(rumo.multiplyScalar(Math.sin(a))).multiplyScalar(70));
  s.scale.setScalar(34); cena.add(s); return s;
})();

function ir(nome) {
  if (nome === atual || !vistas[nome]) return;
  viagem = { t: 0, dur: calmo ? .01 : 3, de: olho.clone(), deAlvo: alvo.clone(), para: vistas[nome] };
  atual = nome;
  document.querySelectorAll('[data-mundo]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mundo === nome));
}
document.querySelectorAll('[data-mundo]').forEach(b => b.addEventListener('click', () => ir(b.dataset.mundo)));

// ---------- girar com o dedo ----------
const giro = { x: 0, y: 0, ult: null };
tela.domElement.addEventListener('pointerdown', e => { giro.ult = [e.clientX, e.clientY]; giro.x = giro.y = 0; tela.domElement.setPointerCapture(e.pointerId); });
tela.domElement.addEventListener('pointermove', e => {
  if (!giro.ult) return;
  giro.x = (e.clientX - giro.ult[0]) * .006; giro.y = (e.clientY - giro.ult[1]) * .006; giro.ult = [e.clientX, e.clientY];
  girar(giro.x, giro.y);
});
for (const ev of ['pointerup', 'pointercancel']) tela.domElement.addEventListener(ev, () => { giro.ult = null; });
function girar(x, y) {
  const c = mundos[atual].corpo, direita = V(1, 0, 0).applyQuaternion(camera.quaternion);
  c.rotateOnWorldAxis(V(0, 0, 1), x); c.rotateOnWorldAxis(direita, y);
}

function medir() {
  const w = innerWidth, h = innerHeight, a = w / h, tv = 18 / 27;
  tela.setSize(w, h, false);
  // o mesmo enquadramento do vídeo com object-fit: cover
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(a > 9 / 16 ? tv * 9 / 16 / a : tv));
  camera.aspect = a; camera.updateProjectionMatrix();
}
addEventListener('resize', medir); medir();

let antes = 0, vivo = false;
function quadro(agora) {
  requestAnimationFrame(quadro);
  const dt = Math.min((agora - antes) / 1000 || 0, .05); antes = agora;
  if (viagem) {
    viagem.t = Math.min(1, viagem.t + dt / viagem.dur);
    const k = viagem.t * viagem.t * viagem.t * (viagem.t * (viagem.t * 6 - 15) + 10);
    olho.lerpVectors(viagem.de, viagem.para.olho, k); alvo.lerpVectors(viagem.deAlvo, viagem.para.alvo, k);
    olho.z += Math.sin(k * Math.PI) * 5;   // passa por cima, em arco
    if (viagem.t === 1) viagem = null;
  }
  if (vivo && !calmo) {
    for (const [nome, m] of Object.entries(mundos)) if (!(giro.ult && nome === atual)) m.corpo.rotateOnWorldAxis(V(0, 0, 1), dt * (nome === 'lua' ? .05 : .018));
    if (!giro.ult && (Math.abs(giro.x) > 1e-4 || Math.abs(giro.y) > 1e-4)) { girar(giro.x, giro.y); giro.x *= .93; giro.y *= .93; }
  }
  camera.position.copy(olho); camera.lookAt(alvo); ceu.position.copy(olho);
  tela.render(cena, camera);
}
requestAnimationFrame(quadro);

// ---------- filme → cena ao vivo ----------
const FRASES = [[.6, 3.9, 'Seu ano foi uma viagem'], [4.6, 8.4, 'Cada livro, um mundo'], [10.2, 13.8, 'E esta é só a primeira parada']];
function legenda() {
  if (vivo) return;
  const f = FRASES.find(([a, b]) => filme.currentTime >= a && filme.currentTime < b);
  if (f) frase.textContent = f[2];
  frase.classList.toggle('ve', !!f);
  requestAnimationFrame(legenda);
}
function entregar() {
  if (vivo) return;
  vivo = true; frase.classList.remove('ve'); filme.pause(); filme.classList.add('foi'); base.classList.add('ve');
  $('#pular').hidden = true; $('#tocar').hidden = true; $('#rever').hidden = false;
}
function tocar() {
  vivo = false; viagem = null; ir('azul'); viagem = null; olho.copy(FIM.olho); alvo.copy(FIM.alvo);
  filme.classList.remove('foi'); base.classList.remove('ve'); $('#pular').hidden = false; $('#rever').hidden = true; $('#tocar').hidden = true;
  filme.currentTime = 0;
  filme.play().then(() => requestAnimationFrame(legenda)).catch(() => { $('#tocar').hidden = false; });
}
filme.addEventListener('ended', entregar);
filme.addEventListener('error', entregar);
$('#pular').addEventListener('click', entregar);
$('#rever').addEventListener('click', tocar);
$('#tocar').addEventListener('click', tocar);
if (calmo) entregar(); else tocar();
window.demo = { ir, entregar, tocar, mundos, estado: () => ({ vivo, atual, viajando: !!viagem }) };
