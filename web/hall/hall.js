// The opening page. One camera walks through a court hall from night to morning as you scroll.
// GSAP moves the numbers in S. This file turns those numbers into a picture.
import * as T from '../lib/three.module.js';
import { statue, blindfold, pillar, bundle, folder, flag, bench, lamp, scales, slab, join, at, rnd, clouds, label, BUFF, PAPER, TAPE } from './shapes.js';

const $ = q => document.querySelector(q), mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
const root = document.documentElement, params = new URLSearchParams(location.search);
const S = { x: 0, y: 2.3, z: 44, tx: 0, ty: 4.05, tz: 0, fov: 17, shift: 0, lift: 0, open: 0, grow: 0, out: 0, untie: 0, cover: 0, flip: 0, mark: 0, land: 0, sort: 0, loose: 0, dawn: 0, read: 0, tip: 0 }, NAMES = Object.keys(S), now = () => NAMES.map(k => S[k].toFixed(4)).join();

// ---------- the story, in units of screen heights x 100 ----------
function story() {
  const { gsap, ScrollTrigger } = window; gsap.registerPlugin(ScrollTrigger);
  const total = [...document.querySelectorAll('.scene')].reduce((a, s) => a + Number(s.dataset.tall), 0) - 100;
  const t = gsap.timeline({ defaults: { ease: 'power1.inOut' }, scrollTrigger: { trigger: 'main', start: 'top top', end: 'bottom bottom', scrub: .9 } });
  const go = (a, b, v, e) => t.to(S, { ...v, duration: b - a, ...(e ? { ease: e } : {}) }, a);
  // 1 to 2: the two pillars slide apart and we walk in between the piles
  go(0, 118, { open: 1 }, 'power2.in'); go(0, 60, { z: 38, fov: 21, ty: 3.9 }, 'power1.in'); go(60, 135, { z: 29.2, y: 1.5, ty: 6.6, tz: 8, fov: 50 }, 'power1.out');
  go(20, 190, { grow: 1 }, 'none'); go(135, 205, { z: 25.6, y: 1.9, ty: 7.4, tx: 1.2, shift: -.02 }, 'none');
  // 2 to 3: one file comes out of the pile, is untied, and falls open at page 37
  go(205, 292, { x: .1, y: 2.75, z: 20.3, tx: .1, ty: 2.72, tz: 17.4, fov: 40, shift: -.17 }, 'power2.inOut'); go(222, 300, { out: 1 }, 'power2.inOut'); go(250, 320, { read: 1 }, 'none');
  go(296, 326, { untie: 1 }, 'power1.in'); go(314, 352, { cover: 1 }, 'power2.inOut'); go(330, 392, { flip: 1 }, 'none'); go(384, 424, { mark: 1 }, 'none');
  go(384, 440, { z: 19.62, ty: 2.92, y: 2.93, tx: .28, x: .28 }, 'power1.inOut');
  // 3 to 4: it joins tomorrow's files on the judge's bench
  go(440, 520, { land: 1 }, 'power1.inOut'); go(446, 540, { x: 0, y: 7.3, z: 17.1, tx: 0, ty: 1.5, tz: 7.7, fov: 40, shift: -.19 }, 'power2.inOut'); go(470, 540, { read: 0 }, 'none');
  go(545, 628, { sort: 1 }, 'none'); go(540, 632, { z: 16.6, y: 7.0 }, 'none'); go(540, 632, { dawn: .22 }, 'none');
  // 4 to 5: morning comes, and the cloth falls from her eyes
  go(632, 728, { x: -.75, y: 6.75, z: 6.3, tx: -.05, ty: 6.72, tz: 0, fov: 27, shift: -.16 }, 'power2.inOut'); go(632, 735, { dawn: .55 }, 'none');
  go(728, 792, { loose: 1 }, 'power1.in'); go(728, 800, { dawn: .8 }, 'none'); go(728, 786, { x: -.35, z: 6.0 }, 'none');
  go(790, total, { x: 0, y: 4.7, z: 16.2, tx: 0, ty: 4.05, fov: 43, shift: -.17, dawn: 1, tip: 1 }, 'power2.inOut');
  t.to({}, { duration: .01 }, total);
  const says = [...document.querySelectorAll('.say')], fade = () => says.forEach(e => { const y = e.getBoundingClientRect().top / innerHeight; e.style.opacity = y < 0 ? clamp(1 + y * 2.6) : clamp(1.75 - y * 1.6); }); addEventListener('scroll', fade, { passive: true }); fade();
  const thread = $('.thread i'); ScrollTrigger.create({ trigger: 'main', start: 'top top', end: 'bottom bottom', onUpdate: s => { thread.style.transform = `scaleY(${s.progress})`; root.style.setProperty('--split', clamp(s.progress * total / 62)); } });
  return t;
}

