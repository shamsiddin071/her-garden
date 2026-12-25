(function () {
  /* ───── Sozlamalar ───── */
  const CONFIG = {
    flowers: 2500,        // yurak ichidagi yirik gullar
    border: 1300,         // oq moychechakli hoshiya
    outside: 650,         // yurak tashqarisidagi gullar
    butterflies: 620,
    stars: 4000,
    lift: 12.6,           // musiqadagi kuchli joy (drop): gullar ko'tariladi
    finale: 26.4,         // yakuniy matn chiqadigan soniya
    beats: [2.4, 5.2, 8.0],   // bog' bo'ylab yorug'lik to'lqini
  };
  const P = window.PORTRAIT;
  const FACE = { h: 13.4, y: 10.2, z: -1 }; FACE.w = FACE.h * P.aspect;

  const root = document.documentElement, canvas = document.getElementById('scene');
  const fail = e => { console.error(e); document.getElementById('error').hidden = false; };
  THREE.ColorManagement.enabled = false;      // ranglar to'g'ridan-to'g'ri ekran fazosida
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { return fail(e); }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const small = Math.min(innerWidth, innerHeight) < 600;
  let ratio = Math.min(devicePixelRatio, small ? 2 : 1.75);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .08, 400);
  const rand = Garden.rngFrom(20261225), rr = (a, b) => a + (b - a) * rand(), pick = a => a[Math.floor(rand() * a.length)];
  const U = {
    uT: { value: 0 }, uBeats: { value: new THREE.Vector4(...CONFIG.beats, CONFIG.lift) }, uLift: { value: CONFIG.lift },
    uDim: { value: 1 }, uFog: { value: 0 }, uPointer: { value: new THREE.Vector4(0, 0, 0, 0) },
    uAtlas: { value: Garden.bakeFlowers(renderer, small ? 256 : 512) }, uWing: { value: Garden.wingTexture() },
    uFace: { value: new THREE.Vector4(FACE.w, FACE.h, FACE.y, FACE.z) }, uPx: { value: 1 }, uCut: { value: .02 }, uPulse: { value: 0 },
  };
  const COLS = Garden.FLOWERS.length, id = n => Garden.FLOWERS.indexOf(n);

  /* ───── Shaderlarning umumiy qismi ───── */
  const COMMON = `
    uniform float uT, uLift, uDim, uFog, uCut, uPulse; uniform vec4 uBeats, uFace, uPointer;
    float hash(float n){ return fract(sin(n*91.345)*47453.5453); }
    float flicker(float t){ return .5+.5*sin(t)*sin(t*.37+1.7); }
    float ripple(vec2 xz){ float d=length(xz), s=0.;
      for(int i=0;i<4;i++){ float a=uT-uBeats[i]; if(a>0.) s+=exp(-pow(d-a*9.,2.)*.55)*exp(-a*.9); } return s; }
    vec3 fogged(vec3 c,float dist){ return mix(c, vec3(.075,.04,.15), (1.-exp(-dist*dist*.0011))*uFog); }`;
  const FLOWER_FRAG = `
    uniform sampler2D uAtlas; varying vec2 vUv; varying float vCell, vTop, vTintMode, vDist; varying vec3 vTint; ${COMMON}
    vec4 cell(float row){ return texture2D(uAtlas, vec2((vCell+vUv.x)/${COLS}., (vUv.y+1.-row)*.5)); }
    void main(){
      vec4 t=mix(cell(1.),cell(0.),vTop);
      float a=clamp((t.a-.5)/max(fwidth(t.a),.0001)+.5,0.,1.); if(a<uCut) discard;
      vec3 c=t.rgb/max(t.a,.001);
      c=pow(c,vec3(1.3)); c*=mix(mix(.30,.92,smoothstep(.12,.72,vUv.y)),1.32,vTop); float l=dot(c,vec3(.35,.45,.2)); c=max(mix(vec3(l),c,1.18),0.);
      c=mix(c*vTint, vTint*(.66+.42*l), vTintMode);
      gl_FragColor=vec4(fogged(c,vDist),a);
    }`;
  const QUAD_OUT = `
      vec4 mv=viewMatrix*vec4(c,1.); vDist=-mv.z;
      size*=smoothstep(.35,1.3,vDist);
      float cr=cos(roll), sr=sin(roll); mv.xy+=mat2(cr,sr,-sr,cr)*position.xy*size;
      vUv=uv; gl_Position=projectionMatrix*mv;`;
  const flowerMat = vertexShader => new THREE.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader: FLOWER_FRAG, alphaToCoverage: true });

  function instanced(geo, count, attrs, mat) {
    const g = new THREE.InstancedBufferGeometry(); g.index = geo.index;
    for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(attrs[k], attrs[k].length / count));
    g.instanceCount = count; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m); return m;
  }
  const quad = new THREE.PlaneGeometry(1, 1);

  /* ───── Yurak shakli ───── */
  const HS = .62, heart = t => [HS * 16 * Math.sin(t) ** 3, -HS * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))];
  const line = Array.from({ length: 721 }, (_, i) => heart(i / 720 * Math.PI * 2));
  const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const onLine = f => { const s = f * cum[720]; let i = 1; while (cum[i] < s) i++; const k = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * k, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * k]; };
  function inside(x, z) { let r = false; for (let i = 0, j = 719; i < 720; j = i++) { const [a, b] = line[i], [c, d] = line[j];
    if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) r = !r; } return r; }
  function inHeart(k = 1) { for (;;) { const x = rr(-10, 10), z = rr(-8, 11); if (inside(x / k, z / k)) return [x, z]; } }
  function outHeart() { for (;;) { const a = rr(0, 6.283), d = 8 + 26 * rand() ** 1.4, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!inside(x / 1.12, z / 1.12)) return [x, z]; } }

  /* ───── Yirik gullar ───── */
  const HUES = [[1, 1, 1], [1.08, .92, 1], [.94, 1, 1.08], [1.05, 1.02, .88], [.9, .86, 1.1]];
  const list = [];
  const kinds = ['rosePink', 'rosePink', 'rosePeach', 'lily', 'lily', 'cosmos', 'cosmos', 'cosmos', 'blue', 'blue', 'breath', 'peony', 'daisy'];
  const sizes = { rosePink: 1, rosePeach: 1.12, lily: 1.2, cosmos: .95, blue: .82, breath: .95, peony: 1.12, daisy: .85 };
  const flower = (x, z, n, k = 1) => { const s = sizes[n] * rr(.62, 1.05) * k; list.push([x, rr(.32, 1.02), z, s, id(n), rand(), pick(HUES)]); };
  for (let i = 0; i < CONFIG.flowers; i++) flower(...inHeart(.95), pick(kinds));
  for (let i = 0; i < CONFIG.border; i++) { const [x, z] = onLine((i + rand()) / CONFIG.border), a = rr(0, 6.283), d = .62 * Math.sqrt(rand());
    list.push([x + Math.cos(a) * d, rr(.55, 1.05), z + Math.sin(a) * d, rr(.62, .92), id('daisy'), rand(), [1, .97, .97]]); }
  for (let i = 0; i < CONFIG.outside; i++) flower(...outHeart(), pick(kinds), .9);
  const N = list.length;
  instanced(quad, N, {
    aPos: new Float32Array(list.flatMap(f => f.slice(0, 4))), aInfo: new Float32Array(list.flatMap(f => [f[4], f[5]])), aTint: new Float32Array(list.flatMap(f => f[6])),
  }, flowerMat(`
    attribute vec4 aPos; attribute vec2 aInfo; attribute vec3 aTint;
    varying vec2 vUv; varying float vCell, vTop, vTintMode, vDist; varying vec3 vTint; ${COMMON}
    void main(){
      float s=aInfo.y, size=aPos.w; vec3 c=aPos.xyz;
      float rp=ripple(c.xz);
      c.x+=sin(uT*1.1+c.x*.5+s*3.)*.06*c.y; c.z+=cos(uT*.9+c.z*.6+s*5.)*.05*c.y; c.y+=rp*.22;
      float roll=(s-.5)*1.1+sin(uT*1.3+s*30.)*.05;
      vTop=smoothstep(.42,.74,normalize(cameraPosition-c).y+(hash(s)-.5)*.16);
      vCell=aInfo.x; vTintMode=0.;
      vTint=aTint*(.70+.36*flicker(uT*(1.6+s*3.)+s*60.))*(.30+.72*c.y)*(1.+rp*.28+uPulse*.20)*uDim*1.03;
      ${QUAD_OUT}
    }`));

  /* ───── Portret gullari: avval bog'da mayda gul, keyin qiz qiyofasi ───── */
  const n = P.count, bytes = Uint8Array.from(atob(P.data), c => c.charCodeAt(0)), dv = new DataView(bytes.buffer);
  const aG = new Float32Array(n * 4), aF = new Float32Array(n * 4), aC = new Float32Array(n * 3), aH = new Float32Array(n * 3), aI = new Float32Array(n * 2);
  const wild = [0xff5f9e, 0xffa24d, 0xb36bff, 0x6d8dff, 0xffd0e0, 0xffffff, 0xe83a6c, 0xffd35c].map(h => new THREE.Color(h));
  const tiny = ['blue', 'rosePink', 'rosePink', 'cosmos', 'peony', 'rosePeach', 'daisy'].map(id);
  for (let i = 0; i < n; i++) {
    const o = i * 8, [x, z] = inHeart(.97), sp = dv.getUint8(o + 7) / 20, w = pick(wild);
    aG.set([x, rr(.1, .5), z, rr(.2, .38)], i * 4);
    aF.set([(dv.getUint16(o, true) / 65535 - .5) * FACE.w, (.5 - dv.getUint16(o + 2, true) / 65535) * FACE.h, rr(-.12, .12), sp / P.width * FACE.w * (sp < 5 ? 2.3 : 1.8)], i * 4);
    aC.set([bytes[o + 4] / 255, bytes[o + 5] / 255, bytes[o + 6] / 255], i * 3); aH.set([w.r, w.g, w.b], i * 3); aI.set([pick(tiny), rand()], i * 2);
  }
  instanced(quad, n, { aG, aF, aC, aH, aI }, flowerMat(`
    attribute vec4 aG, aF; attribute vec3 aC, aH; attribute vec2 aI;
    varying vec2 vUv; varying float vCell, vTop, vTintMode, vDist; varying vec3 vTint; ${COMMON}
    void main(){
      float s=aI.y, k=hash(s+3.);
      // yuz yuqoridan pastga yig'iladi
      float delay=k*2.3+(.5-aF.y/uFace.y)*2.;
      float e=clamp((uT-uLift-delay)/5.1,0.,1.), q=e*e*e*(e*(e*6.-15.)+10.);
      vec3 to=vec3(aF.x,uFace.z+aF.y,uFace.w+aF.z);
      float ax=0., rg=length(aG.xz), ag=atan(aG.z,aG.x);
      float rp=length(to.xz), ap=atan(to.z,to.x); if(ap>ag) ap-=6.28318;
      float ang=mix(ag,ap-6.28318*(k>.5?1.:0.),q), rad=mix(rg,rp,q)+sin(3.14159*q)*(1.5+3.5*k);
      vec3 c=vec3(cos(ang)*rad, mix(aG.y,to.y,q)+sin(3.14159*q)*1.4*(k-.3), sin(ang)*rad);
      float set=smoothstep(.93,1.,e);
      // portret shabada kabi tebranadi, sichqoncha/barmoq tekkanda to'lqin yuradi
      c.z+=set*(sin(aF.x*.75+uT*1.1)*.13+sin(aF.y*.9-uT*.8)*.10);
      vec2 d=c.xy-uPointer.xy; float f=exp(-dot(d,d)*.45)*uPointer.z*set, wv=sin(length(d)*3.6-uT*4.5);
      c.xy+=normalize(d+1e-4)*f*wv*.045; c.z+=f*(.35+wv*.3);
      float g=1.-smoothstep(0.,.15,q), rip=ripple(c.xz)*g;
      float size=mix(aG.w,aF.w,smoothstep(.25,.95,q))*(1.+sin(3.14159*q)*.7);
      float roll=s*6.283+sin(uT*.9+s*40.)*.2+q*5.;
      vTop=mix(smoothstep(.42,.74,normalize(cameraPosition-c).y),1.,smoothstep(0.,.2,q));
      vCell=aI.x; vTintMode=smoothstep(.55,.92,q);
      float glow=.66+.36*flicker(uT*(2.+s*4.)+s*70.);
      vec3 gc=mix(vec3(1.),aH,.25)*glow*mix((.62+rip*.7)*uDim,1.15,smoothstep(0.,.3,q)), fc=aC*(1.0+.14*flicker(uT*(1.+s*2.)+s*70.)+f*wv*.16+uPulse*.10);
      vTint=mix(gc,fc,smoothstep(.55,.92,q));
      ${QUAD_OUT} vDist*=1.-smoothstep(0.,.3,q);
    }`));

  /* ───── Poya va barglar ───── */
  const blade = new THREE.BufferGeometry();
  { const p = [], ix = []; for (let j = 0; j <= 4; j++) { const v = j / 4; p.push(-1, v, 0, 1, v, 0); if (j < 4) { const q = j * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); blade.setIndex(ix); }
  const blades = [];
  for (const f of list) blades.push(f[0], f[2], f[1], rand() * .3);
  for (let i = 0; i < 9000; i++) { const [x, z] = i % 4 ? inHeart(1.06) : outHeart(); blades.push(x, z, rr(.2, .75), .4 + rand() * .6); }
  instanced(blade, blades.length / 4, { aB: new Float32Array(blades) }, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aB; varying float vV, vS, vD; ${COMMON}
      void main(){ float v=position.y, s=hash(aB.x*3.1+aB.y), leaf=step(.35,aB.w), a=s*6.283;
        float w=mix(.012,.075*aB.w*sin(3.14159*min(v*.9+.1,1.)),leaf);
        vec3 c=vec3(aB.x,v*aB.z,aB.y);
        c.xz+=vec2(cos(a),sin(a))*(position.x*w); c.xz+=vec2(-sin(a),cos(a))*v*v*.38*leaf;
        c.x+=sin(uT*1.1+aB.x*.5)*.06*v*aB.z; vec4 mv=viewMatrix*vec4(c,1.); vV=v; vS=s; vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying float vV, vS, vD; ${COMMON}
      void main(){ vec3 c=mix(vec3(.012,.03,.022),mix(vec3(.10,.27,.10),vec3(.16,.30,.17),vS),vV*vV); gl_FragColor=vec4(fogged(c*uDim,vD),1.); }` }));

  /* ───── Yer, osmon, oy ───── */
  const ground = new THREE.Mesh(new THREE.CircleGeometry(150, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vP; ${COMMON}
      void main(){ float d=length(vP.xz); vec3 c=mix(vec3(.035,.040,.035),vec3(.012,.016,.022),smoothstep(4.,26.,d));
        c=mix(c,vec3(.105,.055,.19),smoothstep(16.,95.,d)); gl_FragColor=vec4(c,1.); }` }));
  scene.add(ground);
  const MOON = new THREE.Vector3(24, 34, -92);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    uniforms: { ...U, uMoon: { value: MOON.clone().normalize() } },
    vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }`,
    fragmentShader: `varying vec3 vP; uniform vec3 uMoon;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 d=normalize(vP); float y=max(d.y,0.);
        vec3 c=mix(vec3(.105,.055,.19),vec3(.018,.018,.085),smoothstep(0.,.42,y));
        float cl=n(d.xy*5.+d.z*3.)*.6+n(d.xy*11.+4.)*.4; c+=vec3(.05,.02,.08)*smoothstep(.5,.9,cl)*(1.-y);
        float a=acos(clamp(dot(d,uMoon),-1.,1.)), R=.052;
        vec2 m=(d.xy-uMoon.xy)/R; float disc=1.-smoothstep(R*.96,R,a);
        float mar=n(m*1.7+3.)*.6+n(m*4.+9.)*.4;
        c+=vec3(.42,.40,.62)*exp(-a*9.)*.55+vec3(.9,.85,1.)*exp(-a*30.)*.35;
        c=mix(c,vec3(1.,.975,.93)*(.80+.28*mar),disc);
        gl_FragColor=vec4(c,1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);

  function points(count, make, vs, color) {
    const p = new Float32Array(count * 4); for (let i = 0; i < count; i++) p.set(make(), i * 4);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); g.setAttribute('aP', new THREE.BufferAttribute(p, 4));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aP; uniform float uPx; varying float vA; ${COMMON} void main(){ float s=aP.w; ${vs} }`,
      fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(${color},1.)*(vA*pow(max(0.,1.-d),1.8)); }` }));
    m.frustumCulled = false; scene.add(m);
  }
  points(CONFIG.stars, () => { const y = rand() ** .8, a = rr(0, 6.283), r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a), rand()]; },
    `gl_Position=projectionMatrix*viewMatrix*vec4(aP.xyz*180.+cameraPosition,1.); gl_PointSize=(1.6+4.2*pow(s,14.))*uPx; vA=(.25+.75*s*s)*(.55+.45*sin(uT*(.8+s*2.5)+s*90.));`, '.86,.88,1.');
  points(420, () => [rr(-13, 13), rr(.4, 13), rr(-11, 13), rand()],
    `vec3 c=aP.xyz+vec3(sin(uT*.4+s*50.),sin(uT*.6+s*90.)*.6,cos(uT*.35+s*70.))*.8; vec4 mv=viewMatrix*vec4(c,1.); gl_Position=projectionMatrix*mv;
     gl_PointSize=min(26.,(42.+30.*s)/max(-mv.z,1.))*uPx; vA=.7*pow(.5+.5*sin(uT*(1.+s)+s*80.),2.)*smoothstep(1.,3.,-mv.z);`, '1.,.80,.52');

  /* ───── Kapalaklar ───── */
  const wings = new THREE.BufferGeometry();
  { const p = [], uv = [], ix = []; [1, -1].forEach((s, k) => { const o = k * 4; p.push(0, -.5, 0, s, -.5, 0, s, .5, 0, 0, .5, 0); uv.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); });
    wings.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); wings.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wings.setIndex(ix); }
  const M = CONFIG.butterflies, bH = new Float32Array(M * 4), bE = new Float32Array(M * 4), bC = new Float32Array(M * 3);
  const bcol = [0xffc62e, 0xffc62e, 0xff4f9d, 0xff4f9d, 0xff86c0, 0x4f8dff, 0x39d6c0, 0xb070ff, 0xffffff].map(h => new THREE.Color(h));
  // qo'nish joylari: soch chetidagi yirik gullar
  const perch = []; for (let i = 0; i < n; i++) if (aF[i * 4 + 3] > .15 && aF[i * 4 + 1] > -4) perch.push(i);
  for (let i = 0; i < M; i++) {
    const [x, z] = rand() < .7 ? inHeart(1.05) : outHeart(), land = i < 16;
    bH.set([x, rr(1.1, 3.6) + (rand() < .2 ? rr(0, 4) : 0), z, rand()], i * 4);
    if (land) { const k = pick(perch); bE.set([aF[k * 4], FACE.y + aF[k * 4 + 1], FACE.z + .45, 1], i * 4); }
    else { const a = rr(0, 6.283), d = rr(6.4, 17); bE.set([Math.cos(a) * d, FACE.y + Math.sin(a) * d * .8, FACE.z + rr(-7, 3), 0], i * 4); if (bE[i * 4 + 1] < 1.4) bE[i * 4 + 1] = rr(1.4, 5); }
    const c = pick(land ? bcol.slice(2, 5) : bcol); bC.set([c.r, c.g, c.b], i * 3);
  }
  instanced(wings, M, { bH, bE, bC }, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: `attribute vec4 bH, bE; attribute vec3 bC; varying vec2 vUv; varying vec3 vC; varying float vD; ${COMMON}
      vec3 path(float t){ float s=bH.w, k=hash(s+1.);
        vec3 roam=bH.xyz+vec3(sin(t*(.35+.3*s)+s*40.)*1.5+sin(t*.9+s*9.)*.4, sin(t*(1.1+s)+s*20.)*.35, cos(t*(.3+.3*k)+k*40.)*1.5);
        float lt=t-uLift+.5-k*1.3, a=smoothstep(0.,2.2,lt), b=smoothstep(3.6+k*1.6,7.+k*1.6,lt);
        float an=s*6.283+max(lt,0.)*(1.5+k*.8), up=max(lt,0.);
        vec3 vort=vec3(cos(an)*(2.2+5.*s), 1.+up*(1.2+1.1*k)+sin(an*2.)*.4, sin(an)*(2.2+5.*s));
        vec3 end=bE.xyz; end+=(1.-bE.w)*vec3(sin(t*(.3+.2*s)+s*30.)*1.3, sin(t*(.6+.3*k)+k*50.)*.7, cos(t*.4+s*60.)*.8);
        end.z+=bE.w*(sin(bE.x*.75+t*1.1)*.13);
        return mix(mix(roam,vort,a),end,b); }
      void main(){ float s=bH.w; vec3 c=path(uT), v=path(uT+.06)-c;
        float rest=bE.w*smoothstep(6.5,8.5,uT-uLift);
        vec3 toCam=normalize(cameraPosition-c), f=normalize(mix(normalize(v+vec3(1e-4,.012,0.)),vec3((s-.5)*1.2,1.,0.),rest));
        vec3 up=normalize(mix(vec3(0.,1.,0.),toCam,.62+.3*rest)); vec3 r=normalize(cross(f,up)); up=cross(r,f);
        float fl=mix(sin(uT*(13.+6.*s)+s*50.)*.85+.25, sin(uT*1.6+s*50.)*.35+.45, rest);
        float size=(.20+.20*hash(s+2.))*(1.-.35*rest)*smoothstep(1.2,3.2,length(cameraPosition-c));
        vec3 w=(r*position.x*cos(fl)+up*abs(position.x)*sin(fl)+f*position.y*1.05)*size;
        vec4 mv=viewMatrix*vec4(c+w,1.); vD=-(viewMatrix*vec4(c,1.)).z;
        
        vUv=uv; vC=bC*(.95+.35*flicker(uT*3.+s*80.))*(.8+.4*sin(fl+1.)+uPulse*.35); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D uWing; varying vec2 vUv; varying vec3 vC; varying float vD; ${COMMON}
      void main(){ vec4 t=texture2D(uWing,vUv); float a=clamp((t.a-.45)/max(fwidth(t.a),.0001)+.5,0.,1.); if(a<uCut) discard;
        float l=dot(t.rgb/max(t.a,.01),vec3(.333)); vec3 c=pow(vC,vec3(1.5))*l*1.15+mix(vC,vec3(1.),.4)*smoothstep(.8,1.,l)*.4; gl_FragColor=vec4(c,a); }` }));

  /* ───── Kamera yo'li: tepadan spiral, gullar orasidan, so'ng umumiy ko'rinish ───── */
  let keys = [];
  function buildPath() {
    const A = camera.aspect, tan = Math.tan(25 * Math.PI / 180);
    const top = Math.max(25, 20.5 / (2 * tan * A)), far = Math.max(17.6 / (2 * tan), FACE.w * 1.1 / (2 * tan * A));
    const vis = 2 * tan * far, cy = FACE.y + FACE.h * .5 + vis * .035 - vis * .5;
    //       t     burchak r    balandlik  nishon x,y,z
    keys = [[0, 0, 2.2, top, 0, 0, .9],
      [2.2, 14, 2.6, top * .93, 0, 0, .7],
      [5.0, 190, 6.5, 8.5, 0, .2, .3],
      [7.6, 338, 8.6, 2.1, 0, .9, .6],
      [9.6, 364, 6.6, 1.55, .5, 1.5, -2],
      [12.3, 371, 4.4, 1.75, 1.5, 3.2, -6],
      [14.4, 366, 8.5, 3.4, .3, 6.2, -2],
      [18.4, 352, far * .84, cy * .92, 0, cy + .6, FACE.z],
      [23, 360, far + FACE.z, cy, 0, cy, FACE.z],
      [24, 360, far + FACE.z, cy, 0, cy, FACE.z]];
  }
  function sample(t) {
    const K = keys, L = K.length - 1; if (t >= K[L][0]) return K[L].slice(1);
    let i = 0; while (t >= K[i + 1][0]) i++;
    const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, u2 = u * u, u3 = u2 * u;
    const m = (j, c) => { // monoton egrilik: kamera orqaga "sakrab" ketmaydi
      if (j === 0 || j === L) return 0; const a = (K[j][c] - K[j - 1][c]) / (K[j][0] - K[j - 1][0]), b = (K[j + 1][c] - K[j][c]) / (K[j + 1][0] - K[j][0]);
      return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
    return [1, 2, 3, 4, 5, 6].map(c => (2 * u3 - 3 * u2 + 1) * K[i][c] + (u3 - 2 * u2 + u) * h * m(i, c) + (3 * u2 - 2 * u3) * K[i + 1][c] + (u3 - u2) * h * m(i + 1, c));
  }

  /* ───── Yorug'lik effekti (bloom) va yakuniy pardoz ───── */
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new THREE.EffectComposer(renderer, target);
  composer.addPass(new THREE.RenderPass(scene, camera));
  const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), .22, .5, .86); composer.addPass(bloom);
  const grade = new THREE.ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: U.uT },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uT; varying vec2 vUv;
      void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; vec2 p=vUv-.5;
        c=mix(c,1.-exp(-c*1.55),smoothstep(.55,1.3,max(c.r,max(c.g,c.b))));
        c*=1.-dot(p,p)*.75; c+=(fract(sin(dot(vUv*917.+uT,vec2(12.9898,78.233)))*43758.5453)-.5)*.018;
        gl_FragColor=vec4(c,1.); }` });
  composer.addPass(grade);

  function resize() {
    const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h);
    U.uPx.value = ratio; buildPath();
  }
  addEventListener('resize', resize); resize();

  /* ───── Sichqoncha / barmoq ───── */
  const ptr = { x: 0, y: 0, on: 0 }, look = { x: 0, y: 0 }, ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -FACE.z), hit = new THREE.Vector3();
  addEventListener('pointermove', e => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = 1 - e.clientY / innerHeight * 2; ptr.on = 1; });
  addEventListener('pointerdown', e => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = 1 - e.clientY / innerHeight * 2; ptr.on = 1; });
  const off = () => { ptr.on = 0; }; addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') off(); }); addEventListener('pointercancel', off); root.addEventListener('pointerleave', off);

  /* ───── Vaqt ───── */
  const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // manzil oxiriga #t=12 qo'shilsa, sahna o'sha soniyada to'xtab turadi (tekshirish uchun)
  let time = 0, wind = 0, playing = false, freeze = null;   // wind - "Boshlash" bosilguncha ham shabada to'xtamasin
  const readHash = () => { const m = /t=([\d.]+)/.exec(location.hash); freeze = m ? +m[1] : null; if (m) { time = freeze; wind = 0; root.classList.add('started'); } };
  addEventListener('hashchange', readHash); readHash();

  const music = document.getElementById('music');
  function start() {
    wind += time; time = 0; playing = true; root.classList.add('started');
    music.currentTime = 0; const p = music.play(); if (p) p.catch(e => console.warn('Musiqa ijro etilmadi:', e.message));
  }
  document.getElementById('begin').addEventListener('click', start);
  document.getElementById('replay').addEventListener('click', start);
  let resume = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { resume = !music.paused; music.pause(); } else if (resume) music.play().catch(() => {});
  });
  const pulseAt = t => { const d = PULSE.data, f = t * PULSE.fps, i = Math.floor(f), v = j => j < d.length ? parseInt(d[j], 36) / 35 : 0; return t <= 0 ? 0 : v(i) + (v(i + 1) - v(i)) * (f - i); };

  function draw(dt) {
    const pulse = pulseAt(time);
    U.uT.value = time + wind; U.uLift.value = CONFIG.lift + wind; U.uPulse.value = pulse;
    U.uBeats.value.set(...CONFIG.beats.map(b => b + wind), CONFIG.lift + wind);
    bloom.strength = .20 + .16 * pulse;
    U.uDim.value = 1 - .12 * smooth(CONFIG.lift + 1.5, CONFIG.lift + 6, time);
    U.uFog.value = smooth(5.5, 8, time) * (1 - .75 * smooth(CONFIG.lift + 1, CONFIG.lift + 6, time));
    const end = smooth(18.5, 22.5, time), [th, r, y, tx, ty, tz] = sample(time), a = th * Math.PI / 180;
    look.x += (ptr.x * ptr.on - look.x) * Math.min(1, dt * 2.5); look.y += (ptr.y * ptr.on - look.y) * Math.min(1, dt * 2.5);
    const sway = a + end * (look.x * .16 + Math.sin((time - 18.5) * .25) * .035);
    camera.position.set(Math.sin(sway) * r, y + end * look.y * 1.1, Math.cos(sway) * r); camera.lookAt(tx, ty, tz); camera.updateMatrixWorld();
    ray.setFromCamera(ptr, camera); const p = U.uPointer.value;
    if (ray.ray.intersectPlane(plane, hit)) { const k = Math.min(1, dt * 7); p.x += (hit.x - p.x) * k; p.y += (hit.y - p.y) * k; }
    p.z += (ptr.on * end - p.z) * Math.min(1, dt * 4);
    root.classList.toggle('finale', time >= CONFIG.finale);
    composer.render(dt); drawTitles(time, pulse);
  }

  function easier() {
    const a = composer.renderTarget1, b = composer.renderTarget2;
    if (a.samples) { a.samples = b.samples = 0; a.dispose(); b.dispose(); U.uCut.value = .5; }
    else if (ratio > .7) { ratio = Math.max(.7, ratio * .85); resize(); }
  }
  let last = performance.now(), slow = 0, frames = 0;
  function tick(now) {
    const raw = (now - last) / 1000, dt = Math.min(raw, .05); last = now;
    if (freeze === null && playing) {
      time += dt;                                  // tasvir musiqaga ergashadi
      if (!music.paused && !music.ended) { const gap = music.currentTime - time; time += Math.abs(gap) > .25 ? gap : gap * .12; }
    } else if (freeze === null) wind += dt;
    draw(dt);
    // sekin qurilmada avval chekka silliqlash o'chadi, keyin aniqlik pasayadi
    if (raw < .5) { slow += raw; if (++frames === 24) { if (slow / 24 > .024) easier(); slow = frames = 0; } }
    requestAnimationFrame(tick);
  }
  try { draw(.016); } catch (e) { return fail(e); }
  root.classList.add('ready'); requestAnimationFrame(t => { last = t; tick(t); });
})();
