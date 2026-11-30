// Rodionactive Art — 3D-банка й картинка для сторіз.
// Одна модель на всю колекцію, змінюється лише етикетка (розгортка 2048×1000).
import * as THREE from 'three';
import { OrbitControls } from './vendor/three/OrbitControls.js';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';

const R = 1;
const LABEL_H = 2 * Math.PI * R * 1000 / 2048;
const Y0 = 0.22, Y1 = Y0 + LABEL_H, TOP = Y1 + 0.43;

const lathe = (pts, mat) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 128), mat);

export function buildCan(tex, renderer) {
  const can = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xd4d7dc, metalness: 1, roughness: 0.26 });
  const metalDark = new THREE.MeshStandardMaterial({ color: 0xa9adb3, metalness: 1, roughness: 0.34 });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const label = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.45, roughness: 0.3 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, LABEL_H, 160, 1, true, Math.PI, Math.PI * 2), label);
  body.position.y = (Y0 + Y1) / 2;
  body.rotation.y = Math.PI / 2; // лицьова сторона (x=512 розгортки) — до камери
  can.add(body);
  can.add(lathe([[0, 0.24], [0.5, 0.15], [0.76, 0.02], [0.84, 0], [0.92, 0.05], [0.985, 0.16], [R, Y0]], metal));
  can.add(lathe([[R, Y1], [0.985, Y1 + 0.12], [0.93, Y1 + 0.24], [0.86, Y1 + 0.33], [0.845, Y1 + 0.37],
    [0.858, Y1 + 0.4], [0.85, TOP], [0.83, TOP], [0.815, Y1 + 0.39], [0.8, Y1 + 0.33]], metal));

  const lidY = Y1 + 0.33;
  const lid = new THREE.Mesh(new THREE.CircleGeometry(0.8, 96), metalDark);
  lid.rotation.x = -Math.PI / 2; lid.position.y = lidY; can.add(lid);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.018, 12, 96), metalDark);
  ring.rotation.x = -Math.PI / 2; ring.position.y = lidY + 0.004; can.add(ring);

  const s = new THREE.Shape();
  s.absarc(0, 0.17, 0.2, Math.PI, 0, true);
  s.lineTo(0.2, -0.22); s.absarc(0, -0.22, 0.2, 0, Math.PI, true); s.closePath();
  const hole = new THREE.Path(); hole.absarc(0, -0.2, 0.1, 0, Math.PI * 2, false); s.holes.push(hole);
  const tab = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.008, bevelSegments: 2 }), metal);
  tab.rotation.x = -Math.PI / 2; tab.position.set(0, lidY + 0.02, 0.12); can.add(tab);
  const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 24), metal);
  rivet.position.set(0, lidY + 0.02, 0); can.add(rivet);
  const mouth = new THREE.Shape(); mouth.absellipse(0, 0, 0.26, 0.15, 0, Math.PI * 2);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(mouth, 32), new THREE.MeshStandardMaterial({ color: 0x8d9197, metalness: 1, roughness: 0.4 }));
  m.rotation.x = -Math.PI / 2; m.position.set(0, lidY + 0.003, -0.42); can.add(m);

  can.position.y = -TOP / 2;
  return can;
}

function makeScene(renderer, accent) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(3, 5, 6); scene.add(key);
  const c = new THREE.Color(accent || '#ff2a36');
  const rim = new THREE.DirectionalLight(c, 3.2); rim.position.set(-5, 2, -3); scene.add(rim);
  const rim2 = new THREE.DirectionalLight(c.clone().lerp(new THREE.Color('#ffffff'), 0.25), 1.6); rim2.position.set(5, 1, -4); scene.add(rim2);
  return scene;
}

const loadTex = url => new THREE.TextureLoader().loadAsync(url);

// інтерактивна банка в елементі el
export async function mountCan(el, labelUrl, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = makeScene(renderer, opts.accent);
  const can = buildCan(await loadTex(labelUrl), renderer);
  if (opts.rotation) can.rotation.y = opts.rotation;
  scene.add(can);
  el.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, opts.camY ?? 0.9, opts.dist ?? 10.8);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.enableZoom = opts.zoom !== false;
  controls.minDistance = 7; controls.maxDistance = 15;
  controls.minPolarAngle = 0.25; controls.maxPolarAngle = Math.PI - 0.25;
  const auto = opts.autoRotate !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.autoRotate = auto; controls.autoRotateSpeed = 1.6;
  let idle;
  controls.addEventListener('start', () => { controls.autoRotate = false; clearTimeout(idle); el.classList.add('touched'); });
  controls.addEventListener('end', () => { idle = setTimeout(() => { controls.autoRotate = auto; }, 4000); });

  const resize = () => {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // на вузьких екранах відсуваємо камеру, щоб банка вміщалась по ширині
    camera.position.setLength(Math.max(opts.dist ?? 10.8, (opts.dist ?? 10.8) * 0.62 / Math.min(1, camera.aspect)));
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(el); resize();
  // малюємо лише коли банку видно
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(el);
  renderer.setAnimationLoop(() => { if (!visible) return; controls.update(); renderer.render(scene, camera); });
  return { renderer, scene, camera, can, controls };
}