// ---------- materials ----------
const NOISE = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1)),f.x),f.y),f.z);}
uniform highp sampler3D cloudT;float fbm(vec3 p){return texture(cloudT,p*.25).r;}`;
let cloudU;
function stone(color, rough, size, vein) {
  const m = new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0, vertexColors: true });
  m.onBeforeCompile = s => {
    s.uniforms.cloudT = cloudU;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=position;\n#ifdef USE_INSTANCING\nvAt+=instanceMatrix[3].xyz;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
      float cloud = fbm(vAt * ${size.toFixed(2)}); float line = abs(fbm(vAt * ${(size * .8).toFixed(2)} + cloud * 1.7) - .47); float veinK = 1. - smoothstep(0., .045, line);
      diffuseColor.rgb *= mix(.86, 1.08, cloud) * (1. - ${vein.toFixed(2)} * veinK);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= mix(.8, 1.15, cloud);');
  };
  return m;
}
function papers() {                                   // buff board, edges of paper, cloth tape: one material, told apart by "kind"
  const m = new T.MeshStandardMaterial({ roughness: .86, vertexColors: true });
  m.onBeforeCompile = s => {
    s.uniforms.cloudT = cloudU;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind; varying float vKind; varying vec3 vAt; varying float vWho;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vKind = kind; vAt = position; vWho = 0.;
#ifdef USE_INSTANCING
      vWho = fract(instanceMatrix[3].x * 7.3 + instanceMatrix[3].z * 3.1 + float(gl_InstanceID) * .618);
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKind; varying vec3 vAt; varying float vWho;' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
      if (vKind > .5 && vKind < 1.5) { float y = vAt.y * 62. + n3(vec3(vAt.xz * 1.5, vWho * 40.)) * 5.; float a = h3(vec3(floor(y), floor(vWho * 90.), 1.)), b = abs(fract(y) - .5) * 2.; diffuseColor.rgb *= mix(.50, 1.06, a) * (1. - .45 * smoothstep(.55, 1., b)); }
      else if (vKind > 1.5) diffuseColor.rgb *= .82 + .3 * abs(sin(vAt.x * 210.)) * abs(sin(vAt.z * 210. + vAt.y * 150.));
      else diffuseColor.rgb *= mix(.90, 1.08, fbm(vAt * 2. + vWho * 30.)) * mix(.80, 1.12, vWho);`);
  };
  return m;
}
const SKY = { night: ['#060b09', '#1b322b', '#2c4d43'], day: ['#7fa99c', '#e6c791', '#f2d9a6'] }, V = c => { const k = new T.Color(c); return new T.Vector3(k.r, k.g, k.b); };

