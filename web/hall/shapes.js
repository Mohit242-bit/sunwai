// Everything in the hall is built here in code: pillars, case files, the bench, the scales. The statue comes from tools/statue.
import * as T from '../lib/three.module.js';

export const PAPER = [.93, .90, .80], BUFF = [.72, .53, .30], TAPE = [.60, .045, .03], INK = [.035, .06, .05];
export const rnd = (() => { let a = 20261224; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
const at = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
export { at };

/** Joins simple shapes into one, so the graphics chip draws them in one go. kind: 0 plain, 1 edges of paper, 2 cloth tape */
export function join(parts) {
  const P = [], N = [], C = [], K = [];
  for (const { g, c = [1, 1, 1], k = 0, m, shade } of parts) {
    const q = g.index ? g.toNonIndexed() : g.clone(); if (m) q.applyMatrix4(m);
    const p = q.attributes.position.array, n = q.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); const s = shade ? shade(p[i], p[i + 1], p[i + 2], n[i + 1]) : 1; C.push(c[0] * s, c[1] * s, c[2] * s); K.push(k); }
  }
  const g = new T.BufferGeometry(); for (const [n, a, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['kind', K, 1]]) g.setAttribute(n, new T.Float32BufferAttribute(a, s));
  return g;
}

export function slab(w, h, d, r = .02) {              // a box with softened edges, which is what catches the light
  const g = new T.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, a = [w / 2, h / 2, d / 2], v = [0, 0, 0];
  r = Math.min(r, ...a);
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)], c = [];
    for (let j = 0; j < 3; j++) { const s = Math.sign(q[j]); if (Math.abs(q[j]) < a[j] * .9) q[j] = s * (a[j] - r); c[j] = s * (a[j] - r); v[j] = q[j] - c[j]; }
    const on = v.map(x => Math.abs(x) > 1e-6), k = on.filter(Boolean).length;
    if (k > 1) { const l = Math.hypot(...v); for (let j = 0; j < 3; j++) q[j] = c[j] + v[j] / l * r; }
    const l = Math.hypot(...v) || 1; p.setXYZ(i, ...q); if (k) n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l);
  }
  return g;
}

export function pillar(H = 13, R = .8, flutes = 20) {
  const around = flutes * 8, up = 13, low = 1.05, top = H - 1.15, g = new T.BufferGeometry(), P = [], C = [], I = [];
  for (let j = 0; j <= up; j++) {
    const t = (1 - Math.cos(j / up * Math.PI)) / 2, y = low + (top - low) * t, thick = R * (1 - .16 * Math.pow(t, 1.7)), end = Math.min(1, t * 26, (1 - t) * 26);
    for (let i = 0; i <= around; i++) {
      const a = i / around * Math.PI * 2, u = i % 8 / 8, f = Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) * end, r = thick * (1 - .075 * f);
      P.push(Math.sin(a) * r, y, Math.cos(a) * r); const s = 1 - .42 * f; C.push(s, s, s);
      if (i < around && j < up) { const k = j * (around + 1) + i; I.push(k, k + 1, k + around + 2, k, k + around + 2, k + around + 1); }
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const shaft = g.toNonIndexed(), q = shaft.attributes.position, sh = (x, y, z) => { const r = Math.hypot(x, z), t = (y - low) / (top - low), full = R * (1 - .16 * Math.pow(Math.max(0, t), 1.7)); return (1 - 5.2 * Math.max(0, 1 - r / full)) * (.55 + .45 * Math.min(1, (y - low) * .8, (top - y) * .9 + .1)); };
  const ring = pts => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r * R, y)), 64);
  const arc = (r, y, s, a = 7) => Array.from({ length: a + 1 }, (_, i) => { const t = -Math.PI / 2 + Math.PI * i / a; return [r + s / R * Math.cos(t), y + s * Math.sin(t)]; });
  return join([{ g: shaft, shade: sh }, { g: slab(R * 2.75, .42, R * 2.75, .03), m: at(0, .21), shade: (x, y) => .6 + .4 * Math.min(1, y * 2.4) },
    { g: ring([[1.02, .42], ...arc(1.12, .58, .15), [1.06, .74], [1.02, .80], ...arc(1.0, .92, .09), [.98, 1.05]]), shade: (x, y, z, n) => .72 + .28 * n },
    { g: ring([[.80, top - .02], [.88, top + .03], ...arc(.86, top + .10, .05), [.90, top + .17], [1.04, top + .36], [1.24, top + .56], [1.32, top + .68], [1.30, top + .74]]), shade: () => .74 },
    { g: slab(R * 2.85, .40, R * 2.85, .03), m: at(0, H - .2), shade: (x, y) => .55 + .45 * Math.min(1, Math.max(0, (y - H + .4) * 2.5)) }]);
}

