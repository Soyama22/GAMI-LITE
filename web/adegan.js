// GAMI Lite: adegan 3D. Semua ukuran dalam milimeter, mengikuti alat aslinya.
// Sumbu: x ke kanan (USB), y ke atas, z ke depan (soket banana).
import {
  NeutralToneMapping, AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3,
  CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Group, HalfFloatType, InstancedMesh,
  LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Path, PCFShadowMap, PerspectiveCamera,
  PlaneGeometry, PMREMGenerator, Points, Quaternion, Scene, Shape, ShaderMaterial, SphereGeometry, SRGBColorSpace,
  TextureLoader, TorusGeometry, TubeGeometry, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { RoundedBoxGeometry } from 'tambahan/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'tambahan/postprocessing/EffectComposer.js';
import { RenderPass } from 'tambahan/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'tambahan/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'tambahan/postprocessing/GTAOPass.js';
import { OutputPass } from 'tambahan/postprocessing/OutputPass.js';

const kanvas = document.getElementById('adegan');
const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
const kecil = matchMedia('(max-width: 820px)').matches;
const q = new URLSearchParams(location.search);
const halus = !kecil && q.get('mutu') !== 'rendah';

const jepit = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lembut = (x) => { x = jepit(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const campur = (a, b, t) => a + (b - a) * t;
const acak = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(42);

// ---------------------------------------------------------------- ukuran alat
const L = 42, D = 36, T = 2.6;          // lebar, dalam, tebal akrilik
const YT = 17, H = 25;                  // sambungan tutup, tinggi total
const YP = 18.6;                        // muka atas PCB
const PW = 36, PD = 30.2;               // PCB

let renderer, perlu = true, ledDaya, ledData, atasR, sambung;
try { renderer = new WebGLRenderer({ canvas: kanvas, antialias: !halus, powerPreference: 'high-performance' }); } catch { renderer = null; }
if (!renderer) document.documentElement.classList.add('tanpa-3d');
else mulai();

function mulai() {
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const LATAR = new Color('#0b0a14');
  scene.background = LATAR;
  const kam = new PerspectiveCamera(27, 1, 5, 1100);

  // ---------------------------------------------------------------- studio cahaya (pantulan)
  {
    const s = new Scene(); s.background = new Color(0x05040a);
    const panel = (w, h, c, k, x, y, z) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), side: DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    panel(11, 7, '#fff8ef', 2.9, -4, 9, 3);     // softbox utama
    panel(7, 9, '#fbf9ff', 3.1, -9, 4, 9);     // isi kiri depan, lebar dan lembut
    panel(1.1, 10, '#ffffff', 9, -11, 2, -1);   // strip tipis: kilau tepi
    panel(1.6, 9, '#b489ff', 4, 11, 3, -5);
    panel(13, 2.6, '#d9ccff', 1.5, -2, 6.4, -11); // pantulan miring di kaca tutup   // tepi ungu
    panel(6, 1.2, '#ff62e6', 1.5, -4, 1.2, -11); // tepi magenta belakang
    panel(16, 8, '#2c2148', 1, 0, -8, 2);       // pantulan lantai
    panel(6, 6, '#fffaf4', 2.2, 10, 4, 7);       // isi kanan depan
    const g = new PMREMGenerator(renderer);
    scene.environment = g.fromScene(s, .025).texture;
    scene.environmentIntensity = .8;
    g.dispose();
  }
  const kunci = new DirectionalLight('#fffaf3', 1.55);
  kunci.position.set(-40, 62, 66); kunci.castShadow = true;
  kunci.shadow.mapSize.set(halus ? 2048 : 1024, halus ? 2048 : 1024);
  Object.assign(kunci.shadow.camera, { left: -48, right: 48, top: 62, bottom: -36, near: 10, far: 190 });
  kunci.shadow.bias = -.0006; kunci.shadow.normalBias = .12; kunci.shadow.radius = 5;
  const rig = new Group(); scene.add(rig); rig.add(kunci, kunci.target);
  renderer.shadowMap.autoUpdate = false;
  const tepi = new DirectionalLight('#b79aff', .4); tepi.position.set(60, 30, -50); rig.add(tepi, tepi.target);
  const tepi2 = new DirectionalLight('#ea6cf5', .45); tepi2.position.set(-60, 14, -40); rig.add(tepi2, tepi2.target);

  // ---------------------------------------------------------------- bahan
  const muat = new TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tx = (n, warna) => { const t = muat.load(`tekstur/${n}.webp`, () => { perlu = true; }); t.anisotropy = aniso; if (warna) t.colorSpace = SRGBColorSpace; return t; };
  const papanMat = (n, bump, extra = {}) => new MeshPhysicalMaterial({ map: tx(n + '-w', true), roughnessMap: tx(n + '-r'), metalnessMap: tx(n + '-r'), bumpMap: tx(n + '-b'), bumpScale: bump, roughness: 1, metalness: 1, clearcoat: .55, clearcoatRoughness: .22, ...extra });
  const std = (c, r, m, x = {}) => new MeshPhysicalMaterial({ color: c, roughness: r, metalness: m, ...x });
  // akrilik putih susu: sedikit tembus cahaya, muka mengilap
  const akrilik = std('#f3f2f6', .42, 0, { clearcoat: .9, clearcoatRoughness: .2, emissive: '#dcd3f2', emissiveIntensity: .05, ior: 1.49 });
    const slotMat = std('#e6e3ec', .4, 0, { clearcoat: .6, clearcoatRoughness: .15 });
  const bening = halus
    ? std('#ffffff', .025, 0, { transmission: 1, thickness: 1.2, ior: 1.49, specularIntensity: 1, envMapIntensity: 1.25, clearcoat: 1, clearcoatRoughness: .02 })
    : std('#ffffff', .03, 0, { transparent: true, opacity: .13, depthWrite: false, envMapIntensity: 2 });
  const beningTepi = std('#f4f0ff', .05, 0, { transparent: true, opacity: .34, depthWrite: false, envMapIntensity: 1.6 });
  const timah = std('#b4b5bb', .34, 1), nikel = std('#cfcbc4', .17, 1), nikelGelap = std('#57534e', .35, 1, { side: BackSide });
  const emas = std('#d8ab52', .25, 1), baja = std('#98979a', .38, 1);
  const merah = std('#e3170f', .24, 0, { clearcoat: 1, clearcoatRoughness: .07 }), hitam = std('#0c0c0e', .24, 0, { clearcoat: 1, clearcoatRoughness: .07 });
  const chip = std('#17171a', .55, 0), chipTeks = std('#8b8b92', .6, 0), keramik = std('#d8c3a0', .5, 0), coklat = std('#8a6a4c', .5, 0), gelap = std('#0a0a0c', .6, 0);

  const alat = new Group(); scene.add(alat);
  const badan = new Group(), tutup = new Group(), depan = new Group(), papan = new Group(), sensor = new Group(), belakang = new Group();
  alat.add(badan, tutup, depan, papan, sensor, belakang);
  const tambah = (g, geo, mat, x = 0, y = 0, z = 0, bayang = true) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = bayang; m.receiveShadow = true; g.add(m); return m; };
  const kotak = (w, h, d, r = .22) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
  const pelat = (shape, tebal, bevel = .2) => { const g = new ExtrudeGeometry(shape, { depth: tebal - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 40 }); g.translate(0, 0, bevel); return g; };
  const lubangBulat = (x, y, r) => { const p = new Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };
  const lonjong = (cx, cy, w, h) => { const p = new Path(), r = h / 2, a = w / 2 - r; p.absarc(cx - a, cy, r, Math.PI * .5, Math.PI * 1.5, false); p.absarc(cx + a, cy, r, -Math.PI * .5, Math.PI * .5, false); p.closePath(); return p; };

  // ---------------------------------------------------------------- casing bawah
  const LD = L - T * 2;                       // lebar panel depan, dijepit dinding samping
  tambah(badan, kotak(T, YT, D), akrilik, -L / 2 + T / 2, YT / 2, 0);
  tambah(badan, kotak(T, YT, D), akrilik, L / 2 - T / 2, YT / 2, 0);
  tambah(badan, kotak(LD, T, D - T * 2), akrilik, 0, T / 2 + 2.1, 0);

  // ---------------------------------------------------------------- panel depan: lekukan, lubang soket, slot pengunci
  {
    const s = new Shape(), w = LD / 2 - .06;
    s.moveTo(-w, 0); s.lineTo(-6.2, 0); s.lineTo(-3.6, 1.9); s.lineTo(3.6, 1.9); s.lineTo(6.2, 0); s.lineTo(w, 0); s.lineTo(w, YT); s.lineTo(-w, YT); s.closePath();
    const X = [-13.2, -4.4, 4.4, 13.2], YJ = 9.4;
    X.forEach((x) => s.holes.push(lubangBulat(x, YJ, 3)));
    for (const x of [-12, 12]) { const p = new Path(); p.moveTo(x - 3.2, 2.2); p.lineTo(x - 3.2, 4.2); p.lineTo(x + 3.2, 4.2); p.lineTo(x + 3.2, 2.2); p.closePath(); s.holes.push(p); }
    const z0 = D / 2 - T;
    tambah(depan, pelat(s, T, .16), akrilik, 0, 0, z0);
    for (const x of [-12, 12]) tambah(depan, kotak(6.3, 1.9, T, .08), slotMat, x, 3.2, z0 + T / 2 - .12);
    // soket banana: kerah plastik dan selongsong nikel berbilah
    const kerah = new LatheGeometry([[2.05, -1], [3.0, -1], [3.0, 0], [3.95, 0], [3.98, .4], [3.98, 2.2], [3.86, 2.75], [3.5, 3.15], [3.0, 3.3], [2.55, 3.28], [2.2, 3.05], [2.05, 2.7], [2.05, -1]].map(([a, b]) => new Vector2(a, b)), halus ? 72 : 40);
    const selongsong = new LatheGeometry([[1.62, -7], [2.04, -7], [2.04, 2.45], [1.94, 2.62], [1.78, 2.62], [1.64, 2.4], [1.62, -7]].map(([a, b]) => new Vector2(a, b)), halus ? 64 : 36);
    const bilah = new BoxGeometry(.1, 8.6, .2), belakang = new CylinderGeometry(3.4, 3.4, 2.2, 6), ulir = new CylinderGeometry(2.6, 2.6, 6, 28), dasar = new CircleGeometry(1.7, 28);
    X.forEach((x, i) => {
      const j = new Group(); j.position.set(x, YJ, D / 2); j.rotation.x = Math.PI / 2; depan.add(j);
      tambah(j, kerah, i % 2 ? hitam : merah); tambah(j, selongsong, nikel); tambah(j, new CylinderGeometry(1.62, 1.62, 9.4, 32, 1, true), nikelGelap, 0, -2.2, 0, false);
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, b = tambah(j, bilah, nikel, Math.cos(a) * 1.57, -2.2, Math.sin(a) * 1.57, false); b.rotation.y = -a; }
      const d = tambah(j, dasar, gelap, 0, -6.6, 0, false); d.rotation.x = -Math.PI / 2;
      tambah(j, ulir, i % 2 ? hitam : merah, 0, -T - 1.8, 0); tambah(j, belakang, baja, 0, -T - 1.2, 0);
    });
  }

  // ---------------------------------------------------------------- panel belakang: soket DC (+ ke IN+, - ke GND bersama)
  const YD = 9, XD = 13.2;                  // segaris dengan banana paling kanan
  {
    const w = LD / 2 - .06, s = new Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, YT); s.lineTo(-w, YT); s.closePath(); s.holes.push(lubangBulat(XD, YD, 4));
    tambah(belakang, pelat(s, T, .16), akrilik, 0, 0, -D / 2);
    const j = new Group(); j.position.set(XD, YD, -D / 2); j.scale.set(.8, 1, .8); j.rotation.x = -Math.PI / 2; belakang.add(j);
    const putaran3 = (p, n = 64) => new LatheGeometry(p.map(([a, b]) => new Vector2(a, b)), n);
    tambah(j, putaran3([[3, -9], [4.9, -9], [4.9, 0], [6.1, 0], [6.15, .35], [6.1, 1.5], [5.8, 1.95], [5.2, 2.15], [4.2, 2.15], [3.5, 1.95], [3.2, 1.6], [3, 1.2], [3, -9]]), hitam);
    tambah(j, putaran3([[2.72, -8.6], [3.02, -8.6], [3.02, 1.05], [2.86, 1.2], [2.72, 1], [2.72, -8.6]]), nikel);
    tambah(j, new CylinderGeometry(2.74, 2.74, 9.6, 40, 1, true), nikelGelap, 0, -3.8, 0, false);
    const d = tambah(j, new CircleGeometry(2.74, 32), gelap, 0, -8.2, 0, false); d.rotation.x = -Math.PI / 2;
    tambah(j, putaran3([[0, -8.2], [1.02, -8.2], [1.02, -.5], [.86, -.18], [.5, 0], [0, .04]], 32), nikel); // pin tengah
    const mur = tambah(j, new CylinderGeometry(6.3, 6.3, 2, 6), baja, 0, -T - 1.1, 0); mur.rotation.y = Math.PI / 6;
    for (const [x, h] of [[-2.2, 3.6], [2.2, 3.6]]) tambah(j, kotak(1.6, h, .35, .1), emas, x, -10.4, 0);
  }

  // ---------------------------------------------------------------- tutup: bingkai akrilik menonjol sedikit + kaca bening
  {
    const h = H - YT, y = YT + h / 2, M = .7, Z = D / 2 + M, X = L / 2 + .25;
    tambah(tutup, kotak(L - T * 2, h, T), akrilik, 0, y, Z - T / 2);
    tambah(tutup, kotak(L - T * 2, h, T), akrilik, 0, y, -D / 2 + T / 2);
    tambah(tutup, kotak(T, h, D + M), akrilik, -X + T / 2, y, M / 2);
    const s = new Shape(), a = -D / 2, b = Z; s.moveTo(a, 0); s.lineTo(b, 0); s.lineTo(b, h); s.lineTo(a, h); s.closePath(); s.holes.push(lonjong(0, 21.15 - YT, 10.6, 4.4));
    const kn = tambah(tutup, pelat(s, T, .16), akrilik, X, YT, 0); kn.rotation.y = -Math.PI / 2; kn.position.x = X;
    // lapis bening di sisi USB, seperti di alat aslinya
    const s2 = new Shape(); s2.moveTo(a, .05); s2.lineTo(b - M, .05); s2.lineTo(b - M, h); s2.lineTo(a, h); s2.closePath(); s2.holes.push(lonjong(0, 21.15 - YT, 11.4, 5));
    const kb = tambah(tutup, pelat(s2, 1.1, .1), beningTepi, 0, YT, 0, false); kb.rotation.y = -Math.PI / 2; kb.position.x = X + 1.25;
    tambah(badan, kotak(1.1, YT - .05, D, .1), beningTepi, L / 2 + .6, YT / 2, 0, false);
    const kw = L - T * 2 + .5, kd = D - T * 2 + M;
    tambah(tutup, new BoxGeometry(kw, 1.6, kd), bening, 0, H - 1.15, M / 2, false);
    // tepi kaca yang menangkap cahaya
    for (const [w, d, x, z] of [[kw, .16, 0, -kd / 2 + M / 2 + .1], [kw, .16, 0, kd / 2 + M / 2 - .1], [.16, kd, -kw / 2 + .1, M / 2], [.16, kd, kw / 2 - .1, M / 2]]) tambah(tutup, new BoxGeometry(w, 1.5, d), beningTepi, x, H - 1.15, z, false);
  }

  // ---------------------------------------------------------------- PCB + ESP32-C3
  const px = (x) => (x - 505) * .0423333, pz = (y) => (y - 490.5) * .0423333; // piksel 600 dpi -> mm
  {
    const sisi = std('#2a1152', .5, 0), bawah = std('#3a1870', .35, 0, { clearcoat: .5 });
    const b = new Mesh(new BoxGeometry(PW, 1.6, PD), [sisi, sisi, papanMat('papan', 1.4), bawah, sisi, sisi]);
    b.position.y = YP - .8; b.castShadow = b.receiveShadow = true; papan.add(b);
    // solderan header: gumpal tak beraturan
    const bola = new SphereGeometry(1, 20, 14);
    for (let i = 0; i < 8; i++) {
      const g = bola.clone(), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), n = 1 + .1 * Math.sin(x * 4 + i * 2) + .08 * Math.cos(z * 5 + i); p.setXYZ(k, x * n, y * (1.05 - .35 * (x * x + z * z)), z * n); }
      g.computeVertexNormals();
      const m = tambah(papan, g, timah, px(212), YP, pz(294 + 60 * i)); m.scale.set(.98, .95 + acak() * .3, .98);
      tambah(papan, new CylinderGeometry(.3, .36, .6, 10), timah, px(212) + (acak() - .5) * .2, YP + 1.15, pz(294 + 60 * i));
    }
    // R1 R2 R3 D1
    const smd = (x, y, w, d, mat, ujung) => { const tegak = d > w, g = new Group(); g.position.set(px(x), YP, pz(y)); if (tegak) g.rotation.y = Math.PI / 2; papan.add(g); const a = Math.max(w, d), c = Math.min(w, d); tambah(g, kotak(a - .7, .55, c, .06), mat, 0, .34, 0); if (ujung) for (const k of [-1, 1]) tambah(g, kotak(.42, .57, c + .02, .08), timah, k * (a / 2 - .2), .33, 0); for (const k of [-1, 1]) { const s = tambah(g, bola, timah, k * (a / 2 + .12), .05, 0); s.scale.set(.42, .34, c * .42); } return g; };
    smd(307, 678, 2.1, 1.25, gelap, true); smd(307, 735, 2.1, 1.25, gelap, true); smd(348, 588, 1.25, 2.1, gelap, true);
    const d1 = smd(282, 572, 1.6, 2.9, chip, false); tambah(d1, kotak(.3, .57, 1.62, .04), std('#d9d9de', .5, 0), -.62, .35, 0);

    // modul ESP32-C3 SuperMini, USB di kanan
    const esp = new Group(); esp.position.set(px(668), YP + .12, pz(486)); papan.add(esp);
    const es = std('#0d0d10', .5, 0), eb = new Mesh(new BoxGeometry(22.5, 1, 17.8), [es, es, papanMat('esp', .8, { clearcoat: .4 }), es, es, es]);
    eb.position.y = .5; eb.castShadow = eb.receiveShadow = true; esp.add(eb);
    const E = 1; // muka atas modul
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { // solder kastela
      const m = tambah(esp, bola, timah, -11.25 + 1.9 + 2.54 * i, .28, s * 9.35); m.scale.set(.88, .62 + acak() * .2, .85);
      const t = tambah(esp, bola, timah, -11.25 + 1.9 + 2.54 * i, 1, s * 8.35); t.scale.set(.6, .28, .58);
    }
    // QFN diputar 45 derajat
    const qfn = new Group(); qfn.position.set(-1.2, E, .6); qfn.rotation.y = Math.PI / 4; esp.add(qfn);
    tambah(qfn, kotak(5, .85, 5, .08), chip, 0, .46, 0);
    { const c = document.createElement('canvas'); c.width = c.height = 256; const k = c.getContext('2d'); k.fillStyle = '#fff'; k.textAlign = 'center'; k.font = '600 40px "Plus Jakarta Sans",sans-serif'; k.fillText('ESP32-C3', 128, 112); k.font = '500 26px "Plus Jakarta Sans",sans-serif'; k.fillText('FH4', 128, 152); k.beginPath(); k.arc(34, 222, 9, 0, 7); k.fill(); const t = new CanvasTexture(c); t.anisotropy = aniso; const m = new Mesh(new PlaneGeometry(4.7, 4.7), new MeshStandardMaterial({ color: '#77777e', alphaMap: t, transparent: true, roughness: .7 })); m.rotation.x = -Math.PI / 2; m.position.y = .895; qfn.add(m); }
    const im = (geo, mat, arr) => { const m = new InstancedMesh(geo, mat, arr.length), M4 = new Matrix4(), Q = new Quaternion(), Yx = new Vector3(0, 1, 0); arr.forEach(([x, y, z, r = 0, sx = 1, sy = 1, sz = 1], i) => m.setMatrixAt(i, M4.compose(new Vector3(x, y, z), Q.setFromAxisAngle(Yx, r), new Vector3(sx, sy, sz)))); m.castShadow = m.receiveShadow = true; return m; };
    const kaki = []; for (let s = 0; s < 4; s++) for (let i = 0; i < 8; i++) { const a = s * Math.PI / 2, u = -1.75 + i * .5, v = 2.62; kaki.push([Math.cos(a) * u + Math.sin(a) * v, .08, -Math.sin(a) * u + Math.cos(a) * v, a]); }
    qfn.add(im(new BoxGeometry(.26, .16, .42), timah, kaki));
    // kristal, antena keramik merah
    tambah(esp, kotak(3.2, .5, 2.5, .1), emas, -5, E + .25, -4.6); tambah(esp, kotak(2.75, .3, 2.05, .12), std('#dcd2bd', .35, .75), -5, E + .62, -4.6);
    tambah(esp, kotak(2, 1.3, 3.1, .1), std('#c70d16', .3, 0, { clearcoat: .9, clearcoatRoughness: .12 }), -9.2, E + .66, .2);
    for (const k of [-1, 1]) tambah(esp, kotak(2.06, 1.34, .75, .12), std(k > 0 ? '#d9a55a' : '#cfcfd4', .28, .9), -9.2, E + .67, .2 + k * 1.75);
    // tombol BOOT dan RST
    for (const z of [-5.1, 5.1]) { tambah(esp, kotak(3, 1.2, 3.9, .15), baja, 5, E + .6, z); tambah(esp, new CylinderGeometry(.95, 1, .6, 28), gelap, 5, E + 1.35, z); for (const k of [-1, 1]) tambah(esp, kotak(.9, .2, .8, .05), timah, 5 + k * 1.3, E + .1, z + 2.1); }
    // komponen kecil: badan + dua ujung timah
    const kecil_ = [], ujung = [], K = [];
    for (const [x, z, r] of [[-7.2, -2.6, 0], [-5.6, -1.6, 1], [-7.4, 3.3, 0], [-5.8, 4.8, 1], [-4.2, 5.6, 0], [-2.2, 5.8, 1], [-.6, 6, 0], [1, 5.9, 1], [2.2, 4.6, 0], [2.6, 2.6, 1], [2.8, .4, 0], [2.6, -2, 1], [1.6, -4, 0], [.2, -5.4, 1], [-1.6, -5.6, 0], [-2.8, -4, 1], [2.6, -5.8, 0], [7.4, -5.9, 1], [7.5, 5.8, 1], [3.2, -3.4, 1], [-7.8, -6, 0], [-.2, -3.9, 0]]) { const a = r * Math.PI / 2; K.push([x, E + .25, z, a]); for (const k of [-1, 1]) ujung.push([x + Math.cos(a) * k * .42, E + .26, z - Math.sin(a) * k * .42, a]); }
    esp.add(im(kotak(.62, .45, .56, .05), coklat, K.filter((_, i) => i % 3))); esp.add(im(kotak(.62, .45, .56, .05), gelap, K.filter((_, i) => !(i % 3)))); esp.add(im(kotak(.26, .5, .6, .06), timah, ujung));
    tambah(esp, kotak(1.6, 1.05, 2.9, .12), chip, .6, E + .55, -6.9 + 1.2).rotation.y = Math.PI / 2; // regulator
    ledDaya = tambah(esp, kotak(.9, .4, 1.5, .1), new MeshStandardMaterial({ color: '#300', emissive: '#ff2a18', emissiveIntensity: 0 }), 8.2, E + .2, 7.2);
    ledData = tambah(esp, kotak(.9, .4, 1.5, .1), new MeshStandardMaterial({ color: '#013', emissive: '#3a8bff', emissiveIntensity: 0 }), 8.2, E + .2, -7.2);
    // soket USB-C: selongsong lonjong berongga
    const s = new Shape(); { const r = 1.6, a = 4.47 - r; s.absarc(-a, 0, r, Math.PI * .5, Math.PI * 1.5, false); s.absarc(a, 0, r, -Math.PI * .5, Math.PI * .5, false); s.closePath(); s.holes.push(lonjong(0, 0, 8.4, 2.66)); }
    const u = tambah(esp, pelat(s, 7.3, .08), baja, 12.6, E + 1.62, 0); u.rotation.y = -Math.PI / 2; u.position.x = 12.6;
    tambah(esp, kotak(.4, 2.6, 8.2, .1), gelap, 5.7, E + 1.62, 0); tambah(esp, kotak(5, .7, 6.6, .1), gelap, 8.6, E + 1.62, 0);
    const kon = []; for (let i = 0; i < 12; i++) kon.push([9.2, E + 2, -2.75 + i * .5]); esp.add(im(new BoxGeometry(3.4, .05, .26), emas, kon));
    for (const z of [-4.5, 4.5]) for (const x of [6.8, 10.6]) tambah(esp, kotak(1.3, .7, .7, .1), timah, x, E + .3, z);
  }

  // ---------------------------------------------------------------- modul INA226 (menghadap ke bawah di dalam casing)
  const isiSensor = new Group(); sensor.add(isiSensor);
  {
    const si = std('#0e2f75', .5, 0), b = new Mesh(new BoxGeometry(19, 1.6, 20.3), [si, si, papanMat('ina', 1), std('#1546a8', .4, 0, { clearcoat: .5 }), si, si]);
    b.castShadow = b.receiveShadow = true; isiSensor.add(b);
    const y = .8, p = (u, v) => [(u - 95) / 10, (v - 101.5) / 10];
    // dua R050 (ukuran 2512) ditumpuk: badan keramik putih, lapisan hitam bertulisan, ujung logam
    const rx = p(121, 0)[0], rz = p(0, 101.5)[1];
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const k2 = c.getContext('2d'); k2.fillStyle = '#fff'; k2.textAlign = 'center'; k2.font = '700 190px "Plus Jakarta Sans",sans-serif'; k2.fillText('R050', 256, 196); const t = new CanvasTexture(c); t.anisotropy = aniso;
    const cetak = new MeshStandardMaterial({ color: '#f1eef8', alphaMap: t, transparent: true, roughness: .6 }), keramik = std('#eee9dd', .55, 0), lapis = std('#131216', .42, 0, { clearcoat: .35 });
    const R050 = () => {
      const r = new Group();
      tambah(r, kotak(3.1, .52, 6, .04), keramik, 0, .3, 0); tambah(r, kotak(3, .14, 4.5, .05), lapis, 0, .6, 0);
      for (const k of [-1, 1]) tambah(r, kotak(3.2, .66, .86, .1), timah, 0, .33, k * 2.78);
      const m = new Mesh(new PlaneGeometry(3.9, 1.95), cetak); m.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); m.position.y = .68; r.add(m);
      return r;
    };
    const bawah = R050(); bawah.position.set(rx, y, rz); isiSensor.add(bawah);
    atasR = R050(); atasR.userData.y = y + .7; atasR.position.set(rx + .07, y + .7, rz - .05); atasR.rotation.y = .025; isiSensor.add(atasR);
    sambung = new Group(); isiSensor.add(sambung);
    for (const k of [-1, 1]) {
      tambah(isiSensor, new SphereGeometry(1, 28, 14), timah, rx, y + .04, rz + k * 3.2).scale.set(1.5, .5, .55);
      tambah(sambung, new SphereGeometry(1, 28, 14), timah, rx, y + .66, rz + k * 3.16).scale.set(1.35, .2, .16);
    }
    // INA226 MSOP-10
    const [cx, cz] = p(76, 66); tambah(isiSensor, kotak(3, 1, 3, .12), chip, cx, y + .6, cz);
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) tambah(isiSensor, kotak(1, .16, .24, .04), timah, cx + k * 1.9, y + .12, cz - 1 + i * .5);
    for (const [u, v] of [[92, 40], [78, 118], [78, 134], [60, 168], [74, 168]]) { const [x, z] = p(u, v); tambah(isiSensor, kotak(.7, .45, .85, .05), coklat, x, y + .26, z); for (const k of [-1, 1]) tambah(isiSensor, kotak(.3, .5, .9, .06), timah, x + k * .5, y + .26, z); }
    for (let i = 0; i < 8; i++) { const [x, z] = p(13, 12.6 + 25.4 * i); tambah(isiSensor, new SphereGeometry(.72, 18, 12), timah, x, y, z).scale.y = .7; tambah(isiSensor, new CylinderGeometry(.32, .32, 7, 10), emas, x, -3, z); }
    tambah(isiSensor, kotak(2.5, 2.5, 20.3, .2), gelap, p(13, 0)[0], -2.1, 0);
  }
  // di dalam casing: terbalik, header tepat di bawah barisan pad PCB
  const SX = px(212) + 8.2, SY = 12.2, SZ = pz(504);

  // ---------------------------------------------------------------- kabel banana: empat steker jantan ke soket depan
  const colok = [];
  {
    const sarung = [[1.5, 3.5], [3.5, 3.5], [3.8, 3.75], [3.85, 4.2], [3.85, 8], [3.7, 8.5], [3.3, 8.8]];
    for (let i = 0; i < 5; i++) { const y = 9.6 + i * 2; sarung.push([3.3, y], [3.62, y + .35], [3.62, y + 1], [3.3, y + 1.35]); }
    sarung.push([3.3, 20], [3.1, 21], [2.5, 22.2], [2.2, 23.4], [2.05, 28.4], [1.75, 29], [1.2, 29.1]);
    const gSarung = new LatheGeometry(sarung.map(([a, b]) => new Vector2(a, b)), halus ? 56 : 32);
    const gPin = new LatheGeometry([[0, -6], [.7, -5.9], [1.15, -5.3], [1.3, -4], [1.52, -1.5], [1.35, 1.2], [1.35, 2.2], [1.6, 2.4], [1.6, 3.6]].map(([a, b]) => new Vector2(a, b)), 32);
    const kulit = [std('#d5140d', .36, 0, { clearcoat: .5, clearcoatRoughness: .3 }), std('#141316', .38, 0, { clearcoat: .5, clearcoatRoughness: .3 })];
    // ujung: banana 1 dan 2 (VBS) probe jarum, banana 3 dan 4 (IN-) jepit buaya. Sumbu ujung = +x, tergeletak di lantai.
    const putar = (a, n = 40) => new LatheGeometry(a.map(([r, y]) => new Vector2(r, y)), n);
    const gProbe = putar([[1.25, -3], [1.8, -.5], [2.5, 4], [3.2, 8], [3.5, 12], [3.5, 14], [3.2, 14.4], [3.2, 15], [3.5, 15.4], [3.5, 17], [3.2, 17.4], [3.2, 18], [3.5, 18.4], [3.5, 20], [3.2, 20.4], [3.2, 21], [3.5, 21.4], [3.5, 30], [3.1, 34], [3.2, 36.4], [5.1, 37], [5.3, 37.7], [5.1, 38.4], [3.1, 39], [2.5, 44], [2, 50], [1.7, 51.4], [.9, 51.6]]);
    const gJarum = putar([[.95, 50], [.95, 59.5], [.8, 60.5], [.12, 64.4], [0, 64.5]], 28);
    const gSelubung = putar([[1.25, -3], [1.8, -.5], [2.1, 3], [2.5, 5], [3.5, 9], [3.9, 14], [3.8, 20], [3.5, 22.6], [3.1, 23], [2.5, 22.6]]);
    const rahang = new Shape(); rahang.moveTo(16, .25); rahang.lineTo(24, .25); for (let x = 24; x < 37.5; x += 1.5) { rahang.lineTo(x + .75, 1.15); rahang.lineTo(x + 1.5, .25); } rahang.lineTo(39.6, .3); rahang.lineTo(39.9, 1.1); rahang.lineTo(38.6, 2.2); rahang.lineTo(31, 3); rahang.lineTo(23, 2.7); rahang.lineTo(16, 1.8); rahang.closePath();
    const gRahang = new ExtrudeGeometry(rahang, { depth: 4.2, bevelEnabled: true, bevelSize: .16, bevelThickness: .16, bevelSegments: 2 }); gRahang.translate(0, 0, -2.1);
    // [x banana, titik kabel dari steker ke ujung, arah tergeletak]
    const JALUR = [
      [-13.2, [[-13.2, 9.3, 54], [-12.4, 5.6, 63], [-8.5, 2, 74.5], [-2, 1.35, 85], [4.6, 2.1, 89.8], [10.8, 3.6, 90.1]], [14, 3.7, 88.7], [69.8, 66.2]],
      [-4.4, [[-4.4, 9.3, 53], [-4.3, 5.4, 61], [-2.6, 1.9, 71], [2, 1.5, 78], [7.4, 2.4, 78.6], [11.2, 3.6, 76.8]], [14.2, 3.7, 75.3], [69.5, 51.9]],
      [4.4, [[4.4, 9.2, 53], [5, 5.2, 60], [9, 1.8, 67], [16, 1.35, 67.6], [25, 1.6, 60.6], [33.2, 3, 53.2]], [36, 3.2, 51.5], [72, 34]],
      [13.2, [[13.3, 9, 52], [14.6, 5, 57.6], [19, 1.9, 59.6], [25, 1.35, 53.6], [29.6, 1.9, 46], [32, 2.9, 41.6]], [34.4, 3.2, 38.9], [70, 21.5]],
    ];
    JALUR.forEach(([x, titik, pangkal, arah], i) => {
      const k = new Group(); k.visible = false; scene.add(k); colok.push(k); const warna = kulit[i % 2];
      const st = new Group(); st.position.set(x, 9.4, D / 2); st.rotation.x = Math.PI / 2; k.add(st); tambah(st, gSarung, warna); tambah(st, gPin, nikel);
      tambah(k, new TubeGeometry(new CatmullRomCurve3([[x, 9.4, D / 2 + 27], ...titik, pangkal].map((v) => new Vector3(...v)), false, 'centripetal'), 110, 1.25, 14), warna);
      const u = new Group(); u.position.set(...pangkal); u.rotation.y = Math.atan2(-(arah[1] - pangkal[2]), arah[0] - pangkal[0]); k.add(u);
      if (i < 2) { for (const [geo, mat] of [[gProbe, warna], [gJarum, nikel]]) tambah(u, geo, mat).rotation.z = -Math.PI / 2; }
      else {
        const b = tambah(u, gSelubung, warna); b.rotation.z = -Math.PI / 2; b.scale.set(.82, 1, 1);
        for (const a of [1, -1]) { const r = new Group(); r.position.x = 17; r.rotation.z = a * .13; u.add(r); const m = tambah(r, gRahang, timah, -17, 0, 0); m.scale.y = a; }
      }
    });
  }

  // ---------------------------------------------------------------- kabel USB-C
  const kabel = new Group(); scene.add(kabel);
  const denyut = { value: 0 }, nyala = { value: 0 };
  {
    const s = new Shape(), r = 1.2, a = 4.15 - r; s.absarc(-a, 0, r, Math.PI * .5, Math.PI * 1.5, false); s.absarc(a, 0, r, -Math.PI * .5, Math.PI * .5, false); s.closePath(); s.holes.push(lonjong(0, 0, 7.5, 1.7));
    const u = tambah(kabel, pelat(s, 6.6, .08), baja); u.rotation.y = Math.PI / 2; u.position.x = -6.6;
    tambah(kabel, kotak(17, 6, 11.4, 2.2), std('#141218', .5, 0, { clearcoat: .3, clearcoatRoughness: .4 }), 8.4, 0, 0);
    tambah(kabel, kotak(.5, 4.6, 10, .2), std('#8d5cff', .4, .2), 1.4, 0, 0).scale.set(1, 1.36, 1.15);
    const kurva = new CatmullRomCurve3([[16, 0, 0], [26, 0, 0], [40, -3, 3], [56, -13, 12], [76, -20, 30], [110, -20.2, 46], [170, -20.2, 50]].map((v) => new Vector3(...v)));
    const bahan = std('#17141f', .62, 0); bahan.onBeforeCompile = (sh) => {
      sh.uniforms.uD = denyut; sh.uniforms.uN = nyala;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=uv.x;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vU;uniform float uD,uN;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat k=fract(vU*5.-uD*.8);totalEmissiveRadiance+=vec3(.72,.22,1.)*(smoothstep(.7,.88,k)*smoothstep(1.,.92,k)*1.7)*uN;');
    }; bahan.defines = { ...bahan.defines, USE_UV: '' };
    tambah(kabel, new TubeGeometry(kurva, 120, 1.7, 16), bahan); tambah(kabel, new CylinderGeometry(1.8, 2.5, 5, 24), gelap, 18.5, 0, 0).rotation.z = -Math.PI / 2;
  }

  // ---------------------------------------------------------------- lantai: jalur sirkuit menyala
  const lantai = (() => {
    const N = kecil ? 1024 : 2048, c = document.createElement('canvas'); c.width = c.height = N; const k = c.getContext('2d'); k.fillStyle = '#000'; k.fillRect(0, 0, N, N); k.lineCap = 'butt'; k.lineJoin = 'round';
    const C = N / 2, u = N / 64, ARAH = [[1, 0], [.7071, .7071], [0, 1], [-.7071, .7071], [-1, 0], [-.7071, -.7071], [0, -1], [.7071, -.7071]];
    for (let i = 0; i < (kecil ? 70 : 105); i++) {
      const a = acak() * Math.PI * 2, r0 = (8 + acak() * 22) * u; let x = C + Math.cos(a) * r0, y = C + Math.sin(a) * r0, d = Math.round(a / (Math.PI / 4) + acak() * 1.4 - .7) & 7;
      const fase = Math.floor(acak() * 255), n = 2 + Math.floor(acak() * 4), seg = []; let tot = 0;
      for (let s = 0; s < n; s++) { const p = (1.4 + acak() * 5) * u; seg.push([x, y, x += ARAH[d][0] * p, y += ARAH[d][1] * p, p]); tot += p; d = (d + (acak() > .5 ? 1 : 7)) & 7; }
      let t = 0; const lw = u * (acak() > .8 ? .22 : .11);
      for (const [x1, y1, x2, y2, p] of seg) { const g = k.createLinearGradient(x1, y1, x2, y2); g.addColorStop(0, `rgb(255,${Math.round(t / tot * 255)},${fase})`); t += p; g.addColorStop(1, `rgb(255,${Math.round(t / tot * 255)},${fase})`); k.strokeStyle = g; k.lineWidth = lw; k.beginPath(); k.moveTo(x1, y1); k.lineTo(x2, y2); k.stroke(); }
      k.strokeStyle = `rgb(255,255,${fase})`; k.lineWidth = u * .1; k.beginPath(); k.arc(x, y, u * .3, 0, 7); k.stroke();
    }
    const t = new CanvasTexture(c); t.anisotropy = aniso;
    const m = new Mesh(new PlaneGeometry(420, 420), new ShaderMaterial({
      transparent: true, depthWrite: true, uniforms: { p: { value: t }, w: { value: 0 }, n: { value: 1 }, bayang: { value: 1 }, latar: { value: LATAR } },
      vertexShader: 'varying vec2 v;varying vec3 q;void main(){v=uv;q=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;varying vec3 q;uniform sampler2D p;uniform float w,n,bayang;uniform vec3 latar;
        float ring(float r,float R,float t){return exp(-pow((r-R)/t,2.));}
        void main(){vec2 a=q.xy;float r=length(a);vec4 s=texture2D(p,v);float jauh=smoothstep(205.,40.,r);
        float mk=smoothstep(.15,.75,s.r);float kb=s.b/max(s.r,.004),kg=s.g/max(s.r,.004);float k=fract(kb*3.+w*.13-kg);float pul=smoothstep(.84,1.,k);
        vec3 ungu=vec3(.36,.16,.85),mag=vec3(.95,.2,1.);
        vec3 c=latar*.9+vec3(.035,.02,.075)*smoothstep(120.,10.,r);
        c+=mk*(ungu*.11+mix(ungu,mag,kb)*pul*1.9)*jauh*n;
        float sud=atan(a.y,a.x);float putus=step(.42,fract(sud*5.0930+w*.05));
        c+=(mix(ungu,mag,.45)*ring(r,38.,.17)*1.15+ungu*ring(r,42.,.12)*.9*putus)*n;
        c+=mix(ungu,mag,.35)*.10*smoothstep(44.,14.,r)*n;
        vec2 d=abs(a)-vec2(20.,17.);float sd=length(max(d,0.))+min(max(d.x,d.y),0.);
        c*=mix(1.,smoothstep(-5.,13.,sd)*.94+.06,bayang);
        float al=mix(.87,1.,smoothstep(30.,80.,r));
        gl_FragColor=vec4(c,al);
        #include <tonemapping_fragment>
        gl_FragColor.rgb=mix(latar,gl_FragColor.rgb,jauh);
        #include <colorspace_fragment>
        }`,
    })); m.rotation.x = -Math.PI / 2; m.position.y = -.02; scene.add(m); return m;
  })();

  // pantulan: salinan terbalik di bawah lantai
  const cermin = alat.clone(true); cermin.scale.y = -1; cermin.position.y = -.1; scene.add(cermin);
  { const bahanCermin = new Map(); cermin.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = false; if (o.material === bening || o.material === beningTepi) { o.visible = false; return; } }); void bahanCermin; }
  const kembar = [badan, tutup, depan, papan, sensor, belakang].map((g, i) => [g, cermin.children[i]]);

  // debu halus
  const debu = (() => { const n = kecil ? 60 : 150, a = new Float32Array(n * 3), f = new Float32Array(n); for (let i = 0; i < n; i++) { a[i * 3] = (acak() - .5) * 190; a[i * 3 + 1] = acak() * 80; a[i * 3 + 2] = (acak() - .5) * 130 - 20; f[i] = acak() * 6.28; }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(a, 3)); g.setAttribute('f', new BufferAttribute(f, 1));
    const m = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { w: { value: 0 }, s: { value: 1 } }, vertexShader: 'attribute float f;uniform float w,s;varying float a;void main(){vec3 p=position;p.y+=sin(w*.25+f)*3.;p.x+=cos(w*.18+f*2.)*2.;vec4 m=modelViewMatrix*vec4(p,1.);a=(.35+.35*sin(w*.8+f*3.))*smoothstep(45.,95.,-m.z);gl_PointSize=s*min(4.,170./max(1.,-m.z));gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.78,.6,1.,smoothstep(.5,.05,d)*a*.55);}' })); scene.add(m); return m; })();

  // ---------------------------------------------------------------- pasca-olah
  let komposer, ao, bloom;
  if (halus) {
    komposer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }));
    komposer.addPass(new RenderPass(scene, kam));
    ao = new GTAOPass(scene, kam, 1, 1); ao.blendIntensity = .85; ao.updateGtaoMaterial({ radius: 5, distanceExponent: 1.4, thickness: 4, scale: 1.1, samples: 12 }); if (q.get('ao') !== '0') komposer.addPass(ao);
    bloom = new UnrealBloomPass(new Vector2(1, 1), .26, .5, 1.6); komposer.addPass(bloom); komposer.addPass(new OutputPass());
  }

  // ---------------------------------------------------------------- keadaan
  const hero = document.getElementById('awal'), kupas = document.getElementById('kupas'), flash = document.getElementById('flash'), isi = document.getElementById('isi'), lapis = [...document.querySelectorAll('[data-lapis]')];
  const kerasP = q.has('p') ? +q.get('p') : null; // untuk memotret adegan tertentu
  let lebar = 1, tinggi = 1, rasio = 1, putar = 0, putarMau = 0, angkat = 0, angkatMau = 0, masuk = tenang || kerasP !== null ? 1 : 0, P = 0, w = 0, lalu = 0, hidup = false, lambat = 0;
  function ukuran() {
    lebar = innerWidth; tinggi = kanvas.clientHeight || innerHeight; const dpr = Math.min(devicePixelRatio || 1, kecil ? 1.6 : 1.75) * rasio;
    renderer.setPixelRatio(dpr); renderer.setSize(lebar, tinggi, false);
    if (komposer) { komposer.setPixelRatio(dpr); komposer.setSize(lebar, tinggi); }
    kam.aspect = lebar / tinggi; debu.material.uniforms.s.value = dpr; perlu = true;
  }
  addEventListener('resize', ukuran); ukuran();

  // putar dengan seret
  let seret = null; const pegang = document.getElementById('pegang');
  pegang?.addEventListener('pointerdown', (e) => { seret = [e.clientX, e.clientY, putarMau, angkatMau]; pegang.setPointerCapture(e.pointerId); });
  pegang?.addEventListener('pointermove', (e) => { if (seret) { putarMau = seret[2] + (e.clientX - seret[0]) * .0075; if (e.pointerType === 'mouse') angkatMau = jepit(seret[3] + (e.clientY - seret[1]) * .004, -.18, .5); } });
  for (const n of ['pointerup', 'pointercancel']) pegang?.addEventListener(n, () => { seret = null; });
  pegang?.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') putarMau -= .25; else if (e.key === 'ArrowRight') putarMau += .25; else return; e.preventDefault(); });

  // 0..1 pembuka, 1..6 lima lapis terkupas, 6..8 rakit kembali dan kabel banana nyolok, 8..10 kabel dilepas dan USB masuk
  function kemajuan() {
    if (kerasP !== null) return kerasP;
    const y = scrollY, h = innerHeight, k0 = kupas.offsetTop - h * .55, k1 = kupas.offsetTop, k2 = k1 + kupas.offsetHeight - h, f1 = flash.offsetTop;
    if (y < k0) return 0; if (y < k1) return (y - k0) / (k1 - k0);
    if (y < k2) return 1 + (y - k1) / (k2 - k1) * 7;
    return 8 + jepit((y - k2) / Math.max(1, f1 - k2)) * 2;
  }
  // kamera: sudut, tinggi, jarak, titik pandang, geser layar (x,y), sudut lampu. Tahap 3 memutar ke belakang, lalu genap satu putaran.
  const K2 = Math.PI * 2;
  const KAM = kecil ? [
    [0, .16, .5, 262, 11, 0, .2, 0], [1, .4, .5, 276, 14, 0, .2, 0], [2, .3, .46, 300, 19, 0, .19, 0], [2.3, .3, .46, 300, 19, 0, .19, 0], [3, 2.8, .42, 300, 19, 0, .19, 2.6], [3.35, 2.86, .42, 300, 19, 0, .19, 2.66], [4, K2 + .24, .42, 310, 20, 0, .19, K2], [4.4, K2 + .4, .46, 300, 22, 0, .19, K2], [5.15, K2 + .62, .42, 162, 26, 0, .19, K2], [6.02, K2 + .74, .4, 148, 25.5, 0, .19, K2], [7, K2 + .45, .54, 530, 0, -.085, .17, K2], [8.1, K2 + .41, .54, 524, 0, -.085, .17, K2], [9, K2 + 1.02, .36, 290, 12, 0, .22, K2], [10, K2 + 1.08, .34, 284, 12, .02, .22, K2],
  ] : [
    [0, .16, .45, 150, 10.5, .215, -.01, 0], [1, .42, .48, 158, 14, .21, 0, 0], [2, .34, .42, 206, 14, .21, 0, 0], [2.3, .34, .42, 206, 14, .21, 0, 0], [3, 2.8, .4, 180, 18, .21, 0, 2.6], [3.35, 2.86, .4, 180, 18, .21, 0, 2.66], [4, K2 + .24, .38, 196, 19, .21, 0, K2], [4.4, K2 + .4, .44, 190, 21, .21, 0, K2], [5.15, K2 + .62, .42, 92, 26, .21, 0, K2], [6.02, K2 + .74, .4, 80, 25.5, .21, 0, K2], [7, K2 + .45, .5, 290, -6, .175, 0, K2], [8.1, K2 + .41, .5, 284, -6, .175, 0, K2], [9, K2 + 1.0, .34, 180, 12, .2, 0, K2], [10, K2 + 1.1, .3, 168, 12, .2, 0, K2],
  ];
  const bacaKam = (p) => { let i = 0; while (i < KAM.length - 2 && p > KAM[i + 1][0]) i++; const a = KAM[i], b = KAM[i + 1], t = lembut((p - a[0]) / (b[0] - a[0])); return a.map((v, j) => campur(v, b[j], t)); };

  function susun(p) {
    const rakit = 1 - lembut((p - 6.1) / .95), l = (a) => lembut((p - a) / .85) * rakit, m = 1 - lembut(masuk);
    const buka = lembut((p - .95) / .55) * rakit, dpn = lembut((p - 1.5) / .5) * rakit, blk = lembut((p - 2.5) / .55) * rakit, atas = l(4), sns = lembut((p - 4.5) / .6) * rakit;
    tutup.position.y = buka * 26 + atas * 8 + sns * 10 + m * 34; tutup.rotation.z = buka * .06;
    papan.position.y = atas * 17 + sns * 10 + m * 18;
    depan.position.z = dpn * 24 + m * 26; depan.rotation.x = dpn * -.1; belakang.position.z = -blk * 20 - m * 20; badan.position.y = -m * .001;
    // modul sensor: keluar, lalu berbalik memperlihatkan dua R050
    // R050 kedua melayang, turun menumpuk di atas yang pertama, lalu disolder
    atasR.position.y = atasR.userData.y + lembut((p - 4.3) / .25) * (1 - lembut((p - 5.3) / .4)) * 4.6;
    sambung.visible = p < 4.3 || p > 5.66;
    isiSensor.rotation.x = Math.PI + sns * Math.PI * .999; isiSensor.rotation.y = 0;
    isiSensor.position.set(campur(SX, 0, sns), SY + sns * 12.5 + m * 8, SZ * (1 - sns) + sns * 3);
    const plug = lembut((p - 9) / .85); kabel.position.set(campur(96, px(668) + 12.7 + .35, plug), YP + .12 + 1 + 1.62, pz(486)); kabel.visible = p > 8.6;
    colok.forEach((k, i) => { k.visible = p > 6.5 && p < 8.75; k.position.z = (1 - lembut((p - 6.6 - i * .12) / .6) + lembut((p - 8.05 - (3 - i) * .05) / .5)) * 165; });
    const redup = 1 - lembut((p - 5.9) / .3) * .9; tepi.intensity = .4 * redup; tepi2.intensity = .45 * redup;
    nyala.value = jepit((p - 9.8) / .2); ledDaya.material.emissiveIntensity = nyala.value * 2.4; ledData.material.emissiveIntensity = nyala.value * 1.5 * (tenang ? 1 : (.5 + .5 * Math.sign(Math.sin(w * 13) + Math.sin(w * 7.3))));
    lantai.material.uniforms.bayang.value = 1; lantai.material.uniforms.n.value = 1 - m * .7;
    for (const [a, b] of kembar) { b.position.copy(a.position); b.rotation.copy(a.rotation); }
    const s1 = isiSensor, s2 = kembar[4][1].children[0]; s2.position.copy(s1.position); s2.rotation.copy(s1.rotation);
  }

  // label soket: garis dan tulisan yang menempel pada posisi 3D
  const papanLabel = document.getElementById('label'), NS = 'http://www.w3.org/2000/svg', titikA = new Vector3(), titikB = new Vector3();
  const LABEL = [...[['VBS', -13.2], ['GND', -4.4], ['IN\u2212', 4.4], ['GND', 13.2]].map(([n, x]) => [n, 1, depan, [x, 5.2, D / 2 + 1], [x, -4.5, D / 2 + 1]]), ['+ ke IN+', 2, belakang, [XD, YD, -D / 2 - .4], [XD - 11, YD + 13, -D / 2 - 2]], ['2 × R050 = R025', 3, atasR, [1.5, 0, 1.4], [7, -3, 12]], ['Probe untuk VBS', 4, colok[0], [47.5, 1.5, 78.5], [49, 0, 84.5]], ['Buaya untuk IN\u2212', 4, colok[3], [58, 5.6, 27.2], kecil ? [44, 17, 12] : [58, 18, 18]], ['\u2212 ke GND', 2, belakang, [XD + 3.5, YD + 2.7, -D / 2 - 2], [XD + 6, YD + 13, -D / 2 - 2]]]
    .map(([n, lapis_, g, a, b]) => { const grup = document.createElementNS(NS, 'g'), garis = document.createElementNS(NS, 'path'), teks = document.createElementNS(NS, 'text'); teks.textContent = n; grup.append(garis, teks); papanLabel.append(grup); return { lapis_, g, a, b, grup, garis, teks, atas: b[1] > a[1] }; });
  function label() {
    kam.updateMatrixWorld(); alat.updateMatrixWorld();
    for (const l of LABEL) {
      const k = l.lapis_ === 4 ? lembut((P - 7.5) / .14) * (1 - lembut((P - 7.98) / .08)) : l.lapis_ === 3 ? lembut((P - 5.66) / .12) * (1 - lembut((P - 6.04) / .1)) : l.lapis_ === 1 ? lembut((P - 1.85) / .15) * (1 - lembut((P - 2.35) / .12)) : lembut((P - 2.93) / .12) * (1 - lembut((P - 3.42) / .12));
      l.grup.style.opacity = k; if (k <= 0) continue;
      const ke = (v, o) => { o.set(...v).applyMatrix4(l.g.matrixWorld).project(kam); return [(o.x + 1) / 2 * lebar, (1 - o.y) / 2 * tinggi]; };
      const [x1, y1] = ke(l.a, titikA), [x2, y2] = ke(l.b, titikB);
      l.garis.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`); l.teks.setAttribute('x', x2.toFixed(1)); l.teks.setAttribute('y', (y2 + (l.atas ? -10 : 22)).toFixed(1));
    }
  }
  let lapisKini = -2, Pb = -1, perluBayang = true;
  function gambar(dt) {
    const mau = kemajuan(); P = kerasP !== null || tenang ? mau : P + (mau - P) * (1 - Math.exp(-dt * 7)); if (Math.abs(mau - P) < .0005) P = mau;
    if (!tenang && !hemat) w += dt; if (masuk < 1) masuk = Math.min(1, masuk + dt / 1.9);
    if (!seret) { const n = 1 - Math.exp(-dt * (P > .1 ? 4 : .6)); if (P > .1) { putarMau += (0 - putarMau) * n; } angkatMau += (0 - angkatMau) * n; }
    putar += (putarMau - putar) * (1 - Math.exp(-dt * 10)); angkat += (angkatMau - angkat) * (1 - Math.exp(-dt * 10));
    if (P !== Pb || masuk < 1 || perluBayang) { susun(P); renderer.shadowMap.needsUpdate = true; perluBayang = masuk < 1; Pb = P; } else if (P > 9.5) susun(P);
    const [, sdt, tg, jr, ty, gx, gy, sl] = bacaKam(P), ayun = tenang || hemat ? 0 : Math.sin(w * .35) * .07 * (1 - jepit(P)), th = jepit(tg + angkat, .12, 1.2), j = jr * (kam.aspect < 1.5 && !kecil ? 1.5 / kam.aspect : 1) * (1 + (1 - lembut(masuk)) * .16);
    const sd = sdt - putar + ayun - (1 - lembut(masuk)) * .5;
    kam.position.set(Math.sin(sd) * Math.cos(th) * j, ty + Math.sin(th) * j, Math.cos(sd) * Math.cos(th) * j); kam.lookAt(0, ty, 0);
    kam.setViewOffset(lebar, tinggi, -gx * lebar, gy * tinggi, lebar, tinggi); kam.updateProjectionMatrix();
    rig.rotation.y = sl; scene.environmentRotation.y = sl; label();
    lantai.material.uniforms.w.value = debu.material.uniforms.w.value = denyut.value = w;
    const n = P < .7 || P > 8.3 ? -1 : P < 1.5 ? 0 : P < 2.45 ? 1 : P < 3.55 ? 2 : P < 4.85 ? 3 : P < 6.35 ? 4 : 5; if (n !== lapisKini) { lapisKini = n; lapis.forEach((e, i) => e.classList.toggle('kini', i === n)); }
    if (komposer) komposer.render(); else renderer.render(scene, kam);
  }
  // berhenti menggambar bila kanvas tertutup isi atau tab tersembunyi; turunkan mutu bila perangkat lambat
  let hitung = 0, macet = 0, mutu = 0, hemat = false;
  function turunkan() {
    const L = halus ? ['ao', 'rasio', 'rasio', 'polos', 'hemat'] : ['rasio', 'rasio', 'hemat'], a = macet > 2 ? L.length - 1 : mutu; // sangat lambat: langsung ke bawah
    for (; mutu < L.length && mutu <= a; mutu++) {
      if (L[mutu] === 'ao') ao.enabled = false;
      else if (L[mutu] === 'rasio') { rasio *= .8; ukuran(); }
      else if (L[mutu] === 'polos') { komposer = null; bening.transmission = 0; Object.assign(bening, { transparent: true, opacity: .13, depthWrite: false, needsUpdate: true }); }
      else { hemat = true; masuk = 1; } // gambar hanya saat digulir atau diputar
    }
    document.documentElement.dataset.mutu = mutu; perlu = true;
  }
  function putaran(t) {
    if (!hidup) return; requestAnimationFrame(putaran);
    const dt = Math.min(hemat ? .2 : .05, (t - lalu) / 1000 || .016), mentah = t - lalu; lalu = t;
    const tampak = isi.getBoundingClientRect().top > 0; kanvas.style.visibility = tampak ? 'visible' : 'hidden'; if (!tampak) return;
    if ((tenang || hemat) && !perlu && kemajuan() === P && Math.abs(putar - putarMau) < .001 && Math.abs(angkat - angkatMau) < .001) { hitung = 0; return; } perlu = false;
    gambar(dt);
    if (kerasP === null && !hemat && ++hitung > 2) { macet = mentah > 120 ? macet + 1 : 0; lambat += (Math.min(mentah, 100) - lambat) * .05; if (macet > 2 || (hitung > 40 && lambat > 27)) { turunkan(); lambat = 16; hitung = macet = 0; } }
  }
  const nyalakan = () => { if (hidup || document.hidden) return; hidup = true; lalu = performance.now(); requestAnimationFrame(putaran); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) hidup = false; else nyalakan(); });
  kanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); hidup = false; document.documentElement.classList.add('tanpa-3d'); });
  Promise.all([document.fonts?.ready, new Promise((r) => { const s = performance.now(); (function c() { if (muat.manager.itemEnd && siapTekstur() || performance.now() - s > 4000) r(); else setTimeout(c, 60); })(); })]).then(() => {
    document.documentElement.classList.add('siap-3d');
    if (kerasP !== null) { P = kerasP; w = 3; lalu = 0; gambar(.016); gambar(.016); window.__siap = true; } else nyalakan();
  });
  function siapTekstur() { let s = true; alat.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'roughnessMap', 'bumpMap']) if (m[k] && !m[k].image) s = false; }); return s; }
}
