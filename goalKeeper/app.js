/* ============================================================
   VOZINHA — THE WALL OF CABO VERDE  ·  real-time 3D
   A rigged goalkeeper dives across the goal mouth and catches /
   parries the ball, rendered with PBR + cinematic post (bloom,
   vignette, grain). RPG-style HUD overlays the action.
   ============================================================ */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* ---------------- data: the seven shots ---------------- */
/* target = where the ball ends up in the goal mouth (metres, goal is x:-3.66..3.66, y:0..2.44, line z=0)
   dive   = which keeper animation
   from   = where the shot is struck (metres, field side +z)                                   */
const SAVES = [
  { min:"15'",  shooter:"Pedri",         threat:"LONG SHOT",   dive:"smother",  from:[ -1.0,0.2, 17], target:[ 0.0,0.45, 0], comp:-22 },
  { min:"39'",  shooter:"Oyarzabal",     threat:"POINT-BLANK", dive:"flyHiR",   from:[  2.0,0.4,  7], target:[ 2.7,2.05, 0], comp: 28 },
  { min:"45+2'",shooter:"Laporte",       threat:"HEADER",      dive:"jumpHi",   from:[  0.4,1.0,  6], target:[ 0.4,2.15, 0], comp:  6 },
  { min:"45'",  shooter:"Ferran Torres", threat:"CLOSE RANGE", dive:"blockLoR", from:[  1.4,0.3,  5], target:[ 1.6,0.55, 0], comp: 40 },
  { min:"56'",  shooter:"Fabián Ruiz",   threat:"HEADER",      dive:"flyLoL",   from:[ -1.6,1.0,  8], target:[-2.8,0.95, 0], comp:-48 },
  { min:"78'",  shooter:"Llorente",      threat:"VOLLEY",      dive:"flyHiR",   from:[  2.2,0.3, 10], target:[ 2.2,1.35, 0], comp: 18 },
  { min:"82'",  shooter:"Cucurella",     threat:"LONG SHOT",   dive:"flyLoR",   from:[  2.4,0.2, 16], target:[ 3.0,0.6,  0], comp: 52 }
];

/* ============================================================ RENDERER / SCENE */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, preserveDrawingBuffer:true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05070d);
scene.fog = new THREE.FogExp2(0x05070d, 0.018);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(50, innerWidth/innerHeight, 0.1, 200);
camera.position.set(2.0, 1.4, 4.8);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 1.05, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 4;
controls.maxDistance = 20;
controls.maxPolarAngle = Math.PI * 0.52;
controls.enablePan = false;

/* ============================================================ LIGHTS (stadium night) */
scene.add(new THREE.HemisphereLight(0x6b7da6, 0x0a1408, 0.35));

const key = new THREE.DirectionalLight(0xfff2d6, 2.1);
key.position.set(7, 12, 6);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 1; key.shadow.camera.far = 40;
key.shadow.camera.left = -10; key.shadow.camera.right = 10;
key.shadow.camera.top = 10; key.shadow.camera.bottom = -10;
key.shadow.bias = -0.0004;
scene.add(key);

const rim = new THREE.DirectionalLight(0x88aaff, 1.1);
rim.position.set(-8, 7, -6);
scene.add(rim);

// floodlight pools
[[-6,9,8],[6,9,8],[0,10,-8]].forEach(p => {
  const sp = new THREE.SpotLight(0xfff4e0, 14, 40, Math.PI/5, 0.55, 1.2);
  sp.position.set(p[0], p[1], p[2]);
  sp.target.position.set(0, 0, 0);
  scene.add(sp, sp.target);
});

/* ============================================================ TEXTURES (procedural) */
function grassTexture(){
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  for (let i=0;i<8;i++){ x.fillStyle = i%2 ? '#176a2f' : '#135828'; x.fillRect(0,i*64,512,64); }
  const img = x.getImageData(0,0,512,512), d = img.data;
  for (let i=0;i<d.length;i+=4){ const n=(Math.random()-0.5)*22; d[i]+=n; d[i+1]+=n; d[i+2]+=n*0.6; }
  x.putImageData(img,0,0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8,8);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function netTexture(){
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); x.clearRect(0,0,256,256);
  x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 2;
  for (let i=0;i<=256;i+=16){ x.beginPath(); x.moveTo(i,0); x.lineTo(i,256); x.moveTo(0,i); x.lineTo(256,i); x.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10,4);
  return t;
}
function ballTexture(){
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); x.fillStyle='#f3f3f3'; x.fillRect(0,0,256,256);
  x.fillStyle='#16213c';
  for (let i=0;i<14;i++){ x.save(); x.translate(Math.random()*256,Math.random()*256); x.rotate(Math.random()*6);
    x.beginPath(); for(let k=0;k<5;k++){ const a=k/5*Math.PI*2; const r=20; x.lineTo(Math.cos(a)*r,Math.sin(a)*r);} x.closePath(); x.fill(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ============================================================ PITCH + STADIUM */
const pitch = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 60),
  new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 0.95, metalness: 0 })
);
pitch.rotation.x = -Math.PI/2; pitch.receiveShadow = true; scene.add(pitch);

// painted lines
const lineMat = new THREE.MeshStandardMaterial({ color:0x9aa3ac, roughness:0.85 });
function line(w,d,x,z){ const m=new THREE.Mesh(new THREE.BoxGeometry(w,0.02,d),lineMat); m.position.set(x,0.011,z); m.receiveShadow=true; scene.add(m); }
line(20,0.12, 0, 5.5);                 // 18-yard line
line(0.12,5.5, -10, 2.75); line(0.12,5.5, 10, 2.75);
line(11,0.12, 0, 0.05);                // goal line
line(7.2,0.12, 0, 0.6);                // 6-yard
line(0.12,0.6, -3.6,0.3); line(0.12,0.6, 3.6,0.3);