/** One bundle of case papers: buff boards, a block of paper, red cloth tape both ways. 1.7 wide, 1.2 deep, 1 high (scaled when used). */
export function bundle() {
  const w = 1.7, d = 1.2, parts = [
    { g: new T.BoxGeometry(w - .07, .88, d - .07), c: PAPER, k: 1, m: at(0, .5) }, { g: slab(w, .075, d, .03), c: BUFF, m: at(0, .038) }, { g: slab(w, .075, d, .03), c: BUFF, m: at(0, .962) },
    { g: new T.BoxGeometry(.085, 1.03, d + .035), c: TAPE, k: 2, m: at(-.36, .5) }, { g: new T.BoxGeometry(.085, 1.03, d + .035), c: TAPE, k: 2, m: at(.36, .5) }];
  return join(parts);
}

/** A small file for the bench, lying flat, with its own bow. */
export function folder() {
  const loop = s => new T.TorusGeometry(.075, .014, 6, 20, Math.PI * 1.7);
  return join([{ g: slab(.86, .10, .60, .02), c: PAPER, k: 1, m: at(0, .065) }, { g: slab(.90, .018, .64, .009), c: BUFF, m: at(0, .009) }, { g: slab(.90, .018, .64, .009), c: BUFF, m: at(0, .121) },
    { g: slab(.045, .135, .655, .008), c: TAPE, k: 2, m: at(0, .065) }, { g: slab(.915, .135, .045, .008), c: TAPE, k: 2, m: at(0, .065) },
    { g: loop(), c: TAPE, k: 2, m: at(-.085, .142, 0, Math.PI / 2, 0, .4, 1, .72, 1) }, { g: loop(), c: TAPE, k: 2, m: at(.085, .142, 0, Math.PI / 2, 0, Math.PI + .2, 1, .72, 1) }]);
}

export function flag() {                              // the paper flag that marks a page
  const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(.30, 0); s.lineTo(.24, .055); s.lineTo(.30, .11); s.lineTo(0, .11); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: .006, bevelEnabled: false }); return join([{ g }]);
}

export function bench() {
  const W = 7.2, H = 1.55, D = 2.5, wood = [.20, .105, .055], deep = [.13, .066, .035], parts = [
    { g: slab(W + .3, .13, D + .3, .04), c: wood, m: at(0, H) }, { g: slab(W + .12, .07, D + .12, .03), c: deep, m: at(0, H - .1) }, { g: slab(W, H - .2, D, .02), c: deep, m: at(0, (H - .2) / 2) }, { g: slab(W + .2, .2, D + .2, .03), c: wood, m: at(0, .1) }];
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * W / 6; parts.push({ g: slab(W / 6 - .16, H - .62, .06, .025), c: wood, m: at(x, H / 2 - .02, D / 2 + .02) }, { g: slab(W / 6 - .42, H - .9, .05, .02), c: [.24, .13, .068], m: at(x, H / 2 - .02, D / 2 + .05) }); }
  for (let i = 0; i <= 6; i++) parts.push({ g: new T.CylinderGeometry(.045, .055, H - .42, 14), c: wood, m: at((i - 3) * W / 6, H / 2 - .02, D / 2 + .05) });
  return join(parts);
}

export function lamp() {
  const lathe = p => new T.LatheGeometry(p.map(([r, y]) => new T.Vector2(r, y)), 40), brass = [.72, .50, .20];
  const body = join([{ g: lathe([[0, 0], [.24, 0], [.25, .02], [.23, .045], [.10, .07], [.045, .11], [.03, .2], [.026, .62], [.04, .66], [.02, .70], [0, .71]]), c: brass }]);
  const shade = new T.CylinderGeometry(.13, .19, .66, 28, 1, true, Math.PI / 2, Math.PI); shade.rotateZ(Math.PI / 2); shade.rotateX(-.25);
  return { body, shade };
}

