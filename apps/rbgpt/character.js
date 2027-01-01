/* RBGPT's 3D character: an advisor in a pinstripe jacket, drawn with three.js. Built into assets/rbgpt-character.js.
   The figure is Business_Female_04 from the Microsoft Rocketbox library (MIT licence, see assets/rbgpt/LICENSE.txt),
   cut down to head, shoulders and arms by convert/. Model and pictures: assets/rbgpt/.
   mount(canvas, opts) gives a promise of:
     mood(name)   idle, wave, think, talk, nod or listen (wave, talk and nod return to idle by themselves)
     view(name)   badge (the launcher) or bust (the chat header) */
import {
  ACESFilmicToneMapping, DirectionalLight, Euler, DoubleSide, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry,
  PMREMGenerator, Quaternion, Scene, SRGBColorSpace, TextureLoader, Vector3, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const lerp = (a, b, k) => a + (b - a) * k;

export async function mount(canvas, opts = {}) {
  const base = opts.base || new URL('rbgpt/', import.meta.url).href;
  const tl = new TextureLoader(), pic = (n, col) => tl.loadAsync(base + n + '.webp').then(t => { if (col) t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; });
  const [gltf, head, body, hair, headN, bodyN] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + 'advisor.glb'),
    pic('head', 1), pic('body', 1), pic('hair', 1), pic('head-n'), pic('body-n'),
  ]);

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: !!opts.still });
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  const scene = new Scene(), cam = new PerspectiveCamera(20, 1, 0.1, 20), pm = new PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.6; pm.dispose();
  const light = (c, i, x, y, z) => { const l = new DirectionalLight(c, i); l.position.set(x, y, z); scene.add(l); };
  light('#fff1e2', 1.75, -1.3, 2.3, 3); light('#cfe4ff', 2, 1.6, 2.2, -1.8);

  // ----- The figure -----
  const fig = gltf.scene, bones = {}, faces = [];
  const mats = {
    head: new MeshStandardMaterial({ map: head, normalMap: headN, roughness: 0.68 }),
    body: new MeshStandardMaterial({ map: body, normalMap: bodyN, roughness: 0.85 }),
    hair: new MeshStandardMaterial({ map: hair, roughness: 0.6, transparent: true, alphaTest: 0.15, side: DoubleSide }),
  };
  fig.traverse(o => {
    if (o.isBone) bones[o.name.replace('Bip01_', '')] = o;
    if (o.isMesh) { const n = Object.keys(mats).find(k => o.name.startsWith(k)); o.material = mats[n]; o.frustumCulled = false; if (o.morphTargetDictionary) faces.push(o); }
  });
  fig.scale.setScalar(0.01); scene.add(fig); fig.updateMatrixWorld(true);
  const face = (name, v) => { for (const m of faces) { const i = m.morphTargetDictionary[name]; if (i !== undefined) m.morphTargetInfluences[i] = v; } };
  const both = (name, v) => { face(name + 'Left', v); face(name + 'Right', v); };

  // White behind the blouse, so that the seam between collar and jacket never shows the background
  const back = new Mesh(new PlaneGeometry(0.1, 0.12), new MeshStandardMaterial({ color: '#dfe2e8' })); back.position.set(0, 1.37, -0.03); scene.add(back);

  // Bones are turned in the figure's own left/right, up/down and front/back directions, whatever way the bone points.
  const q1 = new Quaternion(), q2 = new Quaternion(), e1 = new Euler(), v1 = new Vector3(), v2 = new Vector3();
  const rest = {}; for (const n in bones) rest[n] = { q: bones[n].quaternion.clone(), p: bones[n].parent.getWorldQuaternion(new Quaternion()) };
  function turn(n, x, y, z) { const r = rest[n]; q1.setFromEuler(e1.set(x, y, z)); q2.copy(r.p).invert(); bones[n].quaternion.copy(q2.multiply(q1).multiply(r.p)).multiply(r.q); }
  // Point a bone at a direction, with an optional twist around it
  function aim(n, child, dir, twist) {
    const b = bones[n]; b.quaternion.copy(rest[n].q); b.updateWorldMatrix(true, true);
    b.getWorldPosition(v1); bones[child].getWorldPosition(v2); v2.sub(v1).normalize(); dir.normalize();
    q1.setFromUnitVectors(v2, dir); if (twist) q1.premultiply(q2.setFromAxisAngle(dir, twist));
    b.parent.getWorldQuaternion(q2); const w = b.getWorldQuaternion(new Quaternion()); b.quaternion.copy(q2.invert().multiply(q1).multiply(w)); b.updateWorldMatrix(false, true);
  }

  // ----- Camera -----
  let view = 'badge', dead = false;
  function resize() {
    const W = canvas.clientWidth || 92, H = canvas.clientHeight || 84;
    renderer.setPixelRatio(opts.still || Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
  }
  // Close on the face, and a step back while she waves so that her hand is in the picture
  function frameUp(w) { const y = lerp(1.56, 1.5, w); cam.position.set(0, y + 0.03, lerp(view === 'bust' ? 1.06 : 1.1, 1.58, w)); cam.lookAt(0, y, 0); }

  // ----- Movement -----
  let mood = 'idle', since = 0, until = Infinity, t = 0, blinkAt = 2, lookX = 0, lookY = 0, tx = 0, ty = 0, seen = -9, nextAct = 7;
  const REST = { wave: 0, tilt: 0, nod: 0, turn: 0, brow: 0.1, smile: 0.85, gx: 0, gy: 0 }, pose = { ...REST };
  const LAST = { wave: 2.8, nod: 1.4 };
  function setMood(m, secs) { mood = m; since = t; until = t + (secs || LAST[m] || Infinity); nextAct = t + 9; wake(); }
  let open = 0, oh = 0, ee = 0;
  const dir = new Vector3();

  function step(dt) {
    t += dt; const s = t - since;
    if (t > until) { mood = 'idle'; since = t; until = Infinity; }
    if (mood === 'idle' && t > nextAct) {
      nextAct = t + 8 + Math.random() * 7;
      const r = Math.random();
      if (r < 0.2) setMood('wave'); else if (r < 0.5) setMood('nod'); else { tx = (Math.random() - 0.5) * 1.2; ty = (Math.random() - 0.4) * 0.4; seen = t; }
    }
    if (t - seen > 3.5) { tx = 0; ty = 0; }
    const g = { ...REST };
    if (mood === 'wave') { g.wave = 1; g.tilt = -0.05; g.smile = 1; g.brow = 0.35; }
    else if (mood === 'think') { g.tilt = 0.07; g.nod = -0.05; g.turn = 0.13; g.gx = 0.5; g.gy = 0.5; g.brow = 0.35; g.smile = 0.2; }
    else if (mood === 'talk') { g.nod = Math.sin(s * 3.4) * 0.025; g.turn = Math.sin(s * 1.7) * 0.06; g.tilt = Math.sin(s * 1.2) * 0.025; g.brow = 0.2 + 0.2 * Math.sin(s * 2.3); g.smile = 0.35; }
    else if (mood === 'nod') { g.nod = Math.max(0, Math.sin(s * 8.5)) * 0.12; g.smile = 0.95; }
    else if (mood === 'listen') { g.tilt = 0.06; g.brow = 0.3; g.smile = 0.8; }
    const k = 1 - Math.exp(-dt * 7);
    for (const n in g) pose[n] = lerp(pose[n], g[n], k);
    lookX = lerp(lookX, tx, k * 0.6); lookY = lerp(lookY, ty, k * 0.6);

    const breath = Math.sin(t * 1.5);
    turn('Spine2', breath * 0.006, lookX * 0.05 + Math.sin(t * 0.5) * 0.012, 0);
    turn('Neck', pose.nod * 0.4, (pose.turn + lookX * 0.3) * 0.4, -pose.tilt * 0.4);
    turn('Head', pose.nod * 0.6 - lookY * 0.14, (pose.turn + lookX * 0.3) * 0.6 + Math.sin(t * 0.43) * 0.02, -pose.tilt * 0.6 + Math.sin(t * 0.6) * 0.008);
    const w = pose.wave, sway = Math.sin(s * 8) * 0.16 * (mood === 'wave' ? 1 : 0);
    aim('L_UpperArm', 'L_Forearm', dir.set(0.2, -1, 0.02)); aim('L_Forearm', 'L_Hand', dir.set(0.08, -1, 0.15));
    aim('R_UpperArm', 'R_Forearm', dir.set(-0.2 + w * 0.02, -1, 0.02 + w * 0.5));
    aim('R_Forearm', 'R_Hand', dir.set(lerp(-0.08, -0.02 + sway, w), lerp(-1, 1, w), 0.15 + Math.sin(w * Math.PI) * 1.2), -1.3 * w);

    frameUp(w);

    // Face
    let lid = 0;
    if (t > blinkAt) { const b = (t - blinkAt) / 0.2; if (b >= 1) blinkAt = t + 2.2 + Math.random() * 3.5; else lid = Math.sin(b * Math.PI); }
    both('EyeBlink', Math.max(0.06, lid)); both('EyeSquint', 0.15 + pose.smile * 0.25);
    const ex = Math.max(-1, Math.min(1, lookX * 0.5 + pose.gx)), ey = Math.max(-1, Math.min(1, lookY * 0.5 + pose.gy));
    face('EyeLookOutLeft', Math.max(0, ex)); face('EyeLookInRight', Math.max(0, ex)); face('EyeLookInLeft', Math.max(0, -ex)); face('EyeLookOutRight', Math.max(0, -ex));
    both('EyeLookUp', Math.max(0, ey)); both('EyeLookDown', Math.max(0, -ey));
    face('BrowInnerUp', Math.max(0, pose.brow));
    const on = mood === 'talk' ? 1 : 0, kt = 1 - Math.exp(-dt * 18);
    open = lerp(open, on * (0.12 + 0.6 * Math.abs(Math.sin(s * 7.6) * Math.sin(s * 2.9 + 0.6))), kt);
    oh = lerp(oh, on * Math.max(0, Math.sin(s * 4.1)) * 0.4, kt); ee = lerp(ee, on * Math.max(0, Math.sin(s * 5.3 + 2)) * 0.35, kt);
    face('aa', open); face('O', oh); face('E', ee);
    both('MouthSmile', pose.smile * (1 - oh)); both('MouthDimple', pose.smile * 0.4); face('MouthClose', 0.06 * (1 - on));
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
