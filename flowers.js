/* Gullar: har bir tur haqiqiy 3D yaproqlardan yasaladi va bir marta teksturaga (atlas) chiziladi.
   Ustunlar - gul turi, 2 qator - old tomondan va yonboshdan ko'rinishi. */
(function () {
  const { sin, cos, PI, pow, abs, max, sqrt } = Math;
  const D = PI / 180, GOLDEN = 137.508 * D;

  function rngFrom(seed) {
    return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];

  class Builder {
    constructor(seed) { this.r = rngFrom(seed); this.p = []; this.uv = []; this.a = []; this.b = []; this.c = []; this.k = []; this.i = []; }
    vert(x, y, z, u, v, col, kind) {
      this.p.push(x, y, z); this.uv.push(u, v);
      this.a.push(...col[0]); this.b.push(...col[1]); this.c.push(...col[2]); this.k.push(...kind);
    }
    /* a0,a1 - yaproqning asosi va uchidagi egilish burchagi; wrap - gul o'qi atrofida o'ralishi */
    petal(o) {
      const { az, len, w, r0 = .03, z0 = 0, a0 = 20, a1 = 0, cup = .2, ruffle = 0, peak = 1.6, round = .6, wrap = 0, col, ao = .5, spots = 0 } = o;
      const nu = o.nu || 12, nv = o.nv || 16, start = this.p.length / 3, rnd = this.r(), ph = this.r() * 9;
      let r = r0, z = z0;
      for (let j = 0; j <= nv; j++) {
        const v = 1 - pow(1 - j / nv, 1.9), dv = j ? v - (1 - pow(1 - (j - 1) / nv, 1.9)) : 0, ang = (a0 + (a1 - a0) * v) * D;
        r += cos(ang) * len * dv; z += sin(ang) * len * dv;
        const hw = w * (.1 * (1 - v) + pow(max(0, sin(PI * pow(v, peak))), round));
        for (let i = 0; i <= nu; i++) {
          const u = i / nu * 2 - 1, lat = u * hw;
          const n = cup * u * u * hw + ruffle * v * v * (sin(u * 6 + ph) + .5 * sin(u * 13 + ph * 2));
          const rr = r - sin(ang) * n, zz = z + cos(ang) * n;
          let x, y;
          if (wrap) { const t = az + lat / max(rr, .07) * wrap; x = cos(t) * rr; y = sin(t) * rr; }
          else { x = cos(az) * rr - sin(az) * lat; y = sin(az) * rr + cos(az) * lat; }
          this.vert(x, y, zz, u, v, col, [rnd, ao, spots]);
        }
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const q = start + j * (nu + 1) + i;
        this.i.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1);
      }
    }
    ball(x, y, z, s, col) {
      const g = new THREE.IcosahedronGeometry(s, 1), q = g.attributes.position, st = this.p.length / 3;
      for (let i = 0; i < q.count; i++) { this.vert(x + q.getX(i), y + q.getY(i), z + q.getZ(i), 0, .5 + q.getZ(i) / s * .5, col, [this.r(), .55, 0]); this.i.push(st + i); }
    }
    disc(n, rad, h, s, inner, outer) {
      for (let i = 0; i < n; i++) {
        const f = sqrt((i + .5) / n), t = i * GOLDEN, c = f < .55 ? inner : outer;
        this.ball(cos(t) * rad * f, sin(t) * rad * f, h * (1 - f * f) + .02, s, [c, c, c.map(x => Math.min(1, x * 1.25))]);
      }
    }
    geometry() {
      let m = 0; for (let i = 0; i < this.p.length; i += 3) m = max(m, Math.hypot(this.p[i], this.p[i + 1], this.p[i + 2]));
      const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
      g.setAttribute('position', f(this.p.map(x => x * .475 / m), 3)); g.setAttribute('uv', f(this.uv, 2));
      g.setAttribute('cA', f(this.a, 3)); g.setAttribute('cB', f(this.b, 3)); g.setAttribute('cC', f(this.c, 3)); g.setAttribute('kind', f(this.k, 3));
      g.setIndex(this.i); g.computeVertexNormals(); return g;
    }
  }
  const pal = (...h) => h.map(hex);

  function rose(b, col) {
    for (let i = 0; i < 38; i++) {
      const f = i / 37, j = () => b.r() - .5;
      b.petal({ az: i * GOLDEN + j() * .3, len: .30 + .30 * f + j() * .04, w: .17 + .20 * f, r0: .02 + .15 * f, z0: .16 * (1 - f),
        a0: 88 - 42 * f, a1: 104 - 118 * pow(f, .8) + j() * 14, cup: -.10 * f, ruffle: .014 + .016 * f, peak: 2.1, round: .5, wrap: 1, col, ao: .16, nu: 16, nv: 16 });
    }
  }
  const SPECIES = {
    daisy(b) {
      const col = pal(0xb9a8c4, 0xf4e8ea, 0xfff6f0);
      for (let l = 0; l < 2; l++) for (let i = 0; i < 17; i++)
        b.petal({ az: (i + l * .5) / 17 * 2 * PI + (b.r() - .5) * .08, len: .40 - l * .05, w: .058, r0: .09, z0: l * .025, a0: 16 + l * 8, a1: -12 + b.r() * 16, cup: .5, peak: 1.5, round: .45, col, ao: .6, nu: 6 });
      b.disc(130, .125, .06, .014, hex(0xd98a10), hex(0xffcf2e));
    },
    rosePink: b => rose(b, pal(0x5a0424, 0xd8184f, 0xff7aa2)),
    rosePeach: b => rose(b, pal(0xa03c08, 0xf58a30, 0xffc987)),
    lily(b) {
      const col = pal(0xffe9a8, 0xf2609c, 0xffd3e2);
      for (let i = 0; i < 6; i++) b.petal({ az: i / 6 * 2 * PI, len: .62, w: i % 2 ? .15 : .115, r0: .03, z0: i % 2 ? .02 : 0, a0: 58, a1: -48, cup: .35, ruffle: .014, peak: 1.15, round: .75, col, ao: .55, spots: 1, nv: 18 });
      for (let i = 0; i < 6; i++) {
        const t = (i + .5) / 6 * 2 * PI, g = pal(0xd8e8a0, 0xf4f3c4, 0xffffff);
        b.petal({ az: t, len: .36, w: .008, a0: 74, a1: 42, col: g, ao: .8, nu: 2, peak: 1, round: .2 });
        for (let k = 0; k < 4; k++) b.ball(cos(t) * .2 + (k - 1.5) * .012 * -sin(t), sin(t) * .2 + (k - 1.5) * .012 * cos(t), .315, .013, pal(0xa8480f, 0xe0701a, 0xffa040));
      }
    },
    cosmos(b) {
      const col = pal(0x3d0a78, 0x9a35e0, 0xdca0ff);
      for (let i = 0; i < 8; i++) b.petal({ az: i / 8 * 2 * PI + (b.r() - .5) * .1, len: .42, w: .165, r0: .05, z0: (i % 2) * .02, a0: 24, a1: -6 + b.r() * 12, cup: .22, ruffle: .016, peak: 2.3, round: .5, col, ao: .5, nu: 12 });
      b.disc(80, .085, .05, .013, hex(0xf09a10), hex(0xffdc3c));
    },
    blue(b) {
      const col = pal(0xf4f0ff, 0x3f6cf2, 0x9cc4ff);
      for (let i = 0; i < 5; i++) b.petal({ az: i / 5 * 2 * PI, len: .40, w: .235, r0: .03, z0: (i % 2) * .02, a0: 20, a1: -8, cup: .16, ruffle: .012, peak: 1.8, round: .5, col, ao: .8, nu: 12 });
      b.disc(26, .05, .035, .013, hex(0xffb81c), hex(0xffe25a));
    },
    breath(b) {
      const col = pal(0xb4c49c, 0xeee6ee, 0xf8f0f4), green = pal(0x24401f, 0x4d7a3c, 0x7aa860);
      for (let i = 0; i < 46; i++) {
        const f = sqrt((i + .5) / 46), t = i * GOLDEN + b.r() * .5, cx = cos(t) * f * .42, cy = sin(t) * f * .42, cz = .2 * (1 - f * f) + b.r() * .1;
        b.petal({ az: t, len: f * .45, w: .004, z0: -.12, a0: 60 - 50 * f, a1: 20, col: green, ao: .7, nu: 1, nv: 6, round: .1 });
        const tmp = new Builder(i + 5), s = .055 + b.r() * .02, st = b.p.length / 3;
        for (let l = 0; l < 2; l++) for (let k = 0; k < 6; k++) tmp.petal({ az: (k + l * .5) / 6 * 2 * PI, len: 1 - l * .35, w: .42, r0: .02, a0: 24 + l * 30, a1: l * 30, col, ao: .55, nu: 4, nv: 6 });
        const tx = (b.r() - .5) * .9, ty = (b.r() - .5) * .9;
        for (let k = 0; k < tmp.p.length; k += 3) b.p.push(cx + tmp.p[k] * s, cy + tmp.p[k + 1] * s, cz + (tmp.p[k + 2] + tmp.p[k] * tx + tmp.p[k + 1] * ty) * s);
        for (const n of ['uv', 'a', 'b', 'c', 'k']) b[n].push(...tmp[n]);
        for (const q of tmp.i) b.i.push(q + st);
      }
    },
    peony(b) {
      const col = pal(0xb83a78, 0xf59cc0, 0xffd6e2);
      for (let i = 0; i < 64; i++) {
        const f = i / 63, j = b.r() - .5;
        b.petal({ az: i * GOLDEN + j * .5, len: .24 + .26 * f + j * .06, w: .10 + .12 * f, r0: .02 + .06 * f, z0: .14 * (1 - f), a0: 86 - 58 * f, a1: 70 - 84 * f + j * 40, cup: .3, ruffle: .03, peak: 2.2, round: .45, col, ao: .35 });
      }
    },
  };

  const material = () => new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec3 cA, cB, cC, kind; varying vec3 vA, vB, vC, vK, vN; varying vec2 vUv; varying float vZ;
      void main(){ vA=cA; vB=cB; vC=cC; vK=kind; vUv=uv; vN=normalMatrix*normal; vZ=position.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      varying vec3 vA, vB, vC, vK, vN; varying vec2 vUv; varying float vZ;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec3 N=normalize(vN); if(N.z<0.) N=-N;
        float u=vUv.x, v=vUv.y;
        vec3 c=mix(vA,vB,smoothstep(0.,.42,v)); c=mix(c,vC,smoothstep(.5,1.,v)*.75);
        float fan=u*(1.-.35*v);
        float vein=n(vec2(fan*24.+vK.x*40.,v*2.5))*.6+n(vec2(fan*55.+vK.x*90.,v*4.))*.4;
        c*=.80+.34*vein;
        c*=1.-.16*exp(-u*u*90.)*(1.-v);
        float edge=max(smoothstep(.80,1.,abs(u)),smoothstep(.90,1.,v))*step(.001,abs(u));
        c=mix(c,min(vC*1.15+.08,vec3(1.)),edge*.6);
        if(vK.z>.5){ vec2 g=vec2(u*7.,v*16.); vec2 id=floor(g); float d=length(fract(g)-.5-.3*(vec2(h(id),h(id+7.))-.5));
          c=mix(c,vec3(.55,.05,.22),(1.-smoothstep(.13,.24,d))*step(.45,h(id+3.))*smoothstep(.62,.3,v)*smoothstep(.08,.2,v)); }
        float key=dot(N,normalize(vec3(-.45,.65,.62)))*.5+.5, fill=dot(N,normalize(vec3(.7,-.3,.5)))*.5+.5;
        float sheen=pow(max(dot(N,normalize(vec3(-.3,.45,.9))),0.),22.);
        c*=(.20+.74*key*key+.14*fill)*mix(vK.y,1.,smoothstep(.0,.65,v));
        c*=.80+.34*smoothstep(-.15,.3,vZ);
        c+=vC*(pow(1.-N.z,2.5)*.22+sheen*.10);
        gl_FragColor=vec4(c,1.);
      }`,
  });

  const NAMES = Object.keys(SPECIES);

  function bakeFlowers(renderer, cell) {
    const rt = new THREE.WebGLRenderTarget(cell * NAMES.length, cell * 2, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    rt.texture.anisotropy = 4;
    const cam = new THREE.OrthographicCamera(-.5, .5, .5, -.5, -2, 2), mat = material();
    const old = renderer.getClearColor(new THREE.Color()), oldA = renderer.getClearAlpha();
    renderer.setClearColor(0, 0);
    const scene = new THREE.Scene();
    // barcha kataklar bitta chizishda: har bir gul o'z katagiga suriladi
    cam.right = NAMES.length - .5; cam.bottom = -1.5; cam.updateProjectionMatrix();
    NAMES.forEach((name, i) => {
      const b = new Builder(i * 97 + 11); SPECIES[name](b); const g = b.geometry();
      [.12, .86].forEach((tilt, row) => { const m = new THREE.Mesh(g, mat); m.position.set(i, -row, 0); m.rotation.x = -tilt; scene.add(m); });
    });
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
    renderer.setClearColor(old, oldA);
    scene.children.forEach(m => m.geometry.dispose()); mat.dispose();
    return rt.texture;
  }

  /* Kapalakning o'ng qanoti (chap tomoni ko'zgu qilinadi). Oq-kulrang, rangi keyin beriladi. */
  function wingTexture() {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
    const fore = new Path2D('M14 262 C60 170 190 44 372 26 C452 18 498 40 494 78 C488 142 440 190 420 236 C404 272 330 288 230 286 C140 284 60 282 14 262Z');
    const hind = new Path2D('M14 268 C90 276 250 276 338 300 C398 318 404 366 376 398 C356 422 340 420 330 442 C322 470 316 500 296 496 C276 490 276 456 252 446 C180 430 60 360 14 268Z');
    for (const [p, cx, cy, r] of [[hind, 60, 280, 400], [fore, 60, 250, 480]]) {
      const g = x.createRadialGradient(cx, cy, 10, cx, cy, r);
      g.addColorStop(0, '#f4f4f4'); g.addColorStop(.35, '#b8b8b8'); g.addColorStop(.75, '#7c7c7c'); g.addColorStop(1, '#4a4a4a');
      x.fillStyle = g; x.fill(p);
      x.save(); x.clip(p); x.lineCap = 'round';
      const down = p === hind;
      for (let i = 0; i < 9; i++) {
        const t = i / 8, ex = down ? 400 - 260 * t : 500 - 110 * t, ey = down ? 300 + 210 * t : 20 + 270 * t;
        x.beginPath(); x.moveTo(20, 264); x.quadraticCurveTo(down ? 190 : 210, down ? 285 + 60 * t : 120 + 160 * t, ex, ey);
        x.strokeStyle = 'rgba(20,20,20,.55)'; x.lineWidth = 5; x.stroke();
        x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 1.6; x.stroke();
      }
      x.strokeStyle = 'rgba(25,25,25,.75)'; x.lineWidth = 40; x.stroke(p);
      x.fillStyle = '#fff';
      for (let i = 0; i < 8; i++) { const t = i / 7; x.beginPath(); x.arc(down ? 384 - 120 * t : 478 - 62 * t, down ? 330 + 110 * t : 62 + 180 * t, 6.5, 0, 7); x.fill(); }
      x.restore();
      x.strokeStyle = '#fff'; x.lineWidth = 5; x.stroke(p);
    }
    x.fillStyle = '#3a3a3a'; x.beginPath(); x.ellipse(0, 272, 17, 92, 0, 0, 7); x.fill();
    x.strokeStyle = '#ddd'; x.lineWidth = 4; x.beginPath(); x.moveTo(4, 190); x.quadraticCurveTo(20, 130, 62, 96); x.stroke();
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  }

  window.Garden = { bakeFlowers, wingTexture, rngFrom, FLOWERS: NAMES };
})();
