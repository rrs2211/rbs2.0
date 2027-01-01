/* RBGPT's 3D character: an original human advisor, modelled in code with three.js (no model files, not a real person).
   Navy suit, green tie, thin glasses, greying hair. mount(canvas) returns:
     mood(name)   idle, wave, think, talk, nod or listen (wave, talk and nod return to idle by themselves)
     view(name)   badge (the launcher) or bust (the chat header)
     resize()     call after the canvas changes size */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, SphereGeometry, CapsuleGeometry, CylinderGeometry, TubeGeometry, ShapeGeometry, Shape,
  CircleGeometry, MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, DirectionalLight, HemisphereLight, PMREMGenerator,
  SRGBColorSpace, ACESFilmicToneMapping, Vector3, CatmullRomCurve3, Float32BufferAttribute, Color, DoubleSide,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const lerp = (a, b, k) => a + (b - a) * k;
const gauss = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ----- The head as a height function: a direction in, a point on the skin out -----
function skinPoint(d, out) {
  const { x, y, z } = d;
  let w = 0.73, px, py = y, pz;
  const low = Math.max(0, -y);
  w *= 1 - 0.2 * low ** 2.4 + 0.03 * gauss(0, y, 0, 0.45, 1, 0.3);      // jaw narrower than the temples
  px = x * w * (1 + 0.28 * low ** 1.5 * (1 - low ** 6));
  pz = z * (z > 0 ? 0.76 : 0.86) * (1 - (z > 0 ? 0.02 : 0.25) * low ** 2);
  if (z > 0) {
    const f = smooth(0, 0.35, z), ax = Math.abs(px);
    const ridge = y > -0.13 ? smooth(0.3, -0.12, y) : smooth(-0.25, -0.13, y);
    let b = 0.2 * ridge * Math.exp(-((px / (0.06 + 0.045 * ridge)) ** 2));  // nose
    b += 0.07 * gauss(ax, y, 0.085, -0.155, 0.05, 0.05);                  // nostril wings
    b -= 0.085 * gauss(ax, y, 0.27, 0.13, 0.15, 0.1);                     // eye sockets
    b += 0.03 * gauss(ax, y, 0.25, 0.3, 0.2, 0.06);                       // brow
    b += 0.035 * gauss(ax, y, 0.36, -0.16, 0.17, 0.15);                   // cheekbones
    b -= 0.02 * gauss(ax, y, 0.38, -0.45, 0.1, 0.2);
    b += 0.045 * gauss(px, y, 0, -0.42, 0.24, 0.12);                      // around the mouth
    b -= 0.03 * gauss(px, y, 0, -0.61, 0.2, 0.05);
    b += 0.08 * gauss(px, y, 0, -0.84, 0.2, 0.14);                        // chin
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
  const d = new Vector3(), o = new Vector3(); let dx = x / 0.73, dy = y;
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

  const SKIN = new Color(0xc98b62), BLUSH = new Color(0xc0714f), SHADE = new Color(0xa96f4b), DARK = new Color(0x241f1d), GREY = new Color(0x8d8883);
  const skinV = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new Color(0xffb890) });
  const skin = new MeshPhysicalMaterial({ color: SKIN, roughness: 0.55, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new Color(0xffb890) });
  const hairM = new MeshStandardMaterial({ vertexColors: true, roughness: 0.68 });
  const browM = new MeshStandardMaterial({ color: 0x2b2522, roughness: 0.8 });
  const navy = new MeshStandardMaterial({ color: 0x14304f, roughness: 0.75 });
  const lapel = new MeshStandardMaterial({ color: 0x1b3d63, roughness: 0.7, side: DoubleSide });
  const shirt = new MeshStandardMaterial({ color: 0xf7fafc, roughness: 0.8, side: DoubleSide });
  const tie = new MeshStandardMaterial({ color: 0x3f8f2c, roughness: 0.5, side: DoubleSide });
  const white = new MeshPhysicalMaterial({ color: 0xf6f4f0, roughness: 0.25, clearcoat: 0.6 });
  const iris = new MeshStandardMaterial({ color: 0x4a2c18, roughness: 0.3 }), black = new MeshBasicMaterial({ color: 0x0c0908 }), glint = new MeshBasicMaterial({ color: 0xffffff });
  const rims = new MeshStandardMaterial({ color: 0x20242a, roughness: 0.3, metalness: 0.6 });
  const lip = new MeshStandardMaterial({ color: 0xa8664c, roughness: 0.5 }), inside = new MeshBasicMaterial({ color: 0x3a1512 });
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const tube = (parent, pts, r, mat, closed) => add(parent, new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), !!closed), 48, r, 10, !!closed), mat);

  const man = new Group(); scene.add(man);

  // ----- Head -----
  const neck = new Group(); neck.position.y = -0.75; man.add(neck);       // turns and nods around the neck
  const head = new Group(); head.position.y = 0.75; neck.add(head);
  add(head, headGeo(null, (d, o, c) => {
    c.copy(SKIN);
    if (o.z > 0) {
      const ax = Math.abs(o.x);
      c.lerp(BLUSH, 0.4 * gauss(ax, o.y, 0.36, -0.2, 0.15, 0.12) + 0.3 * gauss(o.x, o.y, 0, -0.12, 0.08, 0.08));
      c.lerp(SHADE, 0.45 * gauss(ax, o.y, 0.27, 0.1, 0.15, 0.1) + 0.22 * smooth(-0.35, -0.75, o.y));
    }
  }), skinV);
  // Hair: the same head, lifted where hair grows and tucked under the skin elsewhere
  const hairline = (d, o) => {
    const a = Math.atan2(Math.abs(o.x), o.z);                              // 0 at the front, pi at the back
    const front = 0.6 - 0.07 * gauss(o.x, 0, 0.2, 0, 0.22, 1) + 0.03 * Math.sin(o.x * 9);
    return a < 1.02 ? lerp(front, 0.4, smooth(0.62, 1.02, a)) : a < 1.5 ? lerp(0.4, 0.02, smooth(1.02, 1.2, a)) : a < 1.62 ? lerp(0.02, 0.2, smooth(1.5, 1.62, a)) : lerp(0.2, -0.5, smooth(1.72, 2.15, a));
  };
  add(head, headGeo((d, o) => {
    const h = smooth(-0.035, 0.07, o.y - hairline(d, o));
    const part = Math.exp(-(((o.x - 0.3) / 0.035) ** 2)) * smooth(0.5, 0.7, o.y) * smooth(-0.2, 0.3, o.z);
    const top = smooth(0.45, 0.95, o.y), strands = 0.0045 * Math.sin((o.x * 1.2 + o.z * 0.55) * 46 + Math.sin(o.y * 7) * 2);
    const quiff = 0.07 * gauss(o.x, o.y, -0.12, 0.72, 0.36, 0.2) * smooth(0.1, 0.5, o.z);
    return -0.05 + h * (0.095 + 0.06 * top + quiff + strands - 0.05 * part);
  }, (d, o, c) => {
    const side = smooth(0.5, 0.66, Math.abs(o.x)) * smooth(0.5, 0.05, o.y);
    c.copy(DARK).lerp(GREY, 0.8 * side + 0.1 * (0.5 + 0.5 * Math.sin((o.x * 1.2 + o.z * 0.55) * 46)));
  }), hairM);
  for (const s of [-1, 1]) {
    const ear = new Group(); ear.position.set(s * 0.755, 0.02, -0.07); ear.rotation.set(0.05, s * -0.35, s * -0.1); head.add(ear);
    add(ear, new SphereGeometry(0.17, 24, 20), skin).scale.set(0.42, 1.15, 0.72);
    const inner = add(ear, new SphereGeometry(0.1, 20, 16), new MeshStandardMaterial({ color: SHADE, roughness: 0.7 }), s * 0.035, 0.01, 0.045); inner.scale.set(0.35, 1.05, 0.6);
  }

  // Eyes: eyeball, iris and lids that close
  const R = 0.126, EX = 0.268, EY = 0.11, eyes = [], brows = [];
  const EZ = faceZ(EX, EY) - 0.062;
  for (const s of [-1, 1]) {
    const e = new Group(); e.position.set(s * EX, EY, EZ); head.add(e);
    const ball = new Group(); e.add(ball);
    add(ball, new SphereGeometry(R, 32, 24), white);
    const ir = add(ball, new SphereGeometry(R * 1.012, 32, 24, 0, Math.PI * 2, 0, 0.47), iris); ir.rotation.x = Math.PI / 2;
    const pu = add(ball, new SphereGeometry(R * 1.022, 24, 16, 0, Math.PI * 2, 0, 0.22), black); pu.rotation.x = Math.PI / 2;
    add(e, new SphereGeometry(0.014, 10, 8), glint, 0.03, 0.036, R * 1.0);
    const up = add(e, new SphereGeometry(R * 1.1, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), skin), lo = add(e, new SphereGeometry(R * 1.08, 32, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skin);
    const lash = new Group(); up.add(lash);
    tube(lash, Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (0.12 + 0.76 * i / 8); return [Math.cos(a) * R * 1.11, 0, Math.sin(a) * R * 1.11]; }), 0.0095, browM);
    eyes.push({ ball, up, lo });
    const b = new Group(); head.add(b); brows.push(b);
    tube(b, [[0.13, 0.285], [0.22, 0.325], [0.32, 0.325], [0.42, 0.27]].map(([x, y]) => [s * x, y, faceZ(x, y) + 0.008]), 0.022, browM).scale.z = 1;
    // Glasses
    const gz = faceZ(0.27, 0.1) + 0.115, W = 0.185, H = 0.135, pts = [];
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), q = (Math.abs(c) ** 4 + Math.abs(n) ** 4) ** -0.25; const x = s * 0.275 + c * q * W; pts.push([x, 0.085 + n * q * H, gz - Math.abs(x) ** 2 * 0.28 + 0.02]); }
    tube(head, pts, 0.0125, rims, true);
    tube(head, [[s * 0.455, 0.14, gz - 0.045], [s * 0.66, 0.13, 0.3], [s * 0.755, 0.1, -0.02]], 0.0125, rims);
  }
  const bz = faceZ(0.27, 0.1) + 0.13; tube(head, [[-0.095, 0.115, bz], [0, 0.145, Math.max(bz, faceZ(0, 0.145)) + 0.012], [0.095, 0.115, bz]], 0.0125, rims);

  // Mouth: lips that part when it talks
  const MY = -0.42, mouth = new Group(); head.add(mouth);
  const line = (dy, lift, r, mat, push = 0) => tube(mouth, [-0.185, -0.11, 0, 0.11, 0.185].map((x) => { const y = MY + dy + lift * (x / 0.185) ** 2; return [x, y, faceZ(x, y) + push]; }), r, mat);
  const hole = add(mouth, new SphereGeometry(1, 28, 18), inside, 0, MY + 0.005, faceZ(0, MY) - 0.012);
  const teeth = add(mouth, new SphereGeometry(1, 24, 14), white, 0, MY + 0.022, faceZ(0, MY) - 0.008);
  const upper = line(0.012, 0.066, 0.019, lip, -0.003), lower = line(-0.016, 0.088, 0.026, lip, -0.005);

  // ----- Neck and suit -----
  add(man, new CylinderGeometry(0.33, 0.38, 0.75, 36), skin, 0, -1.08, -0.1);
  const body = new Group(); body.position.set(0, -2.04, -0.14); man.add(body);
  const A = 1.2, B = 1.05, C = 0.62;
  const torso = new SphereGeometry(1, 64, 48), tp = torso.attributes.position;
  for (let i = 0; i < tp.count; i++) { const y = tp.getY(i), k = y > 0 ? 1 + 0.1 * Math.sin(Math.min(1, y * 1.25) * Math.PI) : 1; tp.setX(i, tp.getX(i) * k); }
  torso.computeVertexNormals(); add(body, torso, navy).scale.set(A, B, C);
  add(body, wrap([[-0.37, 0.96], [0.37, 0.96], [0.3, 0.5], [0, -0.35], [-0.3, 0.5]], A, B, C, 0.012), shirt);
  for (const s of [-1, 1]) {
    add(body, wrap([[s * 0.36, 0.98], [s * 0.5, 0.9], [s * 0.56, 0.52], [s * 0.44, 0.47], [s * 0.49, 0.38], [s * 0.02, -0.42], [s * 0.0, -0.3], [s * 0.27, 0.45]], A, B, C, 0.035), lapel);
    const col = add(body, wrap([[s * 0.38, 1.0], [s * 0.02, 0.9], [s * 0.2, 0.68], [s * 0.42, 0.88]], A, B, C, 0.06), shirt); col.position.y = 0.03;
  }
  add(body, wrap([[-0.09, 0.9], [0.09, 0.9], [0.055, 0.7], [0.12, 0.05], [0, -0.2], [-0.12, 0.05], [-0.055, 0.7]], A, B, C, 0.055), tie);
  add(body, new CylinderGeometry(0.4, 0.46, 0.15, 40, 1, true), shirt, 0, 0.95, 0.04);
  const knot = add(body, new CylinderGeometry(0.105, 0.07, 0.17, 24), tie, 0, 0.875, 0.47); knot.scale.z = 0.45; knot.rotation.x = -0.2;

  // Right arm (screen right), raised to wave; the left one stays down out of frame
  const sh = new Group(); sh.position.set(0.95, 0.4, 0.02); body.add(sh);
  add(sh, new SphereGeometry(0.27, 24, 18), navy); add(sh, new CapsuleGeometry(0.2, 0.5, 8, 22), navy, 0, -0.4, 0);
  const el = new Group(); el.position.y = -0.78; sh.add(el);
  add(el, new SphereGeometry(0.195, 22, 16), navy); add(el, new CapsuleGeometry(0.165, 0.42, 8, 22), navy, 0, -0.32, 0);
  add(el, new CylinderGeometry(0.155, 0.16, 0.09, 28), shirt, 0, -0.64, 0);
  const hand = new Group(); hand.position.y = -0.84; el.add(hand);
  add(hand, new SphereGeometry(0.165, 26, 20), skin).scale.set(1, 1.1, 0.5);
  [-0.115, -0.04, 0.035, 0.108].forEach((x, i) => { const f = add(hand, new CapsuleGeometry(0.038, [0.13, 0.19, 0.2, 0.17][i], 6, 12), skin, x * 1.05, -[0.24, 0.285, 0.29, 0.265][i], 0); f.rotation.z = x * 1.3; });
  const th = add(hand, new CapsuleGeometry(0.043, 0.13, 6, 12), skin, -0.18, -0.07, 0.03); th.rotation.z = -0.75;
  const sl = new Group(); sl.position.set(-0.95, 0.4, 0.02); sl.rotation.z = -0.1; body.add(sl);
  add(sl, new SphereGeometry(0.27, 24, 18), navy); add(sl, new CapsuleGeometry(0.2, 0.5, 8, 22), navy, 0, -0.4, 0);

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
    body.scale.set(1 + breath * 0.006, 1 + breath * 0.008, 1 + breath * 0.012); man.position.y = breath * 0.008;
    man.rotation.y = lookX * 0.1 + Math.sin(t * 0.5) * 0.02;
    neck.rotation.y = pose.turn + lookX * 0.42 + Math.sin(t * 0.43) * 0.03; neck.rotation.x = pose.nod - lookY * 0.2; neck.rotation.z = -pose.tilt + Math.sin(t * 0.6) * 0.012;
    sh.rotation.z = pose.arm; el.rotation.z = pose.elbow;

    let lid = 0;
    if (t > blinkAt) { const b = (t - blinkAt) / 0.2; if (b >= 1) blinkAt = t + 2.2 + Math.random() * 3.5; else lid = Math.sin(b * Math.PI); }
    const squint = pose.smile * 0.12;
    for (const e of eyes) {
      e.up.rotation.x = lerp(-0.5 + squint * 0.6 + lookY * -0.1, 0.34, lid); e.lo.rotation.x = lerp(0.5 - squint, 0.36, lid);
      e.ball.rotation.y = lookX * 0.3 + pose.gx * 0.6; e.ball.rotation.x = -lookY * 0.25 - pose.gy * 0.45;
    }
    for (const b of brows) b.position.y = pose.brow;
    const want = mood === 'talk' ? 0.25 + 0.75 * Math.abs(Math.sin(s * 8.3) * Math.sin(s * 3.1 + 0.6)) : 0;
    open = lerp(open, want, 1 - Math.exp(-dt * 20));
    lower.position.y = -open * 0.075; lower.scale.x = upper.scale.x = 1 + pose.smile * 0.1 - open * 0.12; upper.position.y = open * 0.012;
    hole.scale.set(0.135, 0.004 + open * 0.05, 0.02); hole.position.y = MY - open * 0.03; hole.visible = teeth.visible = open > 0.06;
    teeth.scale.set(0.105, 0.016 * Math.min(1, open * 2), 0.02); teeth.position.y = MY - 0.004;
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