export function scales() {                            // the beam points along x; the hand holds it at the origin
  const tube = (pts, r, n = 40) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n, r, 8);
  const beam = join([{ g: tube([[-.215, -.012, 0], [-.19, -.030, 0], [-.10, -.012, 0], [0, .004, 0], [.10, -.012, 0], [.19, -.030, 0], [.215, -.012, 0]], .0055) }, { g: new T.SphereGeometry(.013, 20, 14) }, { g: new T.CylinderGeometry(.0045, .0045, .075, 12), m: at(0, .03) },
    { g: new T.TorusGeometry(.017, .004, 8, 24), m: at(0, .078) }, { g: new T.ConeGeometry(.006, .06, 10), m: at(0, -.038, 0, Math.PI) }]);
  const pan = [{ g: new T.LatheGeometry([[0, -.302], [.035, -.299], [.066, -.286], [.080, -.268], [.083, -.268], [.069, -.290], [.036, -.304], [0, -.307]].map(p => new T.Vector2(...p)), 40) }, { g: new T.TorusGeometry(.006, .002, 6, 14), m: at(0, -.004) }];
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + .5; for (let j = 0; j < 22; j++) { const t = j / 21; pan.push({ g: new T.TorusGeometry(.0042, .0011, 5, 9), m: at(Math.sin(a) * .080 * t, -.012 - .256 * t, Math.cos(a) * .080 * t, j % 2 ? 1.2 : 0, a + (j % 2 ? 1.57 : 0), 0, 1, 1.75, 1) }); } }
  return { beam, pan: join(pan) };
}

/** Opens justice.bin, which tools/statue/bake.py packed. */
export async function statue(url) {
  const r = await fetch(url); if (!r.ok) throw Error('statue ' + r.status);
  const raw = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), view = new DataView(raw.buffer), n = view.getUint32(0, true);
  const info = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))); let o = 4 + n; const out = { girth: info.girth };
  const ints = count => { const a = new Int32Array(count); for (let i = 0; i < count; i++) { let v = 0, s = 0, b; do { b = raw[o++]; v += (b & 127) * 2 ** s; s += 7; } while (b & 128); a[i] = v % 2 ? -(v + 1) / 2 : v / 2; } return a; };
  for (const p of info.parts) {
    const V = p.corners, pos = new Float32Array(V * 3), nor = new Int8Array(V * 4), col = new Uint8Array(V * 4);
    for (let c = 0; c < 3; c++) { const d = ints(V), k = (p.high[c] - p.low[c]) / 65535; let s = 0; for (let i = 0; i < V; i++) { s += d[i]; pos[i * 3 + c] = p.low[c] + s * k; } }
    for (let c = 0; c < 3; c++) for (let i = 0; i < V; i++) nor[i * 4 + c] = raw[o++] << 24 >> 24;
    for (let i = 0; i < V; i++) { const a = raw[o++], s = 40 + a * .843; col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = s; col[i * 4 + 3] = 255; }
    const Q = p.quads, a = ints(Q), b = ints(Q), c = ints(Q), d = ints(Q), idx = new Uint32Array(Q * 6); let s = 0;
    for (let i = 0; i < Q; i++) { s += a[i]; idx.set([s, s + b[i], s + c[i], s, s + c[i], s + d[i]], i * 6); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); g.setAttribute('color', new T.BufferAttribute(col, 4, true)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeBoundingSphere(); out[p.name] = g;
  }
  return out;
}

