/* RBGPT's 3D character: an original human advisor, modelled in code with three.js (no model files, not a real person).
   A young professional woman: navy blazer, ivory blouse, green pin, long dark hair. mount(canvas) returns:
     mood(name)   idle, wave, think, talk, nod or listen (wave, talk and nod return to idle by themselves)
     view(name)   badge (the launcher) or bust (the chat header)
     resize()     call after the canvas changes size */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, SphereGeometry, CapsuleGeometry, CylinderGeometry, TubeGeometry, ShapeGeometry, Shape,
  BufferGeometry, MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, DirectionalLight, HemisphereLight, PMREMGenerator,
  SRGBColorSpace, ACESFilmicToneMapping, Vector3, CatmullRomCurve3, Float32BufferAttribute, Color, DoubleSide,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const lerp = (a, b, k) => a + (b - a) * k;
const gauss = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ----- The head as a height function: a direction in, a point on the skin out -----
function skinPoint(d, out) {
  const { x, y, z } = d;
  let w = 0.68, px, py = y, pz;
  const low = Math.max(0, -y); py = y * (1 - 0.1 * low);
  w *= 1 - 0.3 * low ** 1.7 + 0.03 * gauss(0, y, 0, 0.45, 1, 0.3);      // jaw narrower than the temples
  px = x * w * (1 + 0.16 * low ** 1.5 * (1 - low ** 6));
  pz = z * (z > 0 ? 0.76 : 0.86) * (1 - (z > 0 ? 0.02 : 0.25) * low ** 2);
  if (z > 0) {
    const f = smooth(0, 0.35, z), ax = Math.abs(px);
    const ridge = y > -0.13 ? smooth(0.3, -0.12, y) : smooth(-0.25, -0.13, y);
    let b = 0.125 * ridge * Math.exp(-((px / (0.05 + 0.032 * ridge)) ** 2));  // nose
    b += 0.04 * gauss(ax, y, 0.068, -0.155, 0.042, 0.042);                  // nostril wings
    b -= 0.08 * gauss(ax, y, 0.265, 0.06, 0.16, 0.12);                     // eye sockets
    b += 0.012 * gauss(ax, y, 0.25, 0.3, 0.2, 0.06);                       // brow
    b += 0.035 * gauss(ax, y, 0.36, -0.16, 0.17, 0.15);                   // cheekbones
    b -= 0.02 * gauss(ax, y, 0.38, -0.45, 0.1, 0.2);
    b += 0.045 * gauss(px, y, 0, -0.42, 0.24, 0.12);                      // around the mouth
    b -= 0.03 * gauss(px, y, 0, -0.61, 0.2, 0.05);
    b += 0.05 * gauss(px, y, 0, -0.84, 0.16, 0.13);                        // chin
    pz += b * f;
  }
  return out.set(px, py, pz);
}
function headGeo(offset, colour) {
  const g = new SphereGeometry(1, 160, 128), p = g.attributes.position, d = new Vector3(), o = new Vector3(), col = [], c = new Color();
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize(); skinPoint(d, o);
    const k = offset ? offset(d, o) : 0; o.addScaledVector(d, k);
    p.setXYZ(i, o.x, o.y, o.z);
    colour(d, o, c); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}