// stadium ring (dark stands + crowd glow)
const stands = new THREE.Mesh(
  new THREE.CylinderGeometry(34, 30, 14, 48, 1, true),
  new THREE.MeshStandardMaterial({ color:0x0b1120, roughness:1, side:THREE.BackSide, emissive:0x0a0f1c, emissiveIntensity:0.6 })
);
stands.position.y = 7; scene.add(stands);

/* ============================================================ GOAL + NET */
const goal = new THREE.Group(); scene.add(goal);
const postMat = new THREE.MeshStandardMaterial({ color:0xffffff, roughness:0.35, metalness:0.1 });
const HW = 3.66, H = 2.44, R = 0.06;
function bar(len, horiz){ return new THREE.Mesh(new THREE.CylinderGeometry(R,R,len,16), postMat); }
const pL = bar(H); pL.position.set(-HW, H/2, 0); pL.castShadow=true;
const pR = bar(H); pR.position.set( HW, H/2, 0); pR.castShadow=true;
const cb = bar(HW*2+R*2); cb.rotation.z = Math.PI/2; cb.position.set(0, H, 0); cb.castShadow=true;
goal.add(pL, pR, cb);
// net (back + roof + sides)
const netMat = new THREE.MeshStandardMaterial({ map:netTexture(), transparent:true, opacity:0.5, side:THREE.DoubleSide, depthWrite:false, roughness:1 });
const netBack = new THREE.Mesh(new THREE.PlaneGeometry(HW*2, H), netMat);
netBack.position.set(0, H/2, -1.8); netBack.rotation.x = -0.12; goal.add(netBack);
const netRoof = new THREE.Mesh(new THREE.PlaneGeometry(HW*2, 1.9), netMat);
netRoof.position.set(0, H-0.02, -0.9); netRoof.rotation.x = -Math.PI/2 + 0.32; goal.add(netRoof);
[-1,1].forEach(s => { const sd=new THREE.Mesh(new THREE.PlaneGeometry(1.9,H),netMat); sd.position.set(s*HW,H/2,-0.9); sd.rotation.y=Math.PI/2; goal.add(sd); });

/* ============================================================ BALL */
const ball = new THREE.Mesh(
  new THREE.SphereGeometry(0.11, 32, 32),
  new THREE.MeshStandardMaterial({ map: ballTexture(), roughness:0.4, metalness:0.0 })
);
ball.castShadow = true; ball.visible = false; scene.add(ball);

/* ============================================================ STADIUM ATMOSPHERE */

// floodlight towers (4 corners)
const towerPositions = [[-18,0,18],[18,0,18],[-18,0,-12],[18,0,-12]];
towerPositions.forEach(([tx,ty,tz])=>{
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15,0.2,16,8),
    new THREE.MeshStandardMaterial({color:0x444444,roughness:0.8,metalness:0.3})
  );
  pole.position.set(tx,8,tz); pole.castShadow=true; scene.add(pole);
  // light panel at top
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(2.5,0.3,1.5),
    new THREE.MeshStandardMaterial({color:0xffffee,emissive:0xffffdd,emissiveIntensity:1.2,roughness:0.1})
  );
  panel.position.set(tx,16,tz);
  // aim light at pitch center
  const spot = new THREE.SpotLight(0xfff8e8, 8, 50, Math.PI/6, 0.4, 1.5);
  spot.position.set(tx,16,tz);
  spot.target.position.set(0,0,0);
  scene.add(panel, spot, spot.target);
});

// crowd glow dots (simulated phone screens / camera flashes in stands)
const crowdGeo = new THREE.BufferGeometry();
const crowdCount = 600;
const crowdPos = new Float32Array(crowdCount*3);
const crowdCol = new Float32Array(crowdCount*3);
for (let i=0;i<crowdCount;i++){
  const angle = Math.random()*Math.PI*2;
  const r = 26 + Math.random()*6;
  const h = 4 + Math.random()*8;
  crowdPos[i*3] = Math.cos(angle)*r;
  crowdPos[i*3+1] = h;
  crowdPos[i*3+2] = Math.sin(angle)*r;
  const bright = 0.4+Math.random()*0.6;
  crowdCol[i*3] = bright; crowdCol[i*3+1] = bright*0.9; crowdCol[i*3+2] = bright*0.7;
}
crowdGeo.setAttribute('position', new THREE.BufferAttribute(crowdPos,3));
crowdGeo.setAttribute('color', new THREE.BufferAttribute(crowdCol,3));
const crowdMat = new THREE.PointsMaterial({size:0.15,vertexColors:true,transparent:true,opacity:0.6,sizeAttenuation:true});
const crowdLights = new THREE.Points(crowdGeo,crowdMat);
scene.add(crowdLights);

/* ============================================================ GOALKEEPER (real rigged human) */
const D = Math.PI/180;
const keeper = new THREE.Group(); scene.add(keeper);   // dive transform applied here
let model = null, modelReady = false;
let mixer = null;
const CLIPS = {};   // name -> { action, dur, contactT }
let BIND = null;    // every bone's bind pose (position+quaternion) for clean idle reset

// conceptual joint -> Mixamo bone name (rigged keeper.fbx)
const BMAP = { hips:'mixamorigHips', spine:'mixamorigSpine1', neck:'mixamorigNeck',
  shL:'mixamorigLeftArm', elL:'mixamorigLeftForeArm', shR:'mixamorigRightArm', elR:'mixamorigRightForeArm',
  hipL:'mixamorigLeftUpLeg', knL:'mixamorigLeftLeg', hipR:'mixamorigRightUpLeg', knR:'mixamorigRightLeg' };
