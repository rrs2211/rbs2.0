/* RBGPT's 3D robot: an original character drawn in the browser with three.js (no model files).
   White helmet, LED face, navy suit and green tie. mount(canvas) returns:
     mood(name)   idle, wave, think, talk, nod or listen (wave, talk and nod return to idle by themselves)
     view(name)   full (the launcher) or bust (the chat header)
     resize()     call after the canvas changes size */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, SphereGeometry, CylinderGeometry, CapsuleGeometry, TorusGeometry,
  ShapeGeometry, Shape, CircleGeometry, MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, DirectionalLight,
  HemisphereLight, PMREMGenerator, SRGBColorSpace, ACESFilmicToneMapping, Vector3, CatmullRomCurve3, TubeGeometry, DoubleSide,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const NAVY = 0x0f2c4d, GREEN = 0x7ed957, WHITE = 0xf4f8fb;
const lerp = (a, b, k) => a + (b - a) * k;

// A sphere pushed towards a rounded box, for the helmet and the visor that follows it.
function squircle(r, sx, sy, sz, pow, ...arc) {
  const g = new SphereGeometry(r, 64, 48, ...arc), p = g.attributes.position, v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const k = Math.pow(Math.abs(v.x) ** pow + Math.abs(v.y) ** pow + Math.abs(v.z) ** pow, -1 / pow);
    p.setXYZ(i, v.x * k * r * sx, v.y * k * r * sy, v.z * k * r * sz);
  }
  g.computeVertexNormals();
  return g;
}

// A flat shape wrapped onto the front of the body (an ellipsoid a, b, c), lifted by e.
function wrap(points, a, b, c, e) {
  const s = new Shape(); points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  let g = new ShapeGeometry(s).toNonIndexed();
  for (let n = 0; n < 4; n++) g = split(g);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, c * Math.sqrt(Math.max(0, 1 - (x / a) ** 2 - (y / b) ** 2)) + e);
  }
  g.computeVertexNormals();
  return g;
}
function split(g) {
  const p = g.attributes.position.array, out = [];
  for (let i = 0; i < p.length; i += 9) {
    const A = [p[i], p[i + 1], 0], B = [p[i + 3], p[i + 4], 0], C = [p[i + 6], p[i + 7], 0];
    const m = (q, r) => [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2, 0], ab = m(A, B), bc = m(B, C), ca = m(C, A);
    out.push(...A, ...ab, ...ca, ...ab, ...B, ...bc, ...ca, ...bc, ...C, ...ab, ...bc, ...ca);
  }
  const n = g.clone(); n.deleteAttribute('uv'); n.deleteAttribute('normal');
  n.setAttribute('position', new g.attributes.position.constructor(new Float32Array(out), 3));
  return n;
}