// ---------- the hall ----------
async function open(canvas) {
  const parts = await statue('hall/justice.bin'); cloudU = { value: clouds() }; await document.fonts.ready;
  const R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); R.toneMapping = T.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.shadowMap.autoUpdate = false; R.info.autoReset = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(17, 1, .1, 120), low = new T.PerspectiveCamera(), hide = []; scene.fog = new T.FogExp2(0x0b1512, .016);
  const marble = stone('#cfc8ba', .56, .9, .16), white = stone('#ece6da', .46, 3.2, .07), dark = stone('#8b8779', .7, .5, .10), file = papers(), wood = stone('#ffffff', .48, 3.4, .22);
  const add = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };

  // sky, with the moon that becomes the sun
  const sky = add(new T.PlaneGeometry(90, 60), new T.ShaderMaterial({ fog: false, depthWrite: false, uniforms: { dawn: { value: 0 }, a: { value: SKY.night.map(V) }, b: { value: SKY.day.map(V) } }, vertexShader: 'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: `varying vec3 p;uniform float dawn;uniform vec3 a[3],b[3];void main(){float h=clamp(p.y/22.,0.,1.);vec3 n=mix(a[2],mix(a[1],a[0],smoothstep(.25,1.,h)),smoothstep(0.,.35,h)),d=mix(b[2],mix(b[1],b[0],smoothstep(.35,1.,h)),smoothstep(0.,.45,h));
      vec2 c=p.xy-vec2(0.,mix(12.4,13.2,dawn));float r=length(c),disc=smoothstep(4.75,4.62,r),glow=exp(-r*mix(.20,.10,dawn));vec3 moon=mix(vec3(.40,.54,.47),vec3(1.25,.98,.62),dawn);gl_FragColor=vec4(mix(n,d*.80,dawn)+moon*(disc*mix(.75,1.,dawn)+glow*mix(.34,.30,dawn)),0.);}` }), 0, 18, -34); sky.castShadow = sky.receiveShadow = false;

  // the end wall with its arch, the roof beams, the floor
  const wall = new T.Shape(); wall.moveTo(-17, 0); wall.lineTo(17, 0); wall.lineTo(17, 19); wall.lineTo(-17, 19); wall.closePath(); const hole = new T.Path(); hole.moveTo(-4.3, 0); hole.lineTo(4.3, 0); hole.lineTo(4.3, 8); hole.absarc(0, 8, 4.3, 0, Math.PI); hole.closePath(); wall.holes.push(hole);
  const plain = g => { g = g.index ? g.toNonIndexed() : g; g.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
  add(plain(new T.ExtrudeGeometry(wall, { depth: 1.8, bevelEnabled: false, curveSegments: 48 })), dark, 0, 0, -9.5);
  for (const [r, t] of [[4.55, .16], [5.0, .10]]) { const a = add(plain(new T.TorusGeometry(r, t, 12, 72, Math.PI)), marble, 0, 8, -7.6); for (const x of [-r, r]) add(plain(new T.CylinderGeometry(t, t, 8, 14)), marble, x, 4, -7.6); a.castShadow = false; }
  const beams = []; for (let z = -7; z < 48; z += 7) beams.push({ g: slab(16, .9, .8, .05), m: at(0, 14.6, z + 1) }); for (const x of [-6.6, 6.6]) beams.push({ g: slab(1.9, 1.5, 58, .06), m: at(x, 13.75, 20) });
  for (const x of [-8.9, 8.9]) beams.push({ g: new T.BoxGeometry(.6, 15.2, 62), m: at(x, 7.6, 20) });
  add(join(beams), dark).castShadow = false;
  const floorU = { tRef: { value: null }, vp: { value: new T.Matrix4() }, wet: { value: 1 }, size: { value: new T.Vector2(1, 1) } };
  const floorM = new T.MeshStandardMaterial({ color: '#4c5049', roughness: .5 }); floorM.onBeforeCompile = s => {
    Object.assign(s.uniforms, floorU, { cloudT: cloudU }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec4 vR;uniform mat4 vp;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vR=vp*vec4(vW,1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec4 vR;uniform sampler2D tRef;uniform float wet;' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 g=vW.xz/1.6;vec2 id=floor(g),e=abs(fract(g)-.5)*2.;float gap=smoothstep(.982,.994,max(e.x,e.y)),tone=h3(vec3(id,3.)),cl=fbm(vec3(vW.xz*1.1+id*7.3,tone*9.));float vn=1.-smoothstep(0.,.035,abs(fbm(vec3(vW.xz*.8+id*3.1,cl*2.+tone*5.))-.46));
        diffuseColor.rgb*=mix(.62,1.12,cl)*mix(.86,1.1,tone)*(mod(id.x+id.y,2.)<.5?1.:.52)*(1.-.75*gap)+.10*vn;`)
      .replace('#include <opaque_fragment>', `vec2 q=vR.xy/vR.w*.5+.5;float far=length(vViewPosition);vec3 vd=normalize(vViewPosition);float fr=.055+.95*pow(1.-clamp(dot(vd,normal),0.,1.),4.);float w=.0016+.0022*cl;vec3 rf=vec3(0.);
        for(int i=0;i<6;i++){float k=float(i)-2.5;rf+=texture2D(tRef,q+vec2((cl-.45)*.006,k*w*2.2)).rgb;}outgoingLight+=rf/6.*fr*wet*(1.-gap)*mix(1.,.72,cl);
        #include <opaque_fragment>`.replace(/\n\s+#include/g, '\n#include'));
  };
  const floor = add(new T.PlaneGeometry(60, 90).rotateX(-Math.PI / 2), floorM, 0, 0, 20); floor.castShadow = false; hide.push(floor);

  // pillars: two great ones at the door that move apart, and two rows down the hall
  const pg = pillar(), door = [-1, 1].map(s => { const p = add(pg, marble, s * 2.0, 0, 33); p.rotation.y = s * .2; return p; });
  const row = new T.InstancedMesh(pg, marble, 14), M = new T.Matrix4(), C = new T.Color(); let n = 0; for (const x of [-6.6, 6.6]) for (let z = -6; z < 37; z += 7) row.setMatrixAt(n++, M.makeTranslation(x, 0, z)); row.castShadow = row.receiveShadow = true; row.computeBoundingSphere(); scene.add(row);

  // the piles of files: pillars made of paper
  const PILES = [[-3.75, 25.2, 46], [3.85, 24.4, 48], [-3.9, 20.6, 44], [3.95, 19.2, 46], [-3.7, 15.6, 38], [3.9, 14.6, 34], [-2.55, 22.9, 5], [2.75, 22.1, 4], [-2.5, 18.1, 6], [2.9, 16.8, 3], [-5.0, 27.9, 13], [5.05, 27.4, 10], [-5.2, 12.0, 17], [5.1, 11.2, 14]], sheets = [];
  PILES.forEach(([x, z, count], p) => { let y = 0, lx = 0, lz = 0; for (let i = 0; i < count; i++) { const h = .16 + rnd() * .20, small = count < 20 ? .82 : 1; lx = lx * .86 + (rnd() - .5) * .13; lz = lz * .86 + (rnd() - .5) * .13; sheets.push({ p, i, count, x: x + lx, y, z: z + lz, h, r: (rnd() - .5) * .34 + (p % 2 ? .12 : -.1), s: small * (.94 + rnd() * .1), d: rnd() }); y += h * .985; } });
  const pile = new T.InstancedMesh(bundle(), file, sheets.length); pile.castShadow = pile.receiveShadow = true; pile.frustumCulled = false; scene.add(pile); sheets.forEach((f, i) => pile.setColorAt(i, C.setHSL(.09, .1, .62 + rnd() * .34)));
  const Q = new T.Quaternion(), E3 = new T.Euler(), P3 = new T.Vector3(), S3 = new T.Vector3();
  const chosen = sheets.findIndex(f => f.p === 3 && f.y > 2.5);
  const stack = grow => { sheets.forEach((f, i) => { const start = f.i / f.count * .62 + f.d * .03, k = clamp((grow * 1.02 - start) / .30), e = 1 - (1 - k) ** 3, up = (1 - e) * (7 + f.d * 5); const gone = i === chosen && S.out > .001 ? 0 : 1; M.compose(P3.set(f.x + (1 - e) * (f.d - .5) * 1.4, f.y + up, f.z + (1 - e) * (f.d - .5)), Q.setFromEuler(E3.set((1 - e) * (f.d - .5) * 1.1, f.r + (1 - e) * 1.2, (1 - e) * (.5 - f.d) * 1.3)), S3.set(f.s, f.h, f.s).multiplyScalar(k > .001 ? gone : 0)); pile.setMatrixAt(i, M); }); pile.instanceMatrix.needsUpdate = true; };

  // the plinth, the statue, what she holds
  const lady = new T.Group(); lady.position.set(0, 1.95, 0); lady.scale.setScalar(3); scene.add(lady);
  add(join([{ g: slab(3.3, .34, 3.0, .04), m: at(0, .17) }, { g: slab(2.9, .2, 2.6, .05), m: at(0, .44) }, { g: slab(2.35, 1.12, 2.05, .03), m: at(0, 1.08) }, { g: slab(2.75, .16, 2.45, .05), m: at(0, 1.70) }, { g: slab(2.55, .18, 2.25, .03), m: at(0, 1.86) }]), marble);
  add(parts.body, white, 0, 0, 0, lady); add(parts.head, white, 0, 0, 0, lady);
  const brass = new T.MeshStandardMaterial({ color: '#c99a45', roughness: .28, metalness: 1 }), sc = scales(), hand = new T.Group(); hand.position.set(-.424, 1.523, .200); hand.rotation.y = -.62; lady.add(hand);
  const beam = add(sc.beam, brass, 0, -.045, 0, hand), pans = [-1, 1].map(s => add(sc.pan, brass, s * .215, -.058, 0, hand));
  const held = add(folder(), file, .128, 1.205, .236, lady); held.scale.set(.30, .27, .27); held.rotation.set(Math.PI / 2 - .14, .06, Math.PI / 2 + .10); held.rotation.order = 'YXZ'; held.rotation.set(Math.PI / 2 - .12, .30, Math.PI / 2 - .06);
  const headAt = new T.Group(); headAt.position.set(0, 1.642, .022); headAt.scale.setScalar(1 / 9.6); { const a = new T.Matrix4().makeRotationX(.13), b = new T.Matrix4().makeRotationY(-.10); headAt.quaternion.setFromRotationMatrix(a.multiply(b)); } lady.add(headAt);
  const cloth = blindfold(parts.girth), red = new T.MeshStandardMaterial({ color: '#a3150f', roughness: .74, side: T.DoubleSide }), band = add(cloth.g, red, 0, 0, 0, headAt); band.frustumCulled = false;

  // the judge's bench and its lamp
  const desk = add(bench(), wood, 0, 0, 7.6), lp = lamp(), lampG = new T.Group(); lampG.position.set(3.05, 1.61, 7.0); lampG.scale.setScalar(1.35); lampG.rotation.y = -.2; scene.add(lampG);
  add(lp.body, new T.MeshStandardMaterial({ roughness: .3, metalness: 1, vertexColors: true }), 0, 0, 0, lampG); const glass = new T.MeshStandardMaterial({ color: '#0d3b28', emissive: '#1f7a4c', emissiveIntensity: .5, roughness: .2, side: T.DoubleSide }); add(lp.shade, glass, 0, .74, .02, lampG);
  const bulb = new T.Mesh(new T.CapsuleGeometry(.035, .42, 4, 10).rotateZ(Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(3, 2.1, 1.1), fog: false })); bulb.position.set(0, .70, .04); lampG.add(bulb);
  const warm = new T.PointLight('#ffb765', 7, 9, 1.7); warm.position.set(2.7, 3.0, 7.5); scene.add(warm);

  // tomorrow's files on the bench. First in order of date, then in order of need
  const COLS = 7, slot = i => [(i % COLS - 3) * .985, 1.617, 8.42 - Math.floor(i / COLS) * .76], NEW = Array.from({ length: 21 }, (_, i) => i), OLD = [18, 3, 11, 7, 15, 0, 20, 9, 5, 16, 1, 13, 19, 4, 12, 8, 17, 2, 10, 14, 6];
  const small = new T.InstancedMesh(folder(), file, 21); small.castShadow = small.receiveShadow = true; small.frustumCulled = false; scene.add(small); const flags = new T.InstancedMesh(flag(), new T.MeshStandardMaterial({ roughness: .8, side: T.DoubleSide }), 21); flags.frustumCulled = false; flags.castShadow = true; scene.add(flags);
  NEW.forEach(i => { small.setColorAt(i, C.setHSL(.09, .08, .70 + rnd() * .28)); flags.setColorAt(i, C.set(i < 7 ? '#e0261a' : '#f08a24').multiplyScalar(1.7)); }); const jit = NEW.map(() => (rnd() - .5) * .12);
  const place = i => { const a = slot(OLD.indexOf(i)), b = slot(i), k = ease(S.sort * 1.75 - (i / 21) * .72), hop = Math.sin(k * Math.PI) * (.35 + .9 * rndOf(i)); return [mix(a[0], b[0], k), a[1] + hop, mix(a[2], b[2], k), jit[i] * (1 - k) + jit[i] * .25 * k, hop]; }, rndOf = i => (i * .618) % 1;
  const UPRIGHT = at(.40, .06, -.20, -.18, 0, Math.PI / 2), lay = () => { NEW.forEach(i => { const [x, y, z, r, hop] = place(i), on = i ? 1 : (S.land > .999 ? 1 : 0); M.compose(P3.set(x, y, z), Q.setFromEuler(E3.set(hop * .16, r, hop * .10)), S3.setScalar(on)); small.setMatrixAt(i, M); M.multiply(UPRIGHT); M.scale(S3.setScalar(on * (i < 12 ? 1.45 : 0))); flags.setMatrixAt(i, M); }); small.instanceMatrix.needsUpdate = flags.instanceMatrix.needsUpdate = true; };

  // the one file that matters
  const loader = new T.TextureLoader(), tex = async u => { const t = await loader.loadAsync(u); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }, [t37, t36] = await Promise.all([tex('hall/page37.webp'), tex('hall/page36.webp')]);
  const book = new T.Group(), W = 1.2, H = 1.7, TH = .24; scene.add(book); const sheetM = t => { const m = new T.MeshStandardMaterial({ map: t, color: '#f4eedd', roughness: .92, side: T.DoubleSide }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb=vec3(.80,.75,.62);'); }; return m; };
  const kinds = g => { g = join([g]); return g; }, back = add(kinds({ g: slab(W + .06, H + .06, .02, .009), c: BUFF }), file, W / 2, 0, -TH / 2, book), block = add(kinds({ g: slab(W - .01, TH - .03, H - .01, .006), c: PAPER, k: 1 }), file, W / 2, 0, 0, book); block.rotation.x = Math.PI / 2;
  const hinge = new T.Group(); hinge.position.set(0, H / 2, TH / 2); book.add(hinge); add(kinds({ g: slab(W + .06, H + .06, .02, .009), c: BUFF }), file, W / 2, -H / 2, .008, hinge); add(kinds({ g: slab(W + .06, .03, TH + .03, .012), c: BUFF }), file, W / 2, H / 2 + .015, 0, book);
  const front37 = add(new T.PlaneGeometry(W + .04, H + .04), sheetM(label()), W / 2, -H / 2, .0195, hinge); front37.castShadow = false;
  const p37 = add(new T.PlaneGeometry(W - .02, H - .02), sheetM(t37), W / 2, 0, TH / 2 - .010, book);
  const PG = 7, pages = Array.from({ length: PG }, (_, i) => { const m = add(new T.PlaneGeometry(W - .02, H - .02, 1, 20), sheetM(t36), 0, 0, TH / 2 - .008 + (PG - i) * .0009, book); m.castShadow = false; return m; });
  const curl = (m, k) => { const p = m.geometry.attributes.position, N = 20, l = (H - .02) / N; let y = H / 2 - .01, z = 0; for (let i = 0; i <= N; i++) { const t = i / N, a = k * Math.PI * .985 - Math.sin(k * Math.PI) * .95 * (1 - t * 1.15); if (i) { y -= Math.cos(a) * l; z += Math.sin(a) * l; } p.setXYZ(i * 2, .01, y, z); p.setXYZ(i * 2 + 1, W - .01, y, z); } p.needsUpdate = true; m.geometry.computeVertexNormals(); };
  const straps = [.60, -.52].map(y => add(kinds({ g: slab(W + .11, .075, TH + .09, .012), c: TAPE, k: 2 }), file, W / 2, y, 0, book));
  const yel = new T.MeshBasicMaterial({ color: new T.Color('#ffd92e').multiplyScalar(1.25), blending: T.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, fog: false }), marks = [[74, 316, 518.7, 332.6], [74, 336.4, 393.8, 353]].map(([a, b, c, d]) => { const w = (c - a + 8) / 595 * (W - .02), h = (d - b + 3) / 842 * (H - .02), g = new T.PlaneGeometry(w, h); g.translate(w / 2, 0, 0); const m = new T.Mesh(g, yel); m.position.set(.01 + (a - 4) / 595 * (W - .02), (H - .02) * (.5 - (b + d) / 2 / 842), TH / 2 - .0088); book.add(m); return m; });
  const tab = add(flag(), new T.MeshStandardMaterial({ color: '#c81d12', roughness: .8 }), W - .09, H * .098, TH / 2 - .006, book); const readL = new T.PointLight('#ffe0b0', 0, 7, 1.6); readL.position.set(.5, 4.0, 19.4); scene.add(readL);
  const src = sheets[chosen], qA = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, Math.PI / 2 + src.r)), qB = new T.Quaternion().setFromEuler(new T.Euler(-.06, -.06, .012)), qC = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, Math.PI / 2)), tmp = new T.Vector3();
  const turn = () => {
    const vis = S.out > .001 && S.land < .999; book.visible = vis; if (!vis) return; const o = S.out, l = S.land, close = ease(l * 2.2);
    if (l > 0) { const [x, y, z] = place(0), k = ease(l); book.quaternion.slerpQuaternions(qB, qC, ease(l * 1.5 - .25)); const s = mix(1, .53, k); book.scale.setScalar(s); tmp.set(W / 2 * s, 0, 0).applyQuaternion(book.quaternion); book.position.set(mix(.50, x, k), mix(2.72, y + .07, k) + Math.sin(k * Math.PI) * .7, mix(17.4, z, k)).sub(tmp); }
    else { book.quaternion.slerpQuaternions(qA, qB, ease(o * 1.5 - .45)); book.scale.setScalar(1); tmp.set(W / 2, 0, 0).applyQuaternion(book.quaternion); const k = ease(o * 1.25 - .25); book.position.set(mix(src.x, .50, clamp(o * 1.4) ** .8), mix(src.y + src.h / 2, 2.72, k), mix(src.z, 17.4, k)).sub(tmp); }
    const c = S.cover * (1 - close); hinge.rotation.x = -c * Math.PI * .985; pages.forEach((m, i) => curl(m, ease(S.flip * 1.9 - i * .135) * (1 - close))); p37.visible = S.cover > .01;
    const u = S.untie, f = u * u, back = l > .6; straps.forEach((m, i) => { m.visible = u < .999 || back; if (back) { m.position.set(W / 2, [.60, -.52][i], 0); m.rotation.set(0, 0, 0); } else { m.position.set(W / 2 + (i ? 1.1 : .7) * f, [.60, -.52][i] - f * 4.4 + u * .2, f * .8); m.rotation.set(f * (i ? 2 : -1.6), f * 1.4, f * (i ? -1.7 : 1.4)); } });
    marks[0].scale.x = Math.max(1e-4, clamp(S.mark * 1.75)); marks[1].scale.x = Math.max(1e-4, clamp(S.mark * 2.4 - 1.4)); marks.forEach(m => m.visible = S.mark > .001 && close < .4); tab.visible = S.flip > .97 && close < .6;
  };

  // light
  const hemi = new T.HemisphereLight('#9fc0b4', '#1b1a14', .5), moon = new T.DirectionalLight('#b4d6cb', 2), front = new T.DirectionalLight('#8fb3a8', .6); scene.add(hemi, moon, moon.target, front, front.target);
  moon.position.set(-6.5, 16.5, -29); moon.target.position.set(1.2, 2.6, 8); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -11, right: 11, top: 13, bottom: -12, near: 14, far: 72 }); moon.shadow.bias = -.0004; moon.shadow.normalBias = .035; moon.shadow.radius = 4; front.position.set(-7, 9, 20); front.target.position.set(0, 5, 0);
  { const room = new T.Scene(), box = (c, i, x, y, z, a, b, d) => { const m = new T.Mesh(new T.BoxGeometry(a, b, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); room.add(m); }; box('#33423b', .5, 0, 0, 0, 30, 20, 30); box('#dfeee4', 5, 0, 5, -13, 9, 12, .5); box('#ffd9a0', 2.2, 12, 3, 5, .5, 5, 7); box('#c5ddd2', 1.6, -12, 6, 3, .5, 7, 9); const pm = new T.PMREMGenerator(R); scene.environment = pm.fromScene(room, .05).texture; pm.dispose(); }
  const dustN = 420, dp = new Float32Array(dustN * 3).map((_, i) => [rnd() * 13 - 6.5, rnd() * 10, rnd() * 40 - 4][i % 3]), dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3));
  const dustM = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, px: { value: 1 }, k: { value: 1 } }, vertexShader: 'uniform float t,px;varying float a;void main(){vec3 p=position;float s=fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);p.y=mod(p.y+t*(.03+.05*s),10.);p.x+=sin(t*.13+s*40.)*.5;p.z+=cos(t*.1+s*70.)*.4;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(px*(.010+.016*s)/-m.z,0.,px*.006);a=(.25+.75*s)*smoothstep(1.2,3.,-m.z)*exp(m.z*.05);}', fragmentShader: 'uniform float k;varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.85,.95,.85)*k,a*smoothstep(.5,.0,r)*.55);}' });
  const dust = new T.Points(dg, dustM); dust.frustumCulled = false; scene.add(dust); hide.push(dust);

  // ---------- after the picture is drawn: light rays, glow, film ----------
  const full = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))), post = new T.Scene(), eye = new T.Camera(); full.frustumCulled = false; post.add(full);
  const pass = (fs, u) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries({ a: null, ...u }).map(([k, v]) => [k, { value: v }])), vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D a;' + fs });
  const bright = pass('uniform float cut;void main(){vec4 s=texture2D(a,v);vec3 c=min(s.rgb,vec3(6.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(cut,cut*2.2,l),1.-clamp(s.a,0.,1.));}', { cut: .8 });
  const rays = pass('uniform vec2 sun;uniform float far;void main(){vec2 d=(sun-v)*far/16.;vec3 c=vec3(0.);float w=1.,s=0.;vec2 p=v+d*fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);for(int i=0;i<16;i++){vec4 k=texture2D(a,p);c+=k.rgb*k.a*w;s+=w;w*=.955;p+=d;}gl_FragColor=vec4(c/s,1.);}', { sun: new T.Vector2(.5, .7), far: .8 });
  const blur = pass('uniform vec2 d;void main(){vec3 c=texture2D(a,v).rgb*.227;c+=(texture2D(a,v+d*1.385).rgb+texture2D(a,v-d*1.385).rgb)*.316;c+=(texture2D(a,v+d*3.231).rgb+texture2D(a,v-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}', { d: new T.Vector2() });
  const film = pass(`uniform sampler2D glow,ray;uniform float t,rk,gk,ex,dawn;uniform vec2 px;vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){vec3 c=texture2D(a,v).rgb+texture2D(glow,v).rgb*gk+texture2D(ray,v).rgb*rk;vec2 q=v-.5;c*=ex*(1.-mix(.85,.32,dawn)*dot(q,q)*1.5);c=aces(c);c=mix(c,c*c*(3.-2.*c),.22);c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.06);
    c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;gl_FragColor=vec4(c,1.);}`, { glow: null, ray: null, t: 0, rk: 1, gk: .5, ex: 1, dawn: 0, px: new T.Vector2() });
  let main, mir, q1, q2, q3, q4, w = 0, h = 0, level = Number(params.get('level') || 3), dpr = 1; const half = { type: T.HalfFloatType, depthBuffer: false };
  const draw = (m, to) => { full.material = m; R.setRenderTarget(to); R.render(post, eye); };
  const fit = () => {
    w = innerWidth; h = innerHeight; dpr = Math.min(devicePixelRatio || 1, [0, .7, 1, 1.5][level]); const W2 = Math.round(w * dpr), H2 = Math.round(h * dpr); R.setPixelRatio(1); R.setSize(W2, H2, false); [main, mir, q1, q2, q3, q4].forEach(x => x?.dispose());
    main = new T.WebGLRenderTarget(W2, H2, { type: T.HalfFloatType, samples: level > 1 ? 4 : 0 }); mir = new T.WebGLRenderTarget(Math.max(2, W2 >> 1), Math.max(2, H2 >> 1), { type: T.HalfFloatType }); [q1, q2, q3, q4] = [0, 0, 0, 0].map(() => new T.WebGLRenderTarget(Math.max(2, W2 >> 2), Math.max(2, H2 >> 2), half)); floorU.tRef.value = mir.texture; dustM.uniforms.px.value = H2 * 1.8;
  };
  fit(); addEventListener('resize', () => { if (innerWidth !== w || Math.abs(innerHeight - h) > 120 || innerHeight > h) { fit(); last = ''; } });

  const mouse = { x: 0, y: 0, a: 0, b: 0 }; if (matchMedia('(pointer:fine)').matches) addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const fogN = new T.Color('#0a1411'), fogD = new T.Color('#d9c69a'), cN = new T.Color('#b4d6cb'), cD = new T.Color('#ffdca6'), fN = new T.Color('#8fb3a8'), fD = new T.Color('#ffe7c8'), up = new T.Vector3(), aim = new T.Vector3(), sun = new T.Vector3(), refl = new T.Matrix4().makeScale(1, -1, 1); let last = '', lastThings = '';
  const frame = time => {
    const key = now(), moved = key !== last; last = key; const things = ['open', 'grow', 'out', 'untie', 'cover', 'flip', 'land', 'sort', 'loose'].map(k => S[k].toFixed(3)).join(), stirred = things !== lastThings; lastThings = things; const d = S.dawn, d2 = d * d;
    mouse.a += (mouse.x - mouse.a) * .05; mouse.b += (mouse.y - mouse.b) * .05;
    if (moved) { door.forEach((p, i) => { const s = i ? 1 : -1; p.position.x = s * mix(2.0, 5.1, S.open); p.rotation.y = s * (.2 + S.open * 1.1); }); if (S.grow !== stack.g || S.out !== stack.o) { stack(S.grow); stack.g = S.grow; stack.o = S.out; } if (S.z < 24 || S.land) lay(); turn(); } if (stirred) R.shadowMap.needsUpdate = true;
    const sway = Math.sin(time * .7) * .018, tip = mix(-.16, 0, S.tip) + sway; beam.rotation.z = tip; pans.forEach((p, i) => { const s = i ? 1 : -1; p.position.set(s * .215 * Math.cos(tip) + .058 * 0, -.045 - .013 + s * .215 * Math.sin(tip), 0); p.rotation.set(Math.sin(time * .9 + i) * .02, 0, Math.sin(time * .6 + i * 2) * .025); });
    band.visible = S.loose < .999; if (band.visible) cloth.shape(S.loose, time);
    // light: night to morning
    scene.fog.color.lerpColors(fogN, fogD, d2 * .62); scene.fog.density = mix(.017, .0055, d); sky.material.uniforms.dawn.value = d; hemi.intensity = mix(.42, .55, d2); hemi.color.lerpColors(fN, fD, d); moon.color.lerpColors(cN, cD, d); moon.intensity = mix(3.0, 4.2, d); front.color.lerpColors(fN, fD, d); front.intensity = mix(1.0, 2.5, d); front.position.x = mix(-7, 13, d); front.position.z = mix(20, 11, d); scene.environmentIntensity = mix(.30, .38, d2); warm.intensity = 7 * (1 - d * .8); bulb.material.color.setRGB(3 * (1 - d * .7), 2.1 * (1 - d * .7), 1.1 * (1 - d * .7)); glass.emissiveIntensity = .5 * (1 - d); readL.intensity = S.read * 3.4; dustM.uniforms.t.value = time; dustM.uniforms.k.value = mix(.8, .5, d);
    // camera. On narrow screens it steps back and lifts the scene above the words
    const asp = w / h, tall = asp < 1, want = Math.tan(S.fov * Math.PI / 360) * (tall ? mix(1.0, 1.55, clamp((1 - asp) / .5)) : asp < 1.45 ? mix(1.18, 1, (asp - 1) / .45) : 1); cam.aspect = asp; cam.fov = Math.atan(want) * 360 / Math.PI; const far = S.fov < 25 && S.z > 30 ? .5 : 1;
    const near = tall ? S.read * (1 - S.land) : 0; cam.position.set(S.x + mouse.a * .16 * far + near * (.5 - S.x), S.y - mouse.b * .10 * far, S.z + near * (.25 + .55 * S.mark)); aim.set(S.tx + mouse.a * .05 + near * (.5 - S.tx), S.ty, S.tz); cam.lookAt(aim); cam.setViewOffset(w, h, tall ? 0 : S.shift * w, tall ? Math.min(1, Math.abs(S.shift) * 6) * .17 * h : 0, w, h); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    R.info.reset();
    if (level > 1) {
      low.copy(cam, false); up.set(0, 1, 0); low.matrixAutoUpdate = false; low.matrixWorldAutoUpdate = false; low.matrixWorld.copy(refl).multiply(cam.matrixWorld).multiply(refl); low.matrixWorldInverse.copy(low.matrixWorld).invert(); low.projectionMatrix.copy(refl).multiply(cam.projectionMatrix).multiply(refl); low.projectionMatrixInverse.copy(low.projectionMatrix).invert(); floorU.vp.value.multiplyMatrices(low.projectionMatrix, low.matrixWorldInverse);
      hide.forEach(o => o.visible = false); R.setRenderTarget(mir); R.render(scene, low); hide.forEach(o => o.visible = true); R.shadowMap.needsUpdate = false;
    }
    floorU.wet.value = level > 1 ? 1 : 0; R.setRenderTarget(main); R.render(scene, cam);
    sun.set(0, mix(12.4, 13.2, d), -34).project(cam); const seen = sun.z < 1 && sun.z > -1 ? 1 : 0;
    bright.uniforms.a.value = main.texture; bright.uniforms.cut.value = mix(.55, 1.05, d); draw(bright, q1);
    rays.uniforms.sun.value.set(sun.x * .5 + .5, sun.y * .5 + .5); rays.uniforms.a.value = q1.texture; rays.uniforms.far.value = .86; draw(rays, q2); rays.uniforms.a.value = q2.texture; rays.uniforms.far.value = .22; draw(rays, q3);
    [q1, q4, q4].forEach((from, i) => { const k = [1, 2.1, 4.2][i]; blur.uniforms.a.value = from.texture; blur.uniforms.d.value.set(k / q1.width, 0); draw(blur, q2); blur.uniforms.a.value = q2.texture; blur.uniforms.d.value.set(0, k / q1.height); draw(blur, q4); });
    const F = film.uniforms; F.a.value = main.texture; F.glow.value = q4.texture; F.ray.value = q3.texture; F.t.value = time * 60 % 1000; F.rk.value = seen * mix(.62, .20, d) * (1 - S.read * .72) * (1 - .55 * S.land * (1 - d)); F.gk.value = mix(.5, .22, d); F.ex.value = mix(1.25, .92, d); F.dawn.value = d; draw(film, null);
    root.classList.toggle('light', d > .5);
  };
  frame(0);

  // keep it smooth: if this computer is slow, draw less instead of stuttering
  let t0 = 0, slow = 0, count = 0, alive = true; const loop = ms => {
    if (!alive) return; requestAnimationFrame(loop); if (document.hidden) { t0 = 0; return; } const gap = ms - t0; const busy = now() !== last; if (!busy && gap < 30 && t0) return; t0 = ms; frame(ms / 1000);
    if (busy && gap < 400) { count++; if (gap > 34) slow++; if (count >= 45) { if (slow > 24 && level > 1 && !params.has('level')) { level--; fit(); } count = slow = 0; } }
  }; requestAnimationFrame(loop);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); alive = false; dispatchEvent(new Event('hall-lost')); });
  return { frame, R, S, scene, T, set level(v) { level = v; fit(); last = ''; }, get level() { return level; } };
}

// ---------- start: 3D if the computer can, still pictures if it cannot or if the person asked for less motion ----------
const can = () => { try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); if (!g) return false; g.getExtension('WEBGL_lose_context')?.loseContext(); return 'DecompressionStream' in window; } catch { return false; } };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches && !params.has('move');
const pictures = () => { root.classList.remove('three', 'live', 'light'); root.classList.add('still'); const top = () => root.classList.toggle('light', $('#morning').getBoundingClientRect().top < 40); addEventListener('scroll', top, { passive: true }); top(); };
addEventListener('hall-lost', () => { window.ScrollTrigger?.getAll().forEach(t => t.kill()); document.querySelectorAll('.say').forEach(e => e.style.opacity = ''); pictures(); });
(async () => {
  if (calm || params.has('still') || !can()) { pictures(); return; }
  try { root.classList.add('three'); window.hall = await open($('#hall')); story(); window.ScrollTrigger.refresh(); root.classList.add('live'); }
  catch (e) { console.warn('The 3D hall could not open, showing pictures instead:', e.message); document.querySelectorAll('.say').forEach(e => e.style.opacity = ''); pictures(); }
})();