const HAND_L = 'mixamorigLeftHand', HAND_R = 'mixamorigRightHand';
const RKEYS = Object.keys(BMAP);
const BONES = {}, REST = {}, HANDS = {}, FINGER = {};
const FINGER_L = 'mixamorigLeftHandIndex1', FINGER_R = 'mixamorigRightHandIndex1';
let FACING = 0;                // rotate model to face the camera (+z); tuned by screenshot
const _hl = new THREE.Vector3(), _hr = new THREE.Vector3(), _tgt = new THREE.Vector3();
/* world position of the hand that ends up nearest `target` at full dive pose */
function predictHand(divePose, target){
  snap(divePose); keeper.updateWorldMatrix(true, true);
  _tgt.set(target[0], target[1], target[2]);
  let hand = null;
  if (HANDS.L && HANDS.R){
    HANDS.L.getWorldPosition(_hl); HANDS.R.getWorldPosition(_hr);
    hand = (_hl.distanceTo(_tgt) <= _hr.distanceTo(_tgt) ? _hl : _hr).clone();
  } else { hand = _tgt.clone(); }
  snap(POSES.ready);
  return hand;
}

/* pose = { joint:[rx,ry,rz] deg deltas on rest, root:{p,r} }
   bone deltas start at 0 — the dive reads from the whole-body root transform;
   arm/leg deltas are layered on top once tuned.                              */
const POSES = {
  ready:   { root:{p:[0,0,1.7], r:[0,0,0]},   shL:[48,0,0], shR:[48,0,0], elL:[40,0,0], elR:[40,0,0],
             hipL:[20,0,6], knL:[-34,0,0], hipR:[20,0,-6], knR:[-34,0,0], spine:[8,0,0] },
  smother: { root:{p:[0,-0.10,1.15], r:[74,0,0]},  shL:[120,0,0], shR:[-120,0,0] },
  flyHiR:  { root:{p:[2.25,1.35,0.5], r:[0,0,-66]}, shL:[150,0,0], shR:[-150,0,0] },
  flyLoR:  { root:{p:[2.8,0.30,0.5], r:[0,0,-88]},  shL:[140,0,0], shR:[-140,0,0] },
  flyLoL:  { root:{p:[-2.8,0.32,0.5], r:[0,0,88]},  shL:[150,0,0], shR:[-150,0,0] },
  jumpHi:  { root:{p:[0.3,1.15,0.5], r:[0,0,0]},    shL:[166,0,0], shR:[-166,0,0] },
  blockLoR:{ root:{p:[1.7,0.02,0.6], r:[0,0,-52]},  shL:[115,0,0], shR:[-115,0,0] }
};
const SHOOT_POSE = { smother:'smother', flyHiR:'flyHiR', flyLoR:'flyLoR', flyLoL:'flyLoL', jumpHi:'jumpHi', blockLoR:'blockLoR' };

let pose = clonePose(POSES.ready);
function clonePose(p){
  const v = {}; RKEYS.forEach(k => v[k] = (p[k]||[0,0,0]).slice());
  return { vals:v, root:{ p:p.root.p.slice(), r:p.root.r.slice() } };
}
function resetBind(){ if (BIND) for (const e of BIND){ e.b.position.copy(e.p); e.b.quaternion.copy(e.q); } }
const _e = new THREE.Euler(), _q = new THREE.Quaternion();
function apply(ps){
  if (modelReady){
    resetBind();                                    // clear any leftover animation pose (incl. hips position)
    RKEYS.forEach(k => { const b = BONES[k]; if (!b) return;
      const r = ps.vals[k]; _e.set(r[0]*D, r[1]*D, r[2]*D, 'XYZ'); _q.setFromEuler(_e);
      b.quaternion.copy(REST[k]).multiply(_q);
    });
  }
  keeper.position.set(ps.root.p[0], ps.root.p[1], ps.root.p[2]);
  keeper.rotation.set(ps.root.r[0]*D, ps.root.r[1]*D, ps.root.r[2]*D);
}
function snap(p){ pose = clonePose(p); apply(pose); }

