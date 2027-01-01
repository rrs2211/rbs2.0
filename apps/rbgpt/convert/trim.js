// Turns a Microsoft Rocketbox FBX into a small head-and-shoulders GLB: see README.md.
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BufferAttribute, BufferGeometry, MeshStandardMaterial, SkinnedMesh } from 'three';
const KEEP = /(EyeBlink|EyeSquint|MouthSmile|MouthDimple|EyeLook\w+)(Left|Right)$|BrowInnerUp$|JawOpen$|MouthClose$|VI_(10_aa|13_O|11_E|01_PP)$/;
window.convert = async (url) => {
  const o = await new FBXLoader().loadAsync(url); o.updateMatrixWorld(true);
  const src = []; o.traverse(m => m.isMesh && src.push(m));
  const info = [], shapes = {}; // shapes: where each part of the pictures sits on the figure, for blouse.py
  for (const m of src) {
    const g = m.geometry, pos = g.attributes.position, n = pos.count, bones = m.skeleton.bones.map(b => b.name);
    const mats = [].concat(m.material), groups = g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
    const si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    const v = pos.clone(); v.applyMatrix4(m.matrixWorld);
    const arm = i => { let b = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, b)) b = k; return /Arm|Hand|Finger|Clav/i.test(bones[si.getComponent(i, b)]); };
    const names = Object.keys(m.morphTargetDictionary || {});
    info.push([m.name, n, groups.length, mats.map(x => x.name)]);
    const byMat = {};
    for (const gr of groups) (byMat[mats[gr.materialIndex].name] ||= []).push(gr);
    for (const [mat, grs] of Object.entries(byMat)) {
      const idx = [];
      for (const gr of grs) for (let t = gr.start; t < gr.start + gr.count; t += 3) { const a = [0, 1, 2].map(k => g.index ? g.index.getX(t + k) : t + k); if (a.some(i => v.getY(i) > 108 || arm(i))) idx.push(...a); }
      const pick = at => { const s = at.itemSize, A = new at.array.constructor(idx.length * s); idx.forEach((i, k) => { for (let c = 0; c < s; c++) A[k * s + c] = at.array[i * s + c]; }); return new BufferAttribute(A, s, at.normalized); };
      let ng = new BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) ng.setAttribute(k, pick(g.attributes[k]));
      const used = [];
      if (/head|opac/i.test(mat)) { ng.morphAttributes.position = []; names.forEach((nm, j) => { if (!KEEP.test(nm)) return; const a = pick(g.morphAttributes.position[j]); if (!g.morphTargetsRelative) for (let q = 0; q < a.array.length; q++) a.array[q] -= ng.attributes.position.array[q];
        if (!a.array.some(x => Math.abs(x) > 1e-3)) return; ng.morphAttributes.position.push(a); used.push(nm.replace(/^.*(AK|VI)_\d+_/, '')); }); ng.morphTargetsRelative = true; if (!used.length) ng.morphAttributes = {}; }
      ng = mergeVertices(ng, 1e-4);
      shapes[/opac/i.test(mat) ? 'hair' : /head/i.test(mat) ? 'head' : 'body'] = { p: Array.from(ng.attributes.position.clone().applyMatrix4(m.matrixWorld).array), uv: Array.from(ng.attributes.uv.array), i: Array.from(ng.index.array) };
      const s = new SkinnedMesh(ng, new MeshStandardMaterial({ name: /opac/i.test(mat) ? 'hair' : /head/i.test(mat) ? 'head' : 'body' }));
      s.name = s.material.name; s.position.copy(m.position); s.quaternion.copy(m.quaternion); s.scale.copy(m.scale); s.bind(m.skeleton, m.bindMatrix); s.updateMorphTargets(); s.morphTargetDictionary = Object.fromEntries(used.map((u, i) => [u, i])); s.morphTargetInfluences = used.map(() => 0);
      m.parent.add(s); info.push([s.name, ng.attributes.position.count, ng.index.count / 3, used.join()]);
    }
    m.parent.remove(m);
  }
  const buf = await new GLTFExporter().parseAsync(o, { binary: true }); const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return { info, shapes, b64: btoa(s) };
};
document.title = 'ready';