/** The red cloth over her eyes. loose = 0: tied. loose = 1: it has come undone and fallen. All sizes in head units. */
export function blindfold(girth) {
  const U = 260, V = 7, n = (U + 1) * (V + 1), g = new T.BufferGeometry(), pos = new Float32Array(n * 3), idx = [];
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j; idx.push(a, a + V + 1, a + 1, a + 1, a + V + 1, a + V + 2); }
  g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); g.setIndex(idx);
  const around = (a, h) => {                          // how far out the face and hair are, in this direction and at this height
    const x = ((a / (Math.PI * 2)) % 1 + 1) % 1 * girth.angles, y = Math.min(1, Math.max(0, (h - girth.low) / (girth.high - girth.low))) * (girth.levels - 1), i = Math.floor(x), j = Math.min(girth.levels - 2, Math.floor(y)), f = x - i, k = y - j, R = (i, j) => girth.r[j * girth.angles + i % girth.angles];
    return (R(i, j) * (1 - f) + R(i + 1, j) * f) * (1 - k) + (R(i, j + 1) * (1 - f) + R(i + 1, j + 1) * f) * k;
  };
  const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, KNOT = 2.35, WRAP = .52;
  const shape = (loose, time) => {
    let o = 0;
    for (let i = 0; i <= U; i++) {
      const u = i / U * 2 - 1, s = Math.abs(u), side = Math.sign(u) || 1, tail = Math.max(0, (s - WRAP) / (1 - WRAP));
      const a = s < WRAP ? KNOT - Math.PI + u / WRAP * Math.PI : KNOT + side * tail * .05, l = smooth(0, 1, loose * 1.5 - (1 - s) * .5);
      for (let j = 0; j <= V; j++) {
        const v = j / V * 2 - 1, near = smooth(.70, 1, Math.min(s, WRAP) / WRAP), wide = .205 * (1 - .72 * near) + .19 * tail; let x, y, z;
        if (s <= WRAP) {
          const back = smooth(1.9, 2.9, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))), h = v * wide + .02 + .05 * near; let r = 0; for (const da of [-.24, -.12, 0, .12, .24]) for (const dh of [-.05, .05]) r = Math.max(r, around(a + da, h + dh)); r = Math.min(r, 1.13 + .5 * (1 - back)) + .040 + .012 * Math.sin(v * 7 + a * 2.) + .008 * Math.sin(v * 13 - a * 5);
          x = Math.sin(a) * r; y = h + .02 * Math.sin(a * 3 + v); z = Math.cos(a) * r - .1;
        } else {
          const r = Math.min(around(KNOT, .05), 1.2) + .05, t = tail * (side > 0 ? 3.9 : 3.2), sw = Math.sin(time * .9 + t * 1.6 + side) * .055 * t;
          x = Math.sin(KNOT) * r + .22 * t * (side > 0 ? 1 : .62) + v * wide * .85 + sw + .06 * Math.sin(t * 2.2 + side); y = .07 - t * .93 + .10 * Math.sin(Math.min(1, t * 2) * Math.PI) + v * wide * .25; z = Math.cos(KNOT) * r - .1 - .14 * Math.sin(t * .8) + .10 * Math.sin(v * 3 + t * 3) + sw * .6 + side * .05;
        }
        if (loose > 0) { const k = l, f = k * k; x += k * (1.1 * Math.sin(a) * (1 - tail) + .9) + .35 * Math.sin(k * 5 + u * 4) * k; y += k * .35 - 13 * f * k + .3 * Math.sin(u * 7 + k * 6) * k; z += k * (1.5 + 1.0 * Math.cos(a) * (1 - tail)) + .3 * Math.cos(u * 5 + k * 4) * k; }
        pos[o++] = x; pos[o++] = y; pos[o++] = z;
      }
    }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals();
  };
  shape(0, 0); g.boundingSphere = new T.Sphere(new T.Vector3(), 30); return { g, shape };
}

/** Marble clouds, worked out once into a small solid block of noise that repeats, so the chip only has to look them up. */
export function clouds(N = 64) {
  const out = new Uint8Array(N ** 3), sm = t => t * t * (3 - 2 * t); let max = 0; const sum = new Float32Array(N ** 3);
  for (const [cells, w] of [[4, .5], [8, .25], [16, .125], [32, .0625]]) {
    const g = Float32Array.from({ length: cells ** 3 }, rnd), k = cells / N, I = [], F = []; for (let i = 0; i < N; i++) { const x = i * k; I.push(Math.floor(x)); F.push(sm(x - Math.floor(x))); }
    const at3 = (x, y, z) => g[(x % cells) + (y % cells) * cells + (z % cells) * cells * cells];
    for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o++) { const a = I[x], b = I[y], c = I[z], f = F[x], h = F[y], l = F[z], e = (y, z) => at3(a, y, z) * (1 - f) + at3(a + 1, y, z) * f; sum[o] += w * ((e(b, c) * (1 - h) + e(b + 1, c) * h) * (1 - l) + (e(b, c + 1) * (1 - h) + e(b + 1, c + 1) * h) * l); }
  }
  for (let i = 0; i < sum.length; i++) out[i] = sum[i] * 255;
  const t = new T.Data3DTexture(out, N, N, N); t.format = T.RedFormat; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

/** The printed front of the file, drawn once. */
export function label(fonts) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 1088; const g = c.getContext('2d'); g.fillStyle = '#c79d63'; g.fillRect(0, 0, 768, 1088);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '70,40,10' : '255,235,190'},${rnd() * .10})`; g.fillRect(rnd() * 768, rnd() * 1088, 1 + rnd() * 9, 1); }
  g.strokeStyle = g.fillStyle = '#2b1c10'; g.lineWidth = 3; g.strokeRect(92, 250, 584, 470); g.lineWidth = 1; g.strokeRect(100, 258, 568, 454); g.textAlign = 'center';
  const t = (s, y, f) => { g.font = f; g.fillText(s, 384, y); }; t('DISTRICT AND SESSIONS COURT', 318, '600 27px "Noto Sans"'); t('NAYANAGAR', 352, '600 27px "Noto Sans"'); t('BA 1187/2026', 474, '700 88px "Noto Serif Display"'); t('Bail request', 530, '400 32px "Noto Sans"'); t('Mohan Kushwaha vs State', 618, '700 42px "Noto Serif Display"'); t('41 pages', 672, '400 27px "Noto Sans"');
  const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; return x;
}