/* load the rigged keeper (Mixamo FBX, ~2 m tall, embedded kit texture) */
const loader = new FBXLoader();
loader.load('assets-3d/keeper.fbx',
  (fbx) => {
    model = fbx;
    // FBXLoader gives Phong materials — convert to PBR so they react to the HDRI/env
    const toPBR = (mm) => {
      if (mm.map) mm.map.colorSpace = THREE.SRGBColorSpace;
      const std = new THREE.MeshStandardMaterial({
        map: mm.map || null, color: mm.color || new THREE.Color(0xffffff),
        roughness: 0.72, metalness: 0.0, normalMap: mm.normalMap || null
      });
      return std;
    };
    model.traverse(o => {
      if (o.isMesh || o.isSkinnedMesh){ o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        o.material = Array.isArray(o.material) ? o.material.map(toPBR) : toPBR(o.material); }
      if (o.isBone){
        for (const k in BMAP) if (o.name === BMAP[k]){ BONES[k] = o; REST[k] = o.quaternion.clone(); }
        if (o.name === HAND_L) HANDS.L = o;
        if (o.name === HAND_R) HANDS.R = o;
        if (o.name === FINGER_L) FINGER.L = o;
        if (o.name === FINGER_R) FINGER.R = o;
      }
    });
    model.scale.setScalar(1.0);                       // FBX is ~2 m already
    const box = new THREE.Box3().setFromObject(model);
    model.position.y = -box.min.y;                    // feet on the ground
    model.rotation.y = FACING;
    keeper.add(model);

    // capture the bind pose of every bone (before any clip animates them)
    const allBones = []; model.traverse(o => { if (o.isBone) allBones.push(o); });
    BIND = allBones.map(b => ({ b, p:b.position.clone(), q:b.quaternion.clone() }));

    // ---- real mocap animations: one mixer on the keeper, many clips ----
    mixer = new THREE.AnimationMixer(model);
    if (model.animations && model.animations[0]) registerClip('scoop', model.animations[0], 'low'); // embedded Scoop
    // extra clips from separately-downloaded Mixamo FBX (same skeleton → tracks match by bone name)
    const EXTRA = [
      ['block',  'assets-3d/bodyblock.fbx',   'low'],
      ['block2', 'assets-3d/bodyblock1.fbx',  'low'],
      ['catch',  'assets-3d/catch.fbx',       'high'],
      ['catch4', 'assets-3d/catch4.fbx',      'high'],
      ['dive',   'assets-3d/divingsave.fbx',  'reach'],
      ['dive2',  'assets-3d/divingsave1.fbx', 'reach'],
      ['miss',   'assets-3d/miss.fbx',        'reach'],
      ['throw',  'assets-3d/throw.fbx',       'reach'],   // distribution after a hold-save
    ];
    const exLoader = new FBXLoader();
    EXTRA.forEach(([nm, file, ct]) => exLoader.load(file,
      (fx) => { if (fx.animations && fx.animations[0]) registerClip(nm, fx.animations[0], ct); },
      undefined, (e) => console.warn('clip load failed:', nm, e)));

    modelReady = true;
    poseIdle();
    loadingEl.classList.add('hide');
  },
  undefined,
  (err) => { console.error('GK model load failed', err); loadingEl.textContent = '模型加载失败，请用本地服务器打开'; }
);

/* register a clip on the keeper's mixer + precompute its contact moment.
   contactType: 'low' (lowest hands), 'high' (highest), 'reach' (max extension from hips) */
function registerClip(name, clip, contactType='low'){
  // remove hips POSITION tracks so the animation plays in-place (no root-motion drift into the net)
  clip.tracks = clip.tracks.filter(t =>
    !(t.name.toLowerCase().includes('hips') && t.name.endsWith('.position'))
  );
  const action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true;
  action.reset(); action.play();
  const wl = new THREE.Vector3(), wr = new THREE.Vector3(), hp = new THREE.Vector3();
  let best = -1e9, contactT = 0;
  for (let t=0; t<=clip.duration; t+=clip.duration/90){ mixer.setTime(t); model.updateMatrixWorld(true);
    HANDS.L.getWorldPosition(wl); HANDS.R.getWorldPosition(wr);
    let metric;
    if (contactType==='high') metric = (wl.y+wr.y)/2;
    else if (contactType==='reach'){ BONES.hips.getWorldPosition(hp); metric = Math.max(wl.distanceTo(hp), wr.distanceTo(hp)); }
    else metric = -(wl.y+wr.y)/2;   // 'low'
    if (metric>best){ best=metric; contactT=t; }
  }
  mixer.setTime(0); action.stop(); resetBind();
  CLIPS[name] = { action, dur:clip.duration, contactT };
  if (!mocap) poseIdle();          // sampling left the rig posed — restore the natural idle stance
}

/* tween between current pose and a target pose */
let tween = null;
function tweenTo(target, dur, ease = t => 1-Math.pow(1-t,3)){
  const from = clonePose2(pose);
  const to = clonePose(target);
  tween = { from, to, dur, t:0, ease };
}
function clonePose2(ps){ const v={}; RKEYS.forEach(k=>v[k]=ps.vals[k].slice()); return {vals:v, root:{p:ps.root.p.slice(), r:ps.root.r.slice()}}; }
function stepTween(dt){
  if (!tween) return;
  tween.t = Math.min(1, tween.t + dt/tween.dur);
  const e = tween.ease(tween.t);
  RKEYS.forEach(k => { const a=tween.from.vals[k], b=tween.to.vals[k];
    pose.vals[k][0]=a[0]+(b[0]-a[0])*e; pose.vals[k][1]=a[1]+(b[1]-a[1])*e; pose.vals[k][2]=a[2]+(b[2]-a[2])*e; });
  for (let i=0;i<3;i++){ pose.root.p[i]=tween.from.root.p[i]+(tween.to.root.p[i]-tween.from.root.p[i])*e;
                         pose.root.r[i]=tween.from.root.r[i]+(tween.to.root.r[i]-tween.from.root.r[i])*e; }
  apply(pose);
  if (tween.t>=1) tween = null;
}