// How far the front of the face is at (x, y)
function faceZ(x, y) {
  const d = new Vector3(), o = new Vector3(); let dx = x / 0.68, dy = y;
  for (let i = 0; i < 12; i++) {
    d.set(dx, dy, Math.sqrt(Math.max(0.01, 1 - dx * dx - dy * dy))).normalize(); skinPoint(d, o);
    dx += (x - o.x) * 0.9; dy += (y - o.y) * 0.9;
  }
  return o.z;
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
  renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  const scene = new Scene(), cam = new PerspectiveCamera(22, 1, 0.1, 50);
  const pm = new PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.42; pm.dispose();
  scene.add(new HemisphereLight(0xfff6ee, 0x8fa3b8, 0.75));
  const key = new DirectionalLight(0xfff1e2, 2.1); key.position.set(2.6, 2.6, 4.5); scene.add(key);
  const rim = new DirectionalLight(0xcfe6ff, 1.8); rim.position.set(-3.5, 2.5, -3); scene.add(rim);

  const SKIN = new Color(0xd69a72), BLUSH = new Color(0xc0714f), SHADE = new Color(0xb87c57), DARK = new Color(0x1d1412), LIGHT = new Color(0x4a3024);
  const skinV = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new Color(0xffb890) });
  const skin = new MeshPhysicalMaterial({ color: SKIN, roughness: 0.55, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new Color(0xffb890) });
  const hairM = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: DoubleSide });
  const browM = new MeshStandardMaterial({ color: 0x2b2522, roughness: 0.8 });
  const navy = new MeshStandardMaterial({ color: 0x14304f, roughness: 0.75 });
  const lapel = new MeshStandardMaterial({ color: 0x1b3d63, roughness: 0.7, side: DoubleSide });
  const shirt = new MeshStandardMaterial({ color: 0xf3ece1, roughness: 0.75, side: DoubleSide });
  const white = new MeshPhysicalMaterial({ color: 0xf6f4f0, roughness: 0.25, clearcoat: 0.6 });
  const iris = new MeshStandardMaterial({ color: 0x5a341c, roughness: 0.3 }), black = new MeshBasicMaterial({ color: 0x0c0908 }), glint = new MeshBasicMaterial({ color: 0xffffff });
  const lip = new MeshStandardMaterial({ color: 0xb85c50, roughness: 0.5 }), inside = new MeshBasicMaterial({ color: 0x3a1512 });
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const tube = (parent, pts, r, mat, closed) => add(parent, new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), !!closed), 48, r, 10, !!closed), mat);

  const figure = new Group(); scene.add(figure);

  // ----- Head -----
  const neck = new Group(); neck.position.y = -0.75; figure.add(neck);       // turns and nods around the neck
  const head = new Group(); head.position.y = 0.75; neck.add(head);
  add(head, headGeo(null, (d, o, c) => {
    c.copy(SKIN);
    if (o.z > 0) {
      const ax = Math.abs(o.x);
      c.lerp(BLUSH, 0.4 * gauss(ax, o.y, 0.36, -0.2, 0.15, 0.12) + 0.3 * gauss(o.x, o.y, 0, -0.12, 0.08, 0.08));
      c.lerp(SHADE, 0.2 * gauss(ax, o.y, 0.265, 0.06, 0.17, 0.13) + 0.22 * smooth(-0.35, -0.75, o.y));
    }
  }), skinV);
  // Hair: the same head, lifted where hair grows and tucked under the skin elsewhere
  const PART = 0.17;
  const strand = (o) => Math.sin((Math.atan2(o.x - PART, o.z + 0.3) * 5 + o.y * 2.2) * 5);
  const hairline = (d, o) => {
    const a = Math.atan2(Math.abs(o.x), o.z);                              // 0 at the front, pi at the back
    const front = 0.7 - 0.36 * smooth(0.02, 0.56, Math.abs(o.x - PART));   // swept to both sides of the parting
    return a < 1.3 ? lerp(front, -0.1, smooth(0.8, 1.15, a)) : lerp(-0.1, -0.6, smooth(1.3, 1.7, a));
  };
  const tint = (o, c) => c.copy(DARK).lerp(LIGHT, 0.28 + 0.24 * strand(o));
  add(head, headGeo((d, o) => {
    const h = smooth(-0.03, 0.09, o.y - hairline(d, o));
    const part = Math.exp(-(((o.x - PART) / 0.03) ** 2)) * smooth(0.5, 0.7, o.y) * smooth(-0.35, 0.1, o.z);
    return -0.05 + h * (0.12 + 0.05 * smooth(0.3, 0.9, o.y) + 0.004 * strand(o) - 0.06 * part);
  }, (d, o, c) => tint(o, c)), hairM);
  // Long hair: a curtain round the sides and back, down to the shoulders
  {
    const U = 96, V = 48, pos = [], col = [], idx = [], c = new Color(), o = new Vector3();
    for (let v = 0; v <= V; v++) for (let u = 0; u <= U; u++) {
      const q = v / V, y = lerp(0.62, -1.28, q), a0 = lerp(0.98, 1.22, smooth(0, 0.5, q)), e = Math.abs(u / U * 2 - 1);
      const a = a0 + (Math.PI - a0) * 2 * (u / U), tuck = 1 - 0.2 * smooth(0.86, 1, e) - 0.16 * smooth(0.86, 1, q);
      const wave = 0.022 * Math.sin(q * 9 + 0.6) * smooth(0.3, 0.7, q) + 0.012 * Math.sin(a * 17 + q * 3);
      const rx = (lerp(0.6, 0.82, smooth(0, 0.42, q)) - 0.05 * smooth(0.6, 1, q) + wave) * tuck, rz = (lerp(0.76, 0.84, smooth(0, 0.3, q)) - 0.22 * smooth(0.45, 1, q) + wave) * tuck;
      o.set(Math.sin(a) * rx, y, Math.cos(a) * rz - 0.06); pos.push(o.x, o.y, o.z);
      c.copy(DARK).lerp(LIGHT, 0.3 + 0.24 * Math.sin(a * 17 + q * 3)); col.push(c.r, c.g, c.b);
      if (v < V && u < U) { const i = v * (U + 1) + u; idx.push(i, i + U + 1, i + 1, i + 1, i + U + 1, i + U + 2); }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(head, g, hairM);
    add(head, g, new MeshStandardMaterial({ color: 0x17100e, roughness: 1, envMapIntensity: 0.2, side: DoubleSide })).scale.set(0.965, 0.995, 0.965); // darker inside
  }
  // Eyes: eyeball, iris and lids that close
  const R = 0.168, EX = 0.262, EY = 0.045, eyes = [], brows = [];
  const EZ = faceZ(EX, EY) - 0.098;
  for (const s of [-1, 1]) {
    const e = new Group(); e.position.set(s * EX, EY, EZ); head.add(e);
    const ball = new Group(); e.add(ball);
    add(ball, new SphereGeometry(R, 32, 24), white);
    const ir = add(ball, new SphereGeometry(R * 1.012, 32, 24, 0, Math.PI * 2, 0, 0.56), iris); ir.rotation.x = Math.PI / 2;
    const pu = add(ball, new SphereGeometry(R * 1.022, 24, 16, 0, Math.PI * 2, 0, 0.29), black); pu.rotation.x = Math.PI / 2;
    add(e, new SphereGeometry(0.021, 10, 8), glint, 0.04, 0.045, R * 1.0);
    const up = add(e, new SphereGeometry(R * 1.1, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), skin), lo = add(e, new SphereGeometry(R * 1.08, 32, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skin);
    const lash = new Group(); up.add(lash);
    tube(lash, Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (0.12 + 0.76 * i / 8); return [Math.cos(a) * R * 1.11, 0, Math.sin(a) * R * 1.11]; }), 0.0155, browM);
    eyes.push({ ball, up, lo, out: s * 0.05 });
    const b = new Group(); head.add(b); brows.push(b);
    tube(b, [[0.13, 0.285], [0.22, 0.32], [0.32, 0.322], [0.41, 0.275]].map(([x, y]) => [s * x, y, faceZ(x, y) + 0.004]), 0.0145, browM).scale.z = 1;
  }

  // Mouth: lips that part when it talks
  const MY = -0.4, mouth = new Group(); head.add(mouth);
  const line = (dy, lift, r, mat, push = 0) => tube(mouth, [-0.145, -0.085, 0, 0.085, 0.145].map((x) => { const y = MY + dy + lift * (x / 0.145) ** 2; return [x, y, faceZ(x, y) + push]; }), r, mat);
  const hole = add(mouth, new SphereGeometry(1, 28, 18), inside, 0, MY + 0.005, faceZ(0, MY) - 0.012);
  const teeth = add(mouth, new SphereGeometry(1, 24, 14), white, 0, MY + 0.022, faceZ(0, MY) - 0.008);
  const upper = line(0.012, 0.05, 0.02, lip, -0.003), lower = line(-0.018, 0.078, 0.028, lip, -0.005);

  // ----- Neck and suit -----
  add(figure, new CylinderGeometry(0.22, 0.275, 0.85, 36), skin, 0, -1.08, -0.1);
  const body = new Group(); body.position.set(0, -2.04, -0.14); figure.add(body);
  const A = 1.0, B = 1.02, C = 0.52;
  const torso = new SphereGeometry(1, 64, 48), tp = torso.attributes.position;
  for (let i = 0; i < tp.count; i++) { const y = tp.getY(i), k = y > 0 ? 1 + 0.1 * Math.sin(Math.min(1, y * 1.25) * Math.PI) : 1; tp.setX(i, tp.getX(i) * k); }
  torso.computeVertexNormals(); add(body, torso, navy).scale.set(A, B, C);
  // Neckline, blouse and blazer
  add(body, new SphereGeometry(1, 48, 32), shirt, 0, 0.012, 0).scale.set(0.46, B, C * 0.96);
  add(body, wrap([[-0.4, 0.88], [-0.2, 0.96], [0.2, 0.96], [0.4, 0.88], [0.3, 0.3], [0, -0.45], [-0.3, 0.3]], A, B, C, 0.014), shirt);
  for (const s of [-1, 1]) {
    add(body, wrap([[s * 0.28, 0.94], [s * 0.42, 0.9], [s * 0.5, 0.5], [s * 0.39, 0.45], [s * 0.43, 0.37], [s * 0.02, -0.5], [s * 0.0, -0.38], [s * 0.24, 0.4]], A, B, C, 0.035), lapel);
  }
  const pin = add(body, new SphereGeometry(0.035, 16, 12), new MeshStandardMaterial({ color: 0x7ed957, roughness: 0.3 }), 0.4, 0.58, 0.46);
  pin.scale.z = 0.5;

  // Right arm (screen right), raised to wave; the left one stays down out of frame
  const sh = new Group(); sh.position.set(0.8, 0.42, 0.02); body.add(sh);
  add(sh, new SphereGeometry(0.22, 24, 18), navy); add(sh, new CapsuleGeometry(0.165, 0.5, 8, 22), navy, 0, -0.4, 0);
  const el = new Group(); el.position.y = -0.78; sh.add(el);
  add(el, new SphereGeometry(0.16, 22, 16), navy); add(el, new CapsuleGeometry(0.135, 0.42, 8, 22), navy, 0, -0.32, 0);
  add(el, new CylinderGeometry(0.125, 0.13, 0.09, 28), shirt, 0, -0.64, 0);
  const hand = new Group(); hand.position.y = -0.82; hand.scale.setScalar(0.88); el.add(hand);
  add(hand, new SphereGeometry(0.165, 26, 20), skin).scale.set(1, 1.1, 0.5);
  [-0.115, -0.04, 0.035, 0.108].forEach((x, i) => { const f = add(hand, new CapsuleGeometry(0.038, [0.13, 0.19, 0.2, 0.17][i], 6, 12), skin, x * 1.05, -[0.24, 0.285, 0.29, 0.265][i], 0); f.rotation.z = x * 1.3; });
  const th = add(hand, new CapsuleGeometry(0.043, 0.13, 6, 12), skin, -0.18, -0.07, 0.03); th.rotation.z = -0.75;
  const sl = new Group(); sl.position.set(-0.8, 0.42, 0.02); sl.rotation.z = -0.1; body.add(sl);
  add(sl, new SphereGeometry(0.22, 24, 18), navy); add(sl, new CapsuleGeometry(0.165, 0.5, 8, 22), navy, 0, -0.4, 0);

  // ----- Camera -----
  let view = 'badge', dead = false;
  function resize() {
    const W = canvas.clientWidth || 100, H = canvas.clientHeight || 96;
    renderer.setPixelRatio(opts.still || Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
    cam.aspect = W / H;
    if (view === 'bust') { cam.position.set(0, -0.3, 8.1); cam.lookAt(0, -0.36, 0); }
    else { cam.position.set(0, -0.35, 9.3); cam.lookAt(0, -0.44, 0); }
    cam.updateProjectionMatrix();
  }

  // ----- Movement -----
  let mood = 'idle', since = 0, until = Infinity, t = 0, blinkAt = 2, lookX = 0, lookY = 0, tx = 0, ty = 0, seen = 0, nextAct = 7;
  const REST = { arm: 0.1, elbow: 0.1, tilt: 0, nod: 0, turn: 0, brow: 0, smile: 0.35, gx: 0, gy: 0 }, pose = { ...REST };
  const LAST = { wave: 2.8, nod: 1.4 };
  function setMood(m, secs) { mood = m; since = t; until = t + (secs || LAST[m] || Infinity); nextAct = t + 9; wake(); }
  let open = 0;

  function step(dt) {
    t += dt; const s = t - since;
    if (t > until) { mood = 'idle'; since = t; until = Infinity; }
    if (mood === 'idle' && t > nextAct) {
      nextAct = t + 8 + Math.random() * 7;
      const r = Math.random();
      if (r < 0.25) setMood('wave'); else if (r < 0.5) setMood('nod'); else { tx = (Math.random() - 0.5) * 1.3; ty = (Math.random() - 0.4) * 0.5; seen = t; }
    }
    if (t - seen > 3.5) { tx = 0; ty = 0; }
    const g = { ...REST };
    if (mood === 'wave') { g.arm = 1.45; g.elbow = 1.88 + Math.sin(s * 8.5) * 0.2; g.tilt = -0.07; g.smile = 1; g.brow = 0.025; }
    else if (mood === 'think') { g.tilt = 0.09; g.nod = -0.06; g.turn = 0.16; g.gx = 0.35; g.gy = 0.4; g.brow = 0.02; g.smile = 0.1; }
    else if (mood === 'talk') { g.nod = Math.sin(s * 3.4) * 0.03; g.turn = Math.sin(s * 1.7) * 0.07; g.tilt = Math.sin(s * 1.2) * 0.03; g.brow = 0.014 + 0.012 * Math.sin(s * 2.3); g.smile = 0.5; }
    else if (mood === 'nod') { g.nod = Math.max(0, Math.sin(s * 8.5)) * 0.15; g.smile = 0.9; }
    else if (mood === 'listen') { g.tilt = 0.07; g.brow = 0.02; g.smile = 0.5; }
    const k = 1 - Math.exp(-dt * 8);
    for (const n in g) pose[n] = lerp(pose[n], g[n], k);
    lookX = lerp(lookX, tx, k * 0.6); lookY = lerp(lookY, ty, k * 0.6);

    const breath = Math.sin(t * 1.5);
    body.scale.set(1 + breath * 0.006, 1 + breath * 0.008, 1 + breath * 0.012); figure.position.y = breath * 0.008;
    figure.rotation.y = lookX * 0.1 + Math.sin(t * 0.5) * 0.02;
    neck.rotation.y = pose.turn + lookX * 0.42 + Math.sin(t * 0.43) * 0.03; neck.rotation.x = pose.nod - lookY * 0.2; neck.rotation.z = -pose.tilt + Math.sin(t * 0.6) * 0.012;
    sh.rotation.z = pose.arm; el.rotation.z = pose.elbow;

    let lid = 0;
    if (t > blinkAt) { const b = (t - blinkAt) / 0.2; if (b >= 1) blinkAt = t + 2.2 + Math.random() * 3.5; else lid = Math.sin(b * Math.PI); }
    const squint = pose.smile * 0.12;
    for (const e of eyes) {
      e.up.rotation.x = lerp(-0.62 + squint * 0.6 + lookY * -0.1, 0.34, lid); e.lo.rotation.x = lerp(0.56 - squint, 0.36, lid);
      e.ball.rotation.y = e.out + lookX * 0.3 + pose.gx * 0.6; e.ball.rotation.x = -lookY * 0.25 - pose.gy * 0.45;
    }
    for (const b of brows) b.position.y = pose.brow;
    const want = mood === 'talk' ? 0.25 + 0.75 * Math.abs(Math.sin(s * 8.3) * Math.sin(s * 3.1 + 0.6)) : 0;
    open = lerp(open, want, 1 - Math.exp(-dt * 20));
    lower.position.y = -open * 0.075; lower.scale.x = upper.scale.x = 1 + pose.smile * 0.1 - open * 0.12; upper.position.y = open * 0.012;
    hole.scale.set(0.115, 0.004 + open * 0.05, 0.02); hole.position.y = MY - open * 0.03; hole.visible = teeth.visible = open > 0.06;
    teeth.scale.set(0.09, 0.016 * Math.min(1, open * 2), 0.02); teeth.position.y = MY - 0.004;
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