export function mount(canvas, opts = {}) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: !!opts.still });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new Scene(), cam = new PerspectiveCamera(26, 1, 0.1, 50);
  const pm = new PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55; pm.dispose();
  scene.add(new HemisphereLight(0xffffff, 0x9fb6cc, 0.7));
  const key = new DirectionalLight(0xffffff, 1.9); key.position.set(2.5, 4, 5); scene.add(key);
  const rim = new DirectionalLight(0xbfe8ff, 1.6); rim.position.set(-3, 2.5, -4); scene.add(rim);

  const shell = new MeshPhysicalMaterial({ color: WHITE, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.15 });
  const navy = new MeshPhysicalMaterial({ color: NAVY, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const green = new MeshStandardMaterial({ color: GREEN, roughness: 0.4, emissive: GREEN, emissiveIntensity: 0.18 });
  const shirt = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: DoubleSide });
  const tie = new MeshStandardMaterial({ color: 0x4fae35, roughness: 0.5, side: DoubleSide });
  const lapel = new MeshStandardMaterial({ color: 0x2a5f97, roughness: 0.5, side: DoubleSide });
  const glow = new MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.35 });
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  const bot = new Group(); scene.add(bot);

  // Body: navy suit, white shirt, green tie
  const body = new Group(); bot.add(body); body.position.y = -0.98;
  const A = 0.62, B = 0.72, C = 0.5;
  add(body, new SphereGeometry(1, 48, 36), navy).scale.set(A, B, C);
  add(body, wrap([[-0.27, 0.56], [0.27, 0.56], [0, -0.16]], A, B, C, 0.012), shirt);
  add(body, wrap([[-0.3, 0.57], [-0.22, 0.59], [0.01, -0.13], [0, -0.24], [-0.16, 0.06]], A, B, C, 0.026), lapel);
  add(body, wrap([[0.3, 0.57], [0.22, 0.59], [-0.01, -0.13], [0, -0.24], [0.16, 0.06]], A, B, C, 0.026), lapel);
  add(body, wrap([[-0.055, 0.5], [0.055, 0.5], [0.035, 0.42], [0.07, 0.06], [0, -0.06], [-0.07, 0.06], [-0.035, 0.42]], A, B, C, 0.036), tie);
  add(body, wrap([[0.2, 0.2], [0.36, 0.22], [0.36, 0.17], [0.2, 0.15]], A, B, C, 0.024), green);
  const collar = add(body, new TorusGeometry(0.25, 0.06, 16, 40), shell, 0, 0.62, 0); collar.rotation.x = Math.PI / 2;
  // Hover ring under the body, in place of legs
  const ring = add(body, new TorusGeometry(0.3, 0.035, 12, 48), green, 0, -0.74, 0); ring.rotation.x = Math.PI / 2;
  const beam = add(body, new CircleGeometry(0.34, 40), glow, 0, -0.98, 0); beam.rotation.x = -Math.PI / 2;

  // Arms: shoulder and elbow pivots, white cuffs and hands
  function arm(side) {
    const sh = new Group(); sh.position.set(side * 0.6, 0.3, 0); body.add(sh);
    add(sh, new SphereGeometry(0.15, 24, 18), navy);
    add(sh, new CapsuleGeometry(0.105, 0.26, 8, 20), navy, 0, -0.2, 0);
    const el = new Group(); el.position.y = -0.4; sh.add(el);
    add(el, new SphereGeometry(0.108, 20, 16), navy);
    add(el, new CapsuleGeometry(0.095, 0.18, 8, 20), navy, 0, -0.13, 0);
    add(el, new CylinderGeometry(0.115, 0.115, 0.07, 28), shell, 0, -0.27, 0);
    const hand = new Group(); hand.position.y = -0.4; el.add(hand);
    add(hand, new SphereGeometry(0.125, 24, 18), shell).scale.set(1, 1.08, 0.7);
    for (const f of [-1, 0, 1]) { const g = add(hand, new CapsuleGeometry(0.036, 0.08, 6, 12), shell, f * 0.072, -0.145, 0); g.rotation.z = f * 0.16; }
    const th = add(hand, new CapsuleGeometry(0.038, 0.07, 6, 12), shell, -side * 0.135, -0.03, 0.02); th.rotation.z = -side * 0.8;
    return { sh, el, hand };
  }
  const L = arm(-1), R = arm(1);

  // Head: helmet, visor with an LED face, headset
  const head = new Group(); head.position.y = 0.42; bot.add(head);
  add(head, squircle(0.78, 1.12, 0.9, 0.92, 2.7), shell);
  const face = document.createElement('canvas'); face.width = 512; face.height = 320;
  const fx = face.getContext('2d'), tex = new CanvasTexture(face); tex.colorSpace = SRGBColorSpace;
  const visorMat = new MeshPhysicalMaterial({ color: 0x071a2e, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.5, envMapIntensity: 0.7 });
  // Round the visor's corners
  const mask = document.createElement('canvas'); mask.width = 512; mask.height = 320;
  const mx = mask.getContext('2d'); mx.fillStyle = '#000'; mx.fillRect(0, 0, 512, 320); mx.fillStyle = '#fff'; mx.beginPath(); mx.roundRect(4, 4, 504, 312, 84); mx.fill();
  visorMat.alphaMap = new CanvasTexture(mask); visorMat.transparent = true; visorMat.alphaTest = 0.4;
  // The arc of the sphere that faces forward (+z)
  const w = 1.72, h = 1.16;
  add(head, squircle(0.8, 1.1, 0.88, 0.945, 2.7, Math.PI / 2 - w / 2, w, Math.PI / 2 - h / 2 + 0.03, h), visorMat);
  for (const s of [-1, 1]) {
    const e = add(head, new CylinderGeometry(0.2, 0.23, 0.15, 40), navy, s * 0.9, -0.02, 0); e.rotation.z = -s * Math.PI / 2;
    const t = add(head, new TorusGeometry(0.155, 0.026, 12, 40), green, s * 0.98, -0.02, 0); t.rotation.y = Math.PI / 2;
  }
  add(head, new TorusGeometry(0.9, 0.04, 12, 60, Math.PI), navy, 0, 0, 0).scale.set(1, 0.9, 1);
  const mic = new CatmullRomCurve3([new Vector3(0.92, -0.14, 0.05), new Vector3(0.88, -0.42, 0.4), new Vector3(0.6, -0.56, 0.74)]);
  add(head, new TubeGeometry(mic, 24, 0.022, 8), navy);
  add(head, new SphereGeometry(0.058, 18, 14), green, 0.58, -0.565, 0.755);

  // ----- LED face -----
  let last = '';
  function drawFace(mood, t, blink, lx, ly) {
    const talk = mood === 'talk' ? Math.round(3 * Math.abs(Math.sin(t * 9) * Math.sin(t * 5.3 + 1))) : 0;
    const dot = mood === 'think' ? Math.floor(t * 3.2) % 3 : 0;
    const k = [mood, talk, dot, blink.toFixed(1), lx.toFixed(1), ly.toFixed(1)].join();
    if (k === last) return; last = k;
    fx.fillStyle = '#000'; fx.fillRect(0, 0, 512, 320);
    fx.fillStyle = fx.strokeStyle = '#8CF26A'; fx.shadowColor = '#5FD03C'; fx.shadowBlur = 16; fx.lineCap = 'round';
    const cx = 256 + lx * 20, cy = 136 - ly * 12;
    if (mood === 'think') {
      for (let i = 0; i < 3; i++) { fx.globalAlpha = i === dot ? 1 : 0.35; fx.beginPath(); fx.arc(cx - 74 + i * 74, cy + 22, i === dot ? 25 : 18, 0, 7); fx.fill(); }
      fx.globalAlpha = 1;
    } else {
      for (const s of [-1, 1]) {
        const ex = cx + s * 92;
        if (mood === 'nod' || mood === 'wave') { // smiling eyes
          fx.lineWidth = 20; fx.beginPath(); fx.arc(ex, cy + 16, 34, Math.PI * 1.12, Math.PI * 1.88); fx.stroke();
        } else {
          const H = Math.max(8, 84 * blink); fx.beginPath(); fx.roundRect(ex - 27, cy - H / 2, 54, H, Math.min(27, H / 2)); fx.fill();
        }
      }
      fx.lineWidth = 13;
      if (mood === 'talk') { fx.beginPath(); fx.roundRect(cx - 34, cy + 88 - talk * 6, 68, 14 + talk * 12, 7 + talk * 5); fx.fill(); }
      else { fx.beginPath(); fx.arc(cx, cy + 50, 54, Math.PI * 0.24, Math.PI * 0.76); fx.stroke(); }
    }
    tex.needsUpdate = true;
  }

  // ----- Camera -----
  let view = 'full', dead = false;
  function resize() {
    const W = canvas.clientWidth || 120, H = canvas.clientHeight || 140;
    renderer.setPixelRatio(opts.still || Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
    cam.aspect = W / H;
    if (view === 'bust') { cam.position.set(0, 0.34, 5.3); cam.lookAt(0, 0.28, 0); }
    else { cam.position.set(0, 0.1, 8); cam.lookAt(0, -0.36, 0); }
    cam.updateProjectionMatrix();
  }

  // ----- Movement -----
  let mood = 'idle', since = 0, until = Infinity, t = 0, blinkAt = 2, lookX = 0, lookY = 0, tx = 0, ty = 0, seen = 0, nextAct = 7;
  const pose = { ls: 0.16, lx: 0, le: -0.25, rs: 0.16, rx: 0, re: -0.25, tilt: 0, nod: 0, turn: 0, lean: 0 };
  const LAST = { wave: 2.6, nod: 1.3 };
  function setMood(m, secs) { mood = m; since = t; until = t + (secs || LAST[m] || Infinity); nextAct = t + 8; wake(); }

  function step(dt) {
    t += dt; const s = t - since;
    if (t > until) { mood = 'idle'; since = t; until = Infinity; }
    // Small things it does by itself while nobody is asking
    if (mood === 'idle' && t > nextAct) {
      nextAct = t + 7 + Math.random() * 6;
      const r = Math.random();
      if (r < 0.35) setMood('wave'); else if (r < 0.55) setMood('nod'); else { tx = (Math.random() - 0.5) * 1.6; ty = (Math.random() - 0.4) * 0.6; seen = t; }
    }
    if (t - seen > 3.5) { tx = 0; ty = 0; }
    const g = { ls: 0.16, lx: 0, le: -0.25, rs: 0.16, rx: 0, re: -0.25, tilt: 0, nod: 0, turn: 0, lean: 0 };
    if (mood === 'wave') { g.rs = 1.72; g.re = 0.62 + Math.sin(s * 9) * 0.34; g.tilt = -0.12; g.turn = 0.1; }
    else if (mood === 'think') { g.rs = 0.35; g.rx = -1.05; g.re = -1.5; g.tilt = 0.16; g.nod = -0.1; g.turn = Math.sin(s * 1.6) * 0.16; }
    else if (mood === 'talk') { g.ls = 0.4 + Math.sin(s * 3.1) * 0.16; g.lx = -0.55; g.le = -0.8 + Math.sin(s * 3.1) * 0.2; g.rs = 0.4 + Math.sin(s * 2.6 + 1) * 0.18; g.rx = -0.55; g.re = -0.8 - Math.sin(s * 2.6) * 0.2; g.nod = Math.sin(s * 5) * 0.045; }
    else if (mood === 'nod') { g.nod = Math.sin(s * 9) * 0.17; }
    else if (mood === 'listen') { g.tilt = 0.1; g.lean = 0.07; }
    const k = 1 - Math.exp(-dt * 9);
    for (const n in g) pose[n] = lerp(pose[n], g[n], k);
    lookX = lerp(lookX, tx, k * 0.6); lookY = lerp(lookY, ty, k * 0.6);

    bot.position.y = Math.sin(t * 1.7) * 0.055;
    bot.rotation.y = pose.turn + lookX * 0.22 + Math.sin(t * 0.6) * 0.05;
    bot.rotation.x = pose.lean;
    bot.rotation.z = Math.sin(t * 0.85) * 0.018;
    head.rotation.y = lookX * 0.45; head.rotation.x = pose.nod - lookY * 0.28; head.rotation.z = pose.tilt;
    head.position.y = 0.42 + Math.sin(t * 1.7 - 0.5) * 0.018;
    L.sh.rotation.set(pose.lx, 0, -pose.ls - Math.sin(t * 1.7) * 0.03); L.el.rotation.x = pose.le;
    R.sh.rotation.set(pose.rx, 0, pose.rs + Math.sin(t * 1.7) * 0.03);
    // In a wave the forearm swings sideways, otherwise it bends forward
    const wv = Math.min(1, Math.max(0, (pose.rs - 0.6) / 1)); R.el.rotation.set(Math.min(0, pose.re) * (1 - wv), 0, pose.re * wv);
    ring.scale.setScalar(1 + Math.sin(t * 3.4) * 0.04); glow.opacity = 0.26 + Math.sin(t * 3.4) * 0.1;

    let blink = 1;
    if (t > blinkAt) { const b = (t - blinkAt) / 0.18; if (b >= 1) blinkAt = t + 2 + Math.random() * 3.5; else blink = Math.abs(b * 2 - 1); }
    drawFace(mood, t, blink, lookX, lookY);
  }

  // ----- Loop: about 30 frames a second, slower when the visitor has been still for a while, off when hidden -----
  let raf = 0, prev = 0, active = performance.now();
  function frame(now) {
    raf = 0; if (dead || document.hidden || !canvas.isConnected) return;
    const gap = now - active > 45000 ? 80 : 31;
    if (now - prev >= gap) { step(Math.min(0.1, (now - (prev || now)) / 1000)); renderer.render(scene, cam); prev = now; }
    raf = requestAnimationFrame(frame);
  }
  function wake() { active = performance.now(); if (!raf && !opts.still) { prev = 0; raf = requestAnimationFrame(frame); } }
  function onMove(e) {
    active = performance.now();
    const b = canvas.getBoundingClientRect();
    tx = Math.max(-1, Math.min(1, (e.clientX - b.left - b.width / 2) / (innerWidth * 0.5)));
    ty = Math.max(-1, Math.min(1, -(e.clientY - b.top - b.height / 3) / (innerHeight * 0.6)));
    seen = t;
  }
  if (!opts.still) {
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('scroll', () => { active = performance.now(); }, { passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
    canvas.addEventListener('webglcontextlost', () => { dead = true; if (opts.onlost) opts.onlost(); });
  }
  resize(); step(0.001); renderer.render(scene, cam); wake();
  return {
    mood: setMood,
    view(v) { view = v; resize(); wake(); },
    resize,
    // For stills: jump ahead n seconds and draw one frame
    still(n) { for (let i = 0; i < n * 30; i++) step(1 / 30); renderer.render(scene, cam); },
  };
}