/* ============================================================ POST-PROCESSING */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.32, 0.6, 0.92);
composer.addPass(bloom);
const VignetteGrain = {
  uniforms:{ tDiffuse:{value:null}, time:{value:0}, vig:{value:1.05} },
  vertexShader:`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader:`
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform float time; uniform float vig;
    float rand(vec2 c){ return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec4 col = texture2D(tDiffuse, vUv);
      vec2 d = vUv-0.5; float v = smoothstep(0.85,0.25,dot(d,d)*vig*2.0);
      col.rgb *= mix(0.7,1.0,v);
      col.rgb += (rand(vUv*time)-0.5)*0.022;           // film grain
      col.rgb = pow(col.rgb, vec3(0.96));              // slight lift
      gl_FragColor = col;
    }`
};
const vgPass = new ShaderPass(VignetteGrain);
composer.addPass(vgPass);
composer.addPass(new OutputPass());

/* ============================================================ HUD wiring */
const $ = s => document.querySelector(s);
const quest=$('#quest'), compass=$('#compass');
const questFill=$('#questFill'), saveNum=$('#saveNum'), questTime=$('#questTime');
const needle=$('#needle'), compMin=$('#compMin');
const plate=$('#plate'), plateThreat=$('#plateThreat'), plateName=$('#plateName'), plateRole=$('#plateRole');
const reward=$('#reward');
const titleEl=$('#title'), beginBtn=$('#beginBtn'), completeEl=$('#complete'), againBtn=$('#againBtn');
const btnA=$('#btnA'), btnPrev=$('#btnPrev'), btnNext=$('#btnNext'), loadingEl=$('#loading');
// camera distance slider — drag to zoom in/out in real time
const camDistEl = $('#camDist');
camDistEl.addEventListener('input', () => {
  const dist = parseFloat(camDistEl.value);
  const dir = camera.position.clone().sub(controls.target).normalize();
  camera.position.copy(controls.target).addScaledVector(dir, dist);
});

/* ============================================================ PLAY LOGIC */
let current = -1, sequence = false, anim = null;   // anim = active shot animation state
const clock = new THREE.Clock();
const _wl = new THREE.Vector3(), _wr = new THREE.Vector3(), _cp = new THREE.Vector3();
const _f = new THREE.Vector3(), _hp = new THREE.Vector3();
/* world centre of the cupped hands: each wrist projected toward its index knuckle, then averaged */
function ballCup(out){
  if (!(HANDS.L && HANDS.R && FINGER.L && FINGER.R)){ out.set(0,1,0.5); return out; }
  HANDS.L.getWorldPosition(_wl); FINGER.L.getWorldPosition(_f); _wl.lerp(_f, 1.35);
  HANDS.R.getWorldPosition(_wr); FINGER.R.getWorldPosition(_f); _wr.lerp(_f, 1.35);
  return out.copy(_wl).add(_wr).multiplyScalar(0.5);
}
/* the leading glove = the hand reaching FARTHEST from the body — works for
   high tips, low blocks and side dives, where the two-hand midpoint would
   fall on the torso */
function leadHand(out){
  if (!(HANDS.L && HANDS.R && FINGER.L && FINGER.R && BONES.hips)){ out.set(0,1,0.5); return out; }
  BONES.hips.getWorldPosition(_hp);
  HANDS.L.getWorldPosition(_wl); HANDS.R.getWorldPosition(_wr);
  const useL = _wl.distanceTo(_hp) >= _wr.distanceTo(_hp);
  (useL?HANDS.L:HANDS.R).getWorldPosition(_wl);
  (useL?FINGER.L:FINGER.R).getWorldPosition(_f);
  return out.copy(_wl).lerp(_f, 1.4);
}
function ballAnchor(hold, out){ return hold ? ballCup(out) : leadHand(out); }

/* ---- anchor system: keep the keeper GROUP pinned at its grass position each frame.
   Root motion is already stripped from all clips in registerClip, so bones animate
   in-place and this just makes the keeper GROUP position bullet-proof each frame. ---- */
const IDLE_X = 0, IDLE_Z = 1.7;   // in front of goal (goal line = z 0, net at z < 0)
function clipAnchor(bx, bz){
  keeper.position.set(bx, 0, bz); keeper.rotation.set(0, 0, 0);
  return { baseX:bx, baseY:0, baseZ:bz };
}
function anchorFrame(a){           // lock keeper GROUP to its grass spot every frame
  if (!a) return;
  keeper.position.set(a.baseX, a.baseY, a.baseZ);
}
/* clean idle = frame 0 of the scoop clip — natural standing pose */
function poseIdle(){
  if (!mixer || !CLIPS.scoop) return;
  mocap = null;
  Object.values(CLIPS).forEach(c => c.action.stop());
  CLIPS.scoop.action.reset(); CLIPS.scoop.action.play(); mixer.setTime(0); model.updateMatrixWorld(true);
  keeper.position.set(IDLE_X, 0, IDLE_Z); keeper.rotation.set(0, 0, 0);
}

function setReady(){ poseIdle(); ball.visible = false; }

/* ---------------- real-mocap saves (each = one Mixamo clip) ---------------- */
/* hold = ball gathered & cradled; parry = ball blocked then bounces clear */
/* dive = 向左飞扑 ; dive2 = 向右飞扑 ; throwAfter = 这次抱住球后接一个发球动作
   base z 往前挪到 1.2m（门前空地），让门将清楚站在球网前方而不是陷在网里 */
const MOCAP = [
  { clip:'scoop',  shooter:'佩德里',        min:"15'",  threat:'禁区外冷射', role:'禁区外低平球', comp:-22, from:[0.2,0.30,16], base:[0,0,1.7],   hold:true,  done:'没收',     throwAfter:true },
  { clip:'dive2',  shooter:'奥亚萨瓦尔',    min:"39'",  threat:'近距离补射', role:'门前包抄',     comp:28,  from:[2.0,1.4,7],   base:[0,0,1.7],   hold:false, done:'托出' },
  { clip:'block',  shooter:'费兰·托雷斯',   min:"45'",  threat:'近身推射',   role:'小禁区突击',   comp:40,  from:[1.7,0.45,6],  base:[0.4,0,1.7], hold:false, done:'封堵' },
  { clip:'catch',  shooter:'拉波尔特',      min:"45+2'",threat:'头球攻门',   role:'后点头槌',     comp:6,   from:[0.2,2.0,7],   base:[0,0,1.7],   hold:true,  done:'摘下',     throwAfter:true },
  { clip:'dive',   shooter:'法比安·鲁伊斯', min:"56'",  threat:'头球攻门',   role:'中路头球',     comp:-48, from:[-1.8,1.1,8],  base:[0,0,1.7],   hold:false, done:'化解' },
  { clip:'catch4', shooter:'略伦特',        min:"78'",  threat:'凌空爆射',   role:'小角度抽射',   comp:18,  from:[2.0,0.5,8],   base:[0.5,0,1.7], hold:false, done:'挡出' },
  { clip:'miss',   shooter:'库库雷利亚',    min:"82'",  threat:'外围远射',   role:'禁区外重炮',   comp:52,  from:[2.4,0.4,16],  base:[0,0,1.7],   hold:false, done:'托出底线' },
];
let mocap = null, mocapSeq = false, mocapIdx = 0;

/* ============================================================ CINEMATIC CAMERA ANGLES */
const CAM_ANGLES = [
  { pos:[ 3.0, 1.8,  6.0], tgt:[0,   1.1, 0.5] },   // 15' Pedri - low save
  { pos:[-3.0, 2.2,  6.5], tgt:[1.0, 1.4, 0  ] },   // 39' Oyarzabal - dive right
  { pos:[ 2.5, 1.6,  5.5], tgt:[0.5, 1.0, 0  ] },   // 45' Ferran - close block
  { pos:[-2.0, 2.8,  6.0], tgt:[0,   1.6, 0  ] },   // 45+2' Laporte - header
  { pos:[ 4.0, 2.0,  6.5], tgt:[-0.5,1.1, 0  ] },   // 56' Fabian - dive left
  { pos:[-3.0, 1.8,  5.8], tgt:[1.0, 0.9, 0  ] },   // 78' Llorente - block
  { pos:[-3.5, 2.0,  6.0], tgt:[1.0, 1.0, 0  ] },   // 82' Cucurella - dive right
];
let camTween = null;
function tweenCamera(pos, tgt, dur=1.2){
  camTween = {
    startPos: camera.position.clone(),
    endPos: new THREE.Vector3(pos[0], pos[1], pos[2]),
    startTgt: controls.target.clone(),
    endTgt: new THREE.Vector3(tgt[0], tgt[1], tgt[2]),
    t: 0, dur
  };
}
function updateCameraTween(dt){
  if (!camTween) return;
  camTween.t += dt;
  const k = Math.min(1, camTween.t / camTween.dur);
  const e = 1 - Math.pow(1-k, 3); // ease out cubic
  camera.position.lerpVectors(camTween.startPos, camTween.endPos, e);
  controls.target.lerpVectors(camTween.startTgt, camTween.endTgt, e);
  if (k >= 1) camTween = null;
}

function playMocap(i, isSeq){
  if (!mixer || !modelReady) return;
  const m = MOCAP[i]; const C = CLIPS[m.clip];
  if (!C){ console.warn('clip not ready:', m.clip); return; }
  stopAll(); anim = null; mocapSeq = !!isSeq; mocapIdx = i;
  Object.values(CLIPS).forEach(c => c.action.stop());
  titleEl.classList.add('hide'); completeEl.classList.add('hide');
  quest.classList.add('show'); compass.classList.add('show');
  compMin.textContent = m.min;
  needle.style.transform = `translate(-50%,-100%) rotate(${m.comp}deg)`;
  plateThreat.textContent = `⮞ ${m.threat} ⮜`;
  plateName.textContent = ''; plateRole.textContent = m.role || m.threat;
  plate.classList.remove('show'); void plate.offsetWidth; plate.classList.add('show');
  reward.classList.remove('go');
  keeper.rotation.set(0,0,0);
  C.action.reset(); C.action.play(); mixer.setTime(0); model.updateMatrixWorld(true);
  const an = clipAnchor(m.base[0], m.base[2]);     // ground offset + hips ref (anim plays in place here)
  // contact point: scoop = cupped hands; block/dive = leading glove (not torso midpoint)
  mixer.setTime(C.contactT); model.updateMatrixWorld(true); anchorFrame(an); ballAnchor(m.hold, _cp); const contact = _cp.clone();
  mixer.setTime(0); model.updateMatrixWorld(true); anchorFrame(an);
  ball.visible = true; ball.position.set(m.from[0], m.from[1], m.from[2]);
  // cinematic camera angle for this save
  if (CAM_ANGLES[i]){ tweenCamera(CAM_ANGLES[i].pos, CAM_ANGLES[i].tgt, 1.0); }
  mocap = { i, m, C, t:0, contactT:C.contactT, dur:C.dur, contact, start:ball.position.clone(), saved:false, ...an };

}

function updateMocap(dt){
  const a = mocap; if (!a) return;
  if (a.phase === 'throw'){ updateThrow(dt); return; }
  a.t += dt;
  mixer.setTime(Math.min(a.t, a.dur)); model.updateMatrixWorld(true); anchorFrame(a);
  if (!a.saved){
    const k = Math.min(1, a.t / a.contactT);
    ball.position.lerpVectors(a.start, a.contact, k);
    ball.position.y = a.start.y + (a.contact.y - a.start.y)*k + Math.sin(k*Math.PI)*0.12;
    ball.rotation.x += dt*22;
    if (a.t >= a.contactT){
      a.saved = true;
      saveNum.textContent = a.i+1; questFill.style.width = ((a.i+1)/MOCAP.length*100)+'%';
      questTime.textContent = `${a.m.min} · ${a.m.done}`;
      reward.classList.remove('go'); void reward.offsetWidth; reward.classList.add('go');
      plate.classList.remove('show');
      if (!a.m.hold){ a.vx=(a.contact.x>=0?1:-1)*2.6; a.vy=2.4; a.vz=3.2; }  // parry: bounce clear
    }
  } else if (a.m.hold){
    ballCup(_cp); ball.position.copy(_cp);                                  // cradled
    if (a.t >= a.dur + 0.9){
      if (a.m.throwAfter && CLIPS.throw) startThrow(a);                     // distribute the ball
      else finishMocap();
    }
  } else {
    a.vy -= 9.8*dt;                                                         // parried ball flies away
    ball.position.x += a.vx*dt; ball.position.z += a.vz*dt;
    ball.position.y = Math.max(0.11, ball.position.y + a.vy*dt);
    ball.rotation.x += dt*12;
    if (a.t >= a.dur + 1.2) finishMocap();
  }
}

/* ---- distribution interlude: keeper throws the gathered ball back upfield ---- */
function startThrow(a){
  a.phase = 'throw'; a.tt = 0; a.thrown = false;
  Object.values(CLIPS).forEach(c => c.action.stop());
  CLIPS.throw.action.reset(); CLIPS.throw.action.play(); mixer.setTime(0); model.updateMatrixWorld(true);
  a.throwAn = clipAnchor(a.baseX, a.baseZ);
  // find real release frame: right hand at maximum world-Z (arm fully pushed forward, not wind-up)
  const _hw = new THREE.Vector3();
  let bestZ = -1e9; a.releaseT = CLIPS.throw.dur * 0.65;
  for (let t = 0; t <= CLIPS.throw.dur; t += CLIPS.throw.dur/90){
    mixer.setTime(t); model.updateMatrixWorld(true); anchorFrame(a.throwAn);
    if (HANDS.R){ HANDS.R.getWorldPosition(_hw); if (_hw.z > bestZ){ bestZ = _hw.z; a.releaseT = t; } }
  }
  mixer.setTime(0); model.updateMatrixWorld(true); anchorFrame(a.throwAn);
  questTime.textContent = `${a.m.min} · 发球`;
}
function updateThrow(dt){
  const a = mocap; a.tt += dt;
  mixer.setTime(Math.min(a.tt, CLIPS.throw.dur)); model.updateMatrixWorld(true); anchorFrame(a.throwAn);
  if (!a.thrown){
    leadHand(_cp); ball.position.copy(_cp);                                 // ball in the throwing hand
    if (a.tt >= a.releaseT){ a.thrown = true; a.vx = 0; a.vy = 3.0; a.vz = 7.0; }  // launch upfield
  } else {
    a.vy -= 9.8*dt;
    ball.position.x += a.vx*dt; ball.position.z += a.vz*dt;
    ball.position.y = Math.max(0.11, ball.position.y + a.vy*dt);
    ball.rotation.x += dt*16;
    if (a.tt >= CLIPS.throw.dur + 0.5) finishMocap();
  }
}

function finishMocap(){
  const wasSeq = mocapSeq, idx = mocapIdx; mocap = null;

  Object.values(CLIPS).forEach(c => c.action.stop());
  poseIdle();                              // return to the natural idle stance (on the grass, off the line)
  if (wasSeq && idx+1 < MOCAP.length){ setTimeout(()=>playMocap(idx+1, true), 350); }
  else { mocapSeq = false; ball.visible = false; plate.classList.remove('show');
         if (wasSeq){ questTime.textContent='全场结束 · 0–0'; setTimeout(()=>completeEl.classList.remove('hide'),500); } }
}
function playMocapSeq(){ saveNum.textContent=0; questFill.style.width='0%'; playMocap(0, true); }

function startShot(i, isSeq){
  current = i; const s = SAVES[i];
  titleEl.classList.add('hide'); completeEl.classList.add('hide');
  plate.classList.remove('show'); reward.classList.remove('go');

  // compass + nameplate
  compMin.textContent = s.min;
  needle.style.transform = `translate(-50%,-100%) rotate(${s.comp}deg)`;
  plateThreat.textContent = `⮞ ${s.threat} ⮜`;
  plateName.textContent = '';
  plateRole.textContent = s.threat.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
  plate.classList.remove('show'); void plate.offsetWidth; plate.classList.add('show');

  // keeper resets to ready, then dives. ball ends exactly at the catching hand.
  const divePose = POSES[SHOOT_POSE[s.dive]];
  const end = predictHand(divePose, s.target);
  snap(POSES.ready);
  const start = new THREE.Vector3(...s.from);
  ball.position.copy(start); ball.visible = true;

  anim = { i, isSeq, t:0, dur:0.78, start, end, dived:false, saved:false, hold:0, s };
  tweenTo(POSES[SHOOT_POSE[s.dive]], 0.6);     // begin dive immediately
}

function onSaved(a){
  a.saved = true;
  const i = a.i;
  // flash counter + reward
  saveNum.textContent = i+1;
  questFill.style.width = ((i+1)/SAVES.length*100)+'%';
  questTime.textContent = `${a.s.min} · ${SAVES.length-(i+1)} TO GO`;
  reward.classList.remove('go'); void reward.offsetWidth; reward.classList.add('go');
  plate.classList.remove('show');
}

function updateShot(dt){
  const a = anim; if (!a) return;
  a.t += dt;
  const k = Math.min(1, a.t / a.dur);
  // ball arc: lerp x/z, parabola for y up to contact
  if (!a.saved){
    const p = new THREE.Vector3().lerpVectors(a.start, a.end, k);
    const lift = Math.sin(k*Math.PI)*0.6;             // slight rise mid-flight
    p.y = a.start.y + (a.end.y - a.start.y)*k + lift;
    ball.position.copy(p);
    ball.rotation.x += dt*18; ball.rotation.y += dt*12;
    if (k >= 0.98){ onSaved(a); a.parryDir = (a.end.x>=0?1:-1); }
  } else {
    // parried away
    a.hold += dt;
    ball.position.x += a.parryDir * dt * 4.5;
    ball.position.y += dt * 1.2 - 0.5*9.8*0.0*dt;     // drift out
    ball.position.z += dt * 2.0;
    if (a.hold > (a.isSeq ? 1.9 : 2.6)){
      finishShot(a);
    }
  }
}

function finishShot(a){
  anim = null;
  if (a.isSeq && sequence){
    if (a.i+1 < SAVES.length){ tweenTo(POSES.ready, 0.4); setTimeout(()=>startShot(a.i+1, true), 420); }
    else { sequence=false; questTime.textContent='FULL TIME · 0–0'; tweenTo(POSES.ready,0.5); setTimeout(()=>completeEl.classList.remove('hide'),600); }
  } else {
    tweenTo(POSES.ready, 0.5);
    setTimeout(()=>{ ball.visible=false; plate.classList.remove('show'); }, 500);
  }
}

function playSequence(){ sequence=true; saveNum.textContent=0; questFill.style.width='0%'; startShot(0,true); }
function stopAll(){ sequence=false; anim=null; mocap=null; mocapSeq=false; }

/* ============================================================ controls */
// real-mocap saves: BEGIN连播；←/→ 单看
beginBtn.addEventListener('click', playMocapSeq);
againBtn.addEventListener('click', playMocapSeq);
btnA.addEventListener('click', ()=>{ stopAll(); playMocapSeq(); });
btnNext.addEventListener('click', ()=>{ stopAll(); playMocap((mocapIdx+1)%MOCAP.length, false); });
btnPrev.addEventListener('click', ()=>{ stopAll(); playMocap((mocapIdx-1+MOCAP.length)%MOCAP.length, false); });
addEventListener('keydown', e=>{
  if (e.key===' '||e.key.toLowerCase()==='a'){ e.preventDefault(); stopAll(); playMocapSeq(); }
  else if (e.key==='ArrowRight') btnNext.click();
  else if (e.key==='ArrowLeft') btnPrev.click();
});

/* ============================================================ render loop */
let camSway = 0;
let paused = false;
function tick(){
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!paused){
    if (mocap){ updateMocap(dt); }
    else { stepTween(dt); updateShot(dt); }
    // twinkle crowd lights
    const positions = crowdGeo.attributes.position.array;
    const colors = crowdGeo.attributes.color.array;
    for (let i=0;i<crowdCount;i++){
      if (Math.random()<0.008){
        const bright = Math.random()<0.3 ? 0.9 : 0.1;
        colors[i*3]=bright; colors[i*3+1]=bright*0.9; colors[i*3+2]=bright*0.7;
      }
    }
    crowdGeo.attributes.color.needsUpdate = true;
  }
  // subtle cinematic camera sway
  camSway += dt;
  if (!camTween){
    camera.position.x += Math.sin(camSway*0.5)*0.0008;
  }
  updateCameraTween(dt);
  controls.update();
  vgPass.uniforms.time.value += dt;
  composer.render();
}
setReady();
tick();   // loading overlay is hidden by the model loader once the mesh is ready

// debug hook
window.GK = { startShot, playSequence, stopAll, POSES,
  get keeperPos(){ return keeper.position.toArray(); },
  get info(){ if(!model) return 'no model';
    const b = new THREE.Box3().setFromObject(model); const s = new THREE.Vector3(); b.getSize(s);
    const all=[]; model.traverse(o=>{ if(o.isBone) all.push(o.name); });
    return { size:s.toArray().map(v=>+v.toFixed(2)), scale:model.scale.x.toFixed(3), mappedBones:Object.keys(BONES), sampleBoneNames:all.slice(0,8) }; },
  snap:(name)=>snap(POSES[name]),
  seek:(i,t)=>{ paused=true; startShot(i,false); let acc=0; const dt=1/60;
    while(acc<t){ stepTween(dt); updateShot(dt); acc+=dt; } composer.render();
    return { keeperPos: keeper.position.toArray().map(v=>+v.toFixed(2)), ballPos: ball.position.toArray().map(v=>+v.toFixed(2)), ballVis: ball.visible }; },
  /* live-tune a pose: merge joint overrides into POSES[name], snap to it, render. ball at predicted hand. */
  tweak:(name, over)=>{ paused=true; Object.assign(POSES[name], over); const s=SAVES.find(x=>SHOOT_POSE[x.dive]===name);
    if(s){ const end=predictHand(POSES[name], s.target); ball.position.copy(end); ball.visible=true; }
    snap(POSES[name]); composer.render();
    return POSES[name]; },
  resume:()=>{ paused=false; },
  look:(p,t)=>{ camera.position.set(p[0],p[1],p[2]); controls.target.set(t[0],t[1],t[2]); camera.lookAt(t[0],t[1],t[2]); controls.update(); composer.render(); },
  nSaves:()=> MOCAP.length,
  clipReady:(i)=> !!CLIPS[MOCAP[i].clip],
  /* deterministically render save i at its contact moment (ball at the glove) */
  contactFrame:(i)=>{ paused=true; playMocap(i,false); const a=mocap; if(!a) return null;
    mixer.setTime(a.contactT); model.updateMatrixWorld(true); ball.position.copy(a.contact); ball.visible=true;
    composer.render(); return { clip:a.m.clip, shooter:a.m.shooter, contactT:+a.contactT.toFixed(2) }; } };

addEventListener('resize', ()=>{
  camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});