// статичний кадр банки (прозорий фон) — для сторіз і обкладинок
export async function renderCanImage(labelUrl, { width = 900, height = 1240, rotation = -0.42, camY = 2.2, dist = 9.4, accent } = {}) {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  const scene = makeScene(renderer, accent);
  const can = buildCan(await loadTex(labelUrl), renderer);
  can.rotation.y = rotation;
  scene.add(can);
  const camera = new THREE.PerspectiveCamera(26, width / height, 0.1, 100);
  camera.position.set(0, camY, dist);
  camera.lookAt(0, -0.05, 0);
  renderer.render(scene, camera);
  const out = document.createElement('canvas');
  out.width = width; out.height = height;
  out.getContext('2d').drawImage(canvas, 0, 0);
  renderer.dispose();
  return out;
}

// картинка 1080×1920 для Instagram Stories
export async function makeStory(a, labelUrl) {
  const W = 1080, H = 1920, accent = a.accent || '#ff2a36';
  await Promise.all(['700 80px Unbounded', '600 40px Unbounded', '500 30px Onest'].map(f => document.fonts.load(f).catch(() => {})));
  const canImg = await renderCanImage(labelUrl, { accent });
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');

  // фон: ніч, сяйво кольору банки, промені й растр як на постері
  g.fillStyle = a.dark || '#0b0607'; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W / 2, 900, 40, W / 2, 900, 900);
  glow.addColorStop(0, accent + 'ee'); glow.addColorStop(0.45, accent + '55'); glow.addColorStop(1, '#00000000');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W / 2, 900); g.fillStyle = accent; g.globalAlpha = 0.1;
  for (let i = 0; i < 24; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 1800, i * Math.PI / 12, i * Math.PI / 12 + Math.PI / 24); g.closePath(); g.fill(); }
  g.restore();
  g.fillStyle = 'rgba(0,0,0,.35)';
  for (let y = 0; y < H; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < W; x += 16) { g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }
  const fade = g.createLinearGradient(0, 1250, 0, H);
  fade.addColorStop(0, '#00000000'); fade.addColorStop(1, '#000000f0');
  g.fillStyle = fade; g.fillRect(0, 1250, W, H - 1250);

  // верх
  g.textAlign = 'center'; g.fillStyle = '#fff';
  g.font = '600 34px Unbounded, "Arial Black", sans-serif'; g.letterSpacing = '10px';
  g.fillText('RODIONACTIVE ART', W / 2, 300);
  g.letterSpacing = '0px';
  const badge = `#${String(a.num).padStart(3, '0')} · ${a.rarity.toUpperCase()}`;
  g.font = '700 30px Unbounded, "Arial Black", sans-serif';
  const bw = g.measureText(badge).width + 56;
  g.save(); g.translate(W / 2, 360); g.rotate(-0.04);
  g.fillStyle = '#000'; g.fillRect(-bw / 2 + 8, -28 + 8, bw, 60);
  g.fillStyle = a.rarityColor || '#ffcc33'; g.fillRect(-bw / 2, -28, bw, 60);
  g.lineWidth = 5; g.strokeStyle = '#000'; g.strokeRect(-bw / 2, -28, bw, 60);
  g.fillStyle = '#000'; g.fillText(badge, 0, 13);
  g.restore();

  // банка з тінню
  const sh = g.createRadialGradient(W / 2, 1385, 10, W / 2, 1385, 300);
  sh.addColorStop(0, 'rgba(0,0,0,.8)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.save(); g.scale(1, 0.16); g.fillStyle = sh; g.beginPath(); g.arc(W / 2, 1385 / 0.16, 300, 0, 7); g.fill(); g.restore();
  const ch = 1000, cw = canImg.width * ch / canImg.height;
  g.drawImage(canImg, (W - cw) / 2, 405, cw, ch);

  // назва з «екструзією»
  const name = a.name.toUpperCase();
  let fs = 118; g.font = `700 ${fs}px Unbounded, "Arial Black", sans-serif`;
  while (g.measureText(name).width > 940 && fs > 60) { fs -= 4; g.font = `700 ${fs}px Unbounded, "Arial Black", sans-serif`; }
  g.lineJoin = 'round';
  for (let d = 14; d > 0; d -= 2) { g.fillStyle = d > 7 ? '#000' : accent; g.fillText(name, W / 2 + d * 0.6, 1530 + d); }
  g.lineWidth = 14; g.strokeStyle = '#000'; g.strokeText(name, W / 2, 1530);
  g.fillStyle = '#fff'; g.fillText(name, W / 2, 1530);
  g.font = '500 36px Onest, system-ui, sans-serif'; g.fillStyle = '#f2f2f2';
  g.fillText(a.kind, W / 2, 1600);

  // авторське право
  g.font = '500 28px Onest, system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.75)';
  g.fillText(`© ${new Date().getFullYear()} Rodionactive Art · rodionactive.com/art/${a.slug}`, W / 2, 1668);
  return c;
}
