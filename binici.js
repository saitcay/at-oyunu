// Binicinin gözünden 3B görünüm. Haritayı ve oyun durumunu oyun.js'ten alır.
// Görünüm yumuşak anime: ışık geçişi yumuşak, renkler fırça lekeli, kenar çizgileri çok hafiftir; bulut gölgeleri ve rüzgâr ortak bir gürültü dokusundan gelir.
// Eksenler: X doğu, Y yukarı, Z güney. At ve binici E katı büyük çizilir; böylece sıkıştırılmış yolculuk hızı doğal görünür.
globalThis.BINICI = function (A) {
  const T = THREE, { V, yuk, orman, zemin, ev, EH, camiler, parcaCiz, agaclar, rotaNokta, kis, kar, rast } = A, E = 2.5, TAU = Math.PI * 2;
  const mob = Math.min(innerWidth, innerHeight) < 600, sakin = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const r = new T.WebGLRenderer({ canvas: A.tuval, antialias: !mob, powerPreference: 'high-performance' });
  const sahne = new T.Scene(), kam = new T.PerspectiveCamera(68, 1, .4, 16000); sahne.add(kam); sahne.fog = new T.Fog(0xffffff, 260, 8800);
  const hemi = new T.HemisphereLight(0xffffff, 0x8f97d6, .75), gunes = new T.DirectionalLight(0xffffff, .5); sahne.add(hemi, gunes, gunes.target);
  if (!mob) { r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; gunes.castShadow = true; const s = gunes.shadow; s.mapSize.set(2048, 2048); Object.assign(s.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 20, far: 900 }); s.bias = -.0006; s.normalBias = .4; }
  const kad = new T.DataTexture(new Uint8Array(Array.from({ length: 64 }, (_, i) => { const t = kis((i / 63 - .4) / .36, 0, 1), v = 128 + 127 * t * t * (3 - 2 * t); return [v, v, v, 255]; }).flat()), 64, 1, T.RGBAFormat); kad.minFilter = kad.magFilter = T.LinearFilter; kad.needsUpdate = true;
  // Döşenebilir gürültü. r: iri leke, g: ince fırça izi
  const gurT = (() => { const B = 256, d = new Uint8Array(B * B * 4), kat = (x, y, n, k) => { const u = x / B * n, v = y / B * n, i = Math.floor(u), j = Math.floor(v), s = (u - i) ** 2 * (3 - 2 * (u - i)), t = (v - j) ** 2 * (3 - 2 * (v - j)), q = (a, b) => rast((i + a) % n, (j + b) % n, k); return kar(kar(q(0, 0), q(1, 0), s), kar(q(0, 1), q(1, 1), s), t); };
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const n = (y * B + x) * 4, a = kat(x, y, 4, 201), b = kat(x, y, 8, 202), c = kat(x, y, 16, 203), e = kat(x, y, 32, 204), f = kat(x, y, 64, 205); d[n] = 255 * (a * .46 + b * .27 + c * .16 + e * .11); d[n + 1] = 255 * (c * .3 + e * .4 + f * .3); d[n + 3] = 255; }
    const t = new T.DataTexture(d, B, B, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
  const ortak = { gur: { value: gurT }, zaman: { value: 0 }, golgeB: { value: 1 } };
  const duzLam = o => new T.MeshToonMaterial({ gradientMap: kad, ...o }); // hareketli nesneler: fırça lekesi üzerlerinde kaymasın
  const BOYA_F = '#include <color_fragment>\nfloat fl=texture2D(gur,wp.xz*.017+wp.y*.023).r;diffuseColor.rgb*=mix(vec3(.9,.95,1.06),vec3(1.09,1.05,.93),smoothstep(.32,.68,fl));float bg=smoothstep(.5,.6,texture2D(gur,wp.xz*.00021+zaman*vec2(.0011,.0005)).r);diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.82,.95),bg*golgeB);\n';
  // ek.v: köşe kodu, ek.r: renk kodu, ek.n: normalden sonra çalışan kod
  function boya(m, ad, ek = {}) {
    m.onBeforeCompile = s => { Object.assign(s.uniforms, ortak, ek.u); s.vertexShader = 'uniform float zaman;varying vec3 wp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (ek.v || '')).replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nwp=(modelMatrix*wq).xyz;');
      s.fragmentShader = 'uniform sampler2D gur;uniform float zaman,golgeB;varying vec3 wp;\n' + (ek.b || '') + s.fragmentShader.replace('#include <color_fragment>', BOYA_F + (ek.r || '')).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (ek.n || '')); };
    m.customProgramCacheKey = () => 'boya-' + ad; return m;
  }
  const lam = o => boya(duzLam(o), 'duz');

  // ---------- Gök ----------
  const gok = new T.Mesh(new T.SphereGeometry(14000, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { ust: { value: new T.Color() }, alt: { value: new T.Color() }, isik: { value: new T.Color() }, gunD: { value: new T.Vector3(0, 1, 0) }, yildiz: { value: 0 }, ...ortak }, vertexShader: 'varying vec3 y;void main(){y=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `
uniform vec3 ust,alt,isik,gunD;uniform sampler2D gur;uniform float zaman,yildiz;varying vec3 y;
void main(){vec3 d=normalize(y);float h=max(d.y,0.);vec2 k=d.xz/(h+.28);
float a=texture2D(gur,k*.16+zaman*.0006).r,b=texture2D(gur,k*vec2(.1,.3)+vec2(.37,.11)+zaman*.0009).r,f=texture2D(gur,k*.9).g; // sulu boya yıkaması ve tüy bulutlar
vec3 c=mix(alt,ust,pow(clamp(h*1.55+(a-.5)*.3*smoothstep(0.,.2,h),0.,1.),.62));
c=mix(c,mix(alt,isik,.6),smoothstep(.47,.74,b+(f-.5)*.12)*.6*smoothstep(.03,.25,h));
c+=isik*vec3(.3,.2,.1)*pow(max(dot(d,gunD),0.),9.);
vec2 yk=d.xz/(h+.5)*46.,yi=floor(yk);float yr=fract(sin(dot(yi,vec2(12.9898,78.233)))*43758.5453);c+=yildiz*step(.93,yr)*(1.-smoothstep(.03,.05+yr*.07,length(fract(yk)-.5)))*(.6+.4*sin(zaman*1.5+yr*900.))*smoothstep(.05,.3,h)*vec3(.95,.93,.8);
gl_FragColor=vec4(c*(.985+.03*f),1.);}` })); gok.renderOrder = -3; sahne.add(gok);
  const benek = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return new T.CanvasTexture(c); };
  const parla = new T.Sprite(new T.SpriteMaterial({ fog: false, depthWrite: false, blending: T.AdditiveBlending, map: benek(128, 128, g => { const d = g.createRadialGradient(64, 64, 4, 64, 64, 64); d.addColorStop(0, '#fff'); d.addColorStop(.13, '#fff4d0'); d.addColorStop(.22, '#ffdf9a55'); d.addColorStop(1, '#ffdf9a00'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); }) })); parla.scale.set(3600, 3600, 1); parla.renderOrder = -2; sahne.add(parla);
  // Kabarık bulut: üst üste binen yumuşak fırça topları, altı dağılır
  const bulutM = [0, 1, 2, 3].map(n => new T.SpriteMaterial({ fog: false, depthWrite: false, transparent: true, map: benek(512, 320, g => { const top = (x, y, R, r, a) => { const d = g.createRadialGradient(x, y, R * .25, x, y, R); d.addColorStop(0, `rgba(${r},${a})`); d.addColorStop(.62, `rgba(${r},${a * .82})`); d.addColorStop(1, `rgba(${r},0)`); g.fillStyle = d; g.fillRect(x - R, y - R, R * 2, R * 2); };
    const L = []; for (let i = 0; i < 70; i++) { const t = rast(i, n, 60), o = Math.sin(t * Math.PI), yk = o ** .8 * (120 + 70 * rast(n, 2, 64)) * (.75 + .25 * Math.sin(t * 13 + n * 2)); L.push([76 + t * 360, 246 - rast(i, n, 61) * yk, 16 + rast(i, n, 62) * 34 * (.45 + o * .7)]); }
    L.sort((a, b) => a[1] - b[1]); for (const [x, y, R] of L) top(x, y, R * 1.2, '186,203,238', .8); for (const [x, y, R] of L) top(x - R * .12, y - R * .22, R, '232,239,255', .75); for (const [x, y, R] of L) if (rast(x | 0, n, 65) < .75) top(x - R * .25, y - R * .42, R * .72, '255,255,255', .95);
    g.globalCompositeOperation = 'destination-out'; const d = g.createLinearGradient(0, 215, 0, 290); d.addColorStop(0, '#0000'); d.addColorStop(1, '#000'); g.fillStyle = d; g.fillRect(0, 215, 512, 105); }) }));
  const bulut = Array.from({ length: 22 }, (_, i) => { const s = new T.Sprite(bulutM[i % 4]), al = i % 2; s.a = i / 22 * TAU + rast(i, 1, 63) * .25; s.y = al ? 700 + rast(i, 2, 63) * 700 : 2300 + rast(i, 2, 63) * 2200; const b = (al ? 4200 : 2200) + rast(i, 3, 63) * 2200; s.scale.set(b, b * .62, 1); s.renderOrder = -1; sahne.add(s); return s; });
  // saat: [gök üstü, ufuk, ışık rengi, parlaklık]
  const GUN = [[0, 0x18225c, 0x4560a4, 0x9db2f4, .52], [5.5, 0x27357f, 0x8f86c8, 0xa9b4f0, .5], [7, 0x6aaee6, 0xffdcc2, 0xffe6cc, .94], [9, 0x4a9ce4, 0xd3edf4, 0xfffcf2, 1.02], [16.5, 0x559fe0, 0xe2f0ee, 0xfff6e2, 1.02], [18.5, 0x7079c4, 0xffb48e, 0xffd0a8, .95], [20, 0x3f4390, 0xd896b8, 0xc6ace2, .64], [21.5, 0x18225c, 0x4560a4, 0x9db2f4, .52], [24, 0x18225c, 0x4560a4, 0x9db2f4, .52]].map(g => [g[0], ...g.slice(1, 4).map(c => new T.Color(c)), g[4]]);
  function isikKur(s) {
    s %= 24; let i = 0; while (GUN[i + 1][0] <= s) i++; const a = GUN[i], b = GUN[i + 1], t = (s - a[0]) / (b[0] - a[0]);
    gok.material.uniforms.ust.value.lerpColors(a[1], b[1], t); gok.material.uniforms.alt.value.lerpColors(a[2], b[2], t); sahne.fog.color.copy(gok.material.uniforms.alt.value);
    const p = kar(a[4], b[4], t); hemi.color.lerpColors(a[3], b[3], t); hemi.intensity = .6 * p; gunes.color.copy(hemi.color); gunes.intensity = .42 * p; bulutM.forEach(m => m.color.copy(hemi.color).multiplyScalar(kis(p + .1, 0, 1)));
    const g = (s - 6) / 13.5 * Math.PI, y = Math.sin(g), d = [Math.cos(g), Math.max(.06, y * .9), .45]; gok.material.uniforms.isik.value.copy(hemi.color).multiplyScalar(kis(p, .3, 1)); gok.material.uniforms.gunD.value.set(...d).normalize(); if (s < 5.8 || s > 19.8) gok.material.uniforms.gunD.value.set(0, -1, 0); ortak.golgeB.value = kis((p - .54) * 2.2, 0, 1); parla.visible = s > 5.8 && s < 19.8; parla.position.set(...d).normalize().multiplyScalar(12000).add(kam.position); const k = gunes.target.position.copy(at.position); k.set(Math.round(k.x / 8) * 8, Math.round(k.y / 8) * 8, Math.round(k.z / 8) * 8); gunes.position.set(d[0], Math.max(.42, d[1]), d[2]).normalize().multiplyScalar(420).add(k);
  }

  // ---------- Uzak arazi ----------
  // 3 km'lik kareler atın çevresinde gerektikçe kurulur, uzakta kalan silinir
  const UK = 30, uzakM = lam({ vertexColors: true }), uzakP = new Map();
  function uzakGuncelle(o, sure) {
    const ci = Math.floor(o.x / 3000), cj = Math.floor(o.y / 3000), L = []; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const a = ci + i, b = cj + j; if (a >= 0 && b >= 0 && a * UK < V.yuk.w - 1 && b * UK < V.yuk.h - 1 && i * i + j * j < 21 && !uzakP.has(a + '|' + b)) L.push([i * i + j * j, a, b]); }
    L.sort((p, q) => p[0] - q[0]); const t = performance.now(); for (const [, a, b] of L) { uzakP.set(a + '|' + b, uzakYap(a * UK, b * UK)); if (performance.now() - t > sure) break; }
    for (const [k, m] of uzakP) { const [a, b] = k.split('|').map(Number); if (Math.abs(a - ci) > 6 || Math.abs(b - cj) > 6) { sahne.remove(m); m.geometry.dispose(); uzakP.delete(k); } }
  }
  function uzakYap(a, b) { const K = UK, mal = uzakM;
      const w = Math.min(K, V.yuk.w - 1 - a), h = Math.min(K, V.yuk.h - 1 - b), P = [], N = [], C = [], I = [];
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const x = (a + i) * 100, y = (b + j) * 100; P.push(i * 100, yuk(x, y) - 8, j * 100); N.push(0, 1, 0); C.push(...zemin(x, y, orman(x, y)).map(v => v / 255)); if (i < w && j < h) { const n = j * (w + 1) + i; I.push(n, n + w + 1, n + 1, n + 1, n + w + 1, n + w + 2); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); const m = new T.Mesh(g, mal); m.position.set(a * 100, 0, b * 100); sahne.add(m); return m;
  }

  // ---------- Ortak şekiller ----------
  function birles(L) { const P = [], N = [], C = [], c0 = new T.Color(); for (const [g0, r1, r2] of L) { if (g0.index) g0.computeVertexNormals(); const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position.array, n = g.attributes.normal.array, c1 = new T.Color(r1), c2 = new T.Color(r2 || r1); for (let i = 0; i < p.length; i += 3) { const q = kis((n[i + 1] + n[i] * .35 + .15) / .8, 0, 1), c = c0.lerpColors(c1, c2, q * q * (3 - 2 * q)); /* r2: ışık alan üst yüz */ P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); C.push(c.r, c.g, c.b); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g; }
  const kon = (R, h, y, n = 11) => { const g = new T.ConeGeometry(R, h, n, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const q = i % (n + 1) % n, k = .72 + rast(q, y * 90 | 0, 95) * .42; p.setXYZ(i, p.getX(i) * k, p.getY(i) - rast(q, y * 90 | 0, 96) * .05, p.getZ(i) * k); } return g.translate(0, y + h / 2, 0).rotateY(y * 9); }, sil = (a, b, h, y, n = 6) => new T.CylinderGeometry(a, b, h, n).translate(0, y + h / 2, 0), top = (R, x, y, z) => new T.IcosahedronGeometry(R, 1).scale(1, .85, 1).translate(x, y, z);
  const camG = birles([[sil(.03, .05, .5, -.04, 6), '#8a5a48'], [kon(.45, .3, .34), '#1f7a63', '#2b8f6e'], [kon(.38, .28, .5), '#26876a', '#36a377'], [kon(.29, .25, .65), '#2f9871', '#4bb984'], [kon(.18, .22, .79), '#3aa87a', '#74d49a']]);
  const yapG = birles([[sil(.04, .07, .6, -.2, 6), '#8a5a48'], [top(.4, 0, .6, 0), '#3f9a4a', '#6cc65a'], [top(.28, .22, .74, .12), '#48a64c', '#86d766'], [top(.27, -.24, .7, -.1), '#48a64c', '#86d766'], [top(.24, .04, .9, -.05), '#58b553', '#b4ea7e'], [top(.22, -.1, .56, .3), '#3f9a4a', '#6cc65a'], [top(.2, .3, .5, -.16), '#3f9a4a', '#6cc65a']]).translate(0, .16, 0);
  const MR = ['#ea3a30', '#c9d14a', '#7a3f8f'], meyveAG = MR.map(q => birles([[sil(.04, .07, .42, -.04, 5), '#8a5a48'], [top(.4, 0, .62, 0), '#4aa84f', '#7fd062'], [top(.28, .18, .8, .08), '#58b553', '#b4ea7e'], ...Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, y = .42 + i % 6 * .08; return [new T.IcosahedronGeometry(.045, 0).translate(Math.cos(a) * .37, y, Math.sin(a) * .37), q]; })]));
  const meyveG = [birles([[new T.SphereGeometry(.8, 12, 9).scale(1, .92, 1), MR[0]], [sil(.06, .05, .5, .6, 4), '#4b3320'], [new T.SphereGeometry(.28, 6, 4).scale(1.3, .25, .7).translate(.3, .95, 0), '#4f8a35']]), birles([[new T.SphereGeometry(.78, 12, 9), MR[1]], [new T.SphereGeometry(.45, 10, 8).scale(1, 1.3, 1).translate(0, .75, 0), '#d3d65c'], [sil(.05, .05, .5, 1.2, 4), '#4b3320']]), birles([[new T.SphereGeometry(.68, 12, 9), MR[2]], [sil(.05, .05, .4, .55, 4), '#4b3320'], [new T.SphereGeometry(.25, 6, 4).scale(1.3, .25, .7).translate(.25, .8, 0), '#4f8a35']])];
  const kutukG = new T.CylinderGeometry(.5, .5, 1, 12).rotateZ(Math.PI / 2).translate(0, .5, 0);
  const RUZGAR = 'vec3 ko=instanceMatrix[3].xyz;float ys=position.y*position.y;transformed.x+=(sin(zaman*1.1+ko.x*.05+ko.z*.07)*.02+sin(zaman*2.7+position.x*7.+position.y*5.+ko.x)*.006)*ys;transformed.z+=(cos(zaman*.9+ko.x*.06)*.014+sin(zaman*3.1+position.z*8.+ko.z)*.006)*ys;';
  // Yapraklar fırça lekesiyle boyanır, dış kenarları tırtıklı kesilir
  const agacM = boya(duzLam({ vertexColors: true }), 'agac', { v: RUZGAR, r: 'float yl=texture2D(gur,wp.xz*.09+wp.y*vec2(.071,.113)).g;diffuseColor.rgb*=mix(vec3(.78,.86,.95),vec3(1.16,1.13,1.),smoothstep(.36,.62,yl));', n: 'if(diffuseColor.g>diffuseColor.r*1.08){float yu=length(vViewPosition);if(abs(dot(normal,normalize(vViewPosition)))<(texture2D(gur,wp.xz*.17+wp.y*vec2(.19,.13)).g*1.5-.34)*(1.-smoothstep(150.,500.,yu)))discard;}' }), kuleM = lam({ vertexColors: true }), renkM = lam({ vertexColors: true }), /* renkM: örnek başına renk taşımayan çoklu nesneler; aynı malzeme paylaşılırsa siyah çıkar */ duzM = lam({ color: 0xffffff });
  const kutu = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  // Cephe şeritleri: 0 düz, 1 dükkân, 2-3 apartman katı, 4 ev üst katı, 5 ev girişi, 6 resmi bina, 7 atölye, 8 konak üst katı, 9 konak girişi. Bir şerit 20 m genişlikte tekrarlanır.
  const CB = 1280, cephe = benek(512, CB, g => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 512, CB); const cam = (x, y, w, h, i) => { g.fillStyle = '#83829a'; g.fillRect(x - 4, y - 4, w + 8, h + 8); g.fillStyle = ['#a9d3e2', '#98c6da', '#bcdde4'][i % 3]; g.fillRect(x, y, w, h); g.fillStyle = '#ffffffcc'; g.beginPath(); g.moveTo(x + w * .15, y + h); g.lineTo(x + w * .5, y); g.lineTo(x + w * .75, y); g.lineTo(x + w * .4, y + h); g.fill(); g.fillStyle = '#83829a'; g.fillRect(x + w / 2 - 2, y, 4, h); };
    const R = ['#f4694a', '#3ba7e0', '#ffc24a', '#58b553'];
    for (let i = 0; i < 4; i++) { const x = i * 128, y = n => n * 128;
      g.fillStyle = '#83829a'; g.fillRect(x + 8, y(1) + 34, 112, 94); g.fillStyle = '#ffeeb8'; g.fillRect(x + 13, y(1) + 40, 66, 70); g.fillStyle = '#8a5a48'; g.fillRect(x + 85, y(1) + 44, 30, 84);
      // Karabük çarşısındaki gibi tabelalar; dörtte birinde tente
      if (i === 2) for (let k = 0; k < 7; k++) { g.fillStyle = k % 2 ? '#fff' : R[i]; g.fillRect(x + 4 + k * 17.2, y(1) + 16, 17.2, 26); } else { g.fillStyle = '#83829a'; g.fillRect(x + 4, y(1) + 8, 120, 30); g.fillStyle = ['#d8342c', '#1f5fb0', '', '#1d8a55'][i]; g.fillRect(x + 7, y(1) + 11, 114, 24); g.fillStyle = '#fff'; g.font = '800 19px Overpass,"Trebuchet MS",sans-serif'; g.textAlign = 'center'; g.fillText(['MARKET', 'ECZANE', '', 'LOKANTA'][i], x + 64, y(1) + 30); }
      // Safranbolu konağı: beyaz sıva, ahşap direkler, yan yana uzun pencereler
      g.fillStyle = '#86624a'; g.fillRect(x, y(8), 128, 9); g.fillRect(x, y(8) + 118, 128, 10); g.fillRect(x, y(8), 6, 128); for (const u of [16, 53, 90]) { g.fillStyle = '#86624a'; g.fillRect(x + u - 4, y(8) + 26, 30, 78); g.fillStyle = '#a9d3e2'; g.fillRect(x + u, y(8) + 30, 22, 70); g.fillStyle = '#86624a'; g.fillRect(x + u + 10, y(8) + 30, 2, 70); g.fillRect(x + u, y(8) + 52, 22, 3); if ((i + u) % 3 === 0) for (let k = 0; k < 9; k++) g.fillRect(x + u, y(8) + 58 + k * 5, 22, 2); }
      g.fillStyle = '#d9cbb4'; g.fillRect(x, y(9), 128, 128); g.fillStyle = '#b8a88e'; for (let k = 0; k < 14; k++) g.fillRect(x + rast(k, i, 88) * 104, y(9) + 8 + rast(k, i, 89) * 108, 20, 8); if (i % 2) { g.fillStyle = '#86624a'; g.fillRect(x + 32, y(9) + 30, 64, 98); g.fillStyle = '#94603c'; g.fillRect(x + 38, y(9) + 36, 24, 92); g.fillRect(x + 66, y(9) + 36, 24, 92); } else { g.fillStyle = '#86624a'; g.fillRect(x + 44, y(9) + 36, 36, 36); g.fillStyle = '#83829a'; g.fillRect(x + 49, y(9) + 41, 26, 26); }
      cam(x + 34, y(2) + 26, 60, 56, i); g.fillStyle = '#83829a'; g.fillRect(x + 20, y(2) + 92, 88, 6); for (let k = 0; k < 8; k++) g.fillRect(x + 22 + k * 11.6, y(2) + 92, 3, 26); if (i === 1) for (let k = 0; k < 3; k++) { g.fillStyle = R[k + 1]; g.fillRect(x + 28 + k * 25, y(2) + 97, 18, 18); }
      cam(x + 38, y(3) + 28, 52, 62, i + 1); if (i % 2) { g.fillStyle = '#d5dbea'; g.fillRect(x + 100, y(3) + 70, 22, 20); }
      cam(x + 40, y(4) + 30, 48, 60, i); g.fillStyle = '#58a36a'; g.fillRect(x + 18, y(4) + 26, 16, 68); g.fillRect(x + 94, y(4) + 26, 16, 68); g.fillStyle = '#8a5a48'; g.fillRect(x + 34, y(4) + 98, 60, 9); for (let k = 0; k < 5; k++) { g.fillStyle = R[k % 3]; g.beginPath(); g.arc(x + 40 + k * 12, y(4) + 95, 6, 0, TAU); g.fill(); }
      if (i === 1) { g.fillStyle = '#83829a'; g.fillRect(x + 36, y(5) + 26, 56, 102); g.fillStyle = '#b8744a'; g.fillRect(x + 42, y(5) + 32, 44, 96); g.fillStyle = '#ffc24a'; g.beginPath(); g.arc(x + 78, y(5) + 84, 4, 0, TAU); g.fill(); } else cam(x + 40, y(5) + 32, 48, 52, i);
      cam(x + 14, y(6) + 28, 44, 70, i); cam(x + 72, y(6) + 28, 44, 70, i + 1); g.fillStyle = '#00000014'; g.fillRect(x, y(6) + 116, 128, 12);
      g.fillStyle = '#83829a33'; for (let k = 0; k < 8; k++) g.fillRect(x + k * 16, y(7), 3, 128); if (i % 2) cam(x + 20, y(7) + 30, 88, 30, i); }
    for (const n of [2, 3, 4]) { g.fillStyle = '#83829a26'; g.fillRect(0, n * 128 + 122, 512, 6); }
  }); cephe.wrapS = T.RepeatWrapping; cephe.anisotropy = 4; const binaM = lam({ map: cephe, vertexColors: true });
  const DR = [['#fff3dc', '#ffe1d0', '#e6f3e2', '#e2ecff'], ['#f7e6c4', '#a8dcc2', '#c6d3e6', '#e0937e', '#ecd6b0', '#d9d6da', '#f3c9a4', '#fff0d2'], [], ['#ffedb4', '#ffe0c0'], ['#cfe2f0', '#dfe4ee'], ['#eef1fa'], ['#fffdf6', '#fbf5e8', '#fff8ea']], CR = ['#dd7f63', '#d98a62', '#cf7361', '#c4785f'], KATB = 4.6;
  function binaG(L, x0, y0) {
    const P = [], N = [], U = [], C = [], c = new T.Color(), v = (x, y, z, n, u, w) => { P.push(x, y, z); N.push(...n); U.push(u, w); C.push(c.r, c.g, c.b); };
    const duz = (a, b, d, u = .01, w = .99) => { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1, m = n.map(q => q / l); for (const q of [a, b, d]) v(...q, m, u, w); };
    for (const b of L) {
      const p = b.p, n = p.length / 2, cik = b.tip === 6 ? 1 + 1.1 / b.r : 1; let mn = 1e9; for (let i = 0; i < n; i++) mn = Math.min(mn, yuk(p[i * 2], p[i * 2 + 1])); const h0 = Math.max(mn, yuk(b.x, b.y) - 2), D = DR[b.tip], duvar = D[b.renk * D.length | 0], ust = h0 + b.kat * KATB;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n; let x1 = p[i * 2] - x0, z1 = p[i * 2 + 1] - y0, x2 = p[j * 2] - x0, z2 = p[j * 2 + 1] - y0; const l = Math.hypot(x2 - x1, z2 - z1), q = [(z2 - z1) / l, 0, -(x2 - x1) / l], tk = Math.max(0, Math.round(l / 5)) / 4, bs = (i * 3 + (b.x | 0)) % 4 / 4;
        for (let k = -1; k < b.kat; k++) { const y1 = k < 0 ? mn - 1.5 : h0 + k * KATB, y2 = k < 0 ? h0 : y1 + KATB; if (y2 - y1 < .05) continue;
          if (k === 1 && cik > 1) { const X = b.x - x0, Z = b.y - y0, a1 = x1, b1 = z1, a2 = x2, b2 = z2; x1 = X + (x1 - X) * cik; z1 = Z + (z1 - Z) * cik; x2 = X + (x2 - X) * cik; z2 = Z + (z2 - Z) * cik; c.set('#6b4630'); const e = [0, -1, 0]; for (const [x, z] of [[a1, b1], [x2, z2], [a2, b2], [a1, b1], [x1, z1], [x2, z2]]) v(x, y1, z, e, .01, .99); } // üst kat dışa taşar
          const s = k < 0 || !tk ? 0 : [k ? 4 : 5, k ? 2 + (k + (b.x | 0)) % 2 : 1, 0, 6, 7, 6, k ? 8 : 9][b.tip], w2 = 1 - (s * 128 + 3) / CB, w1 = 1 - (s * 128 + 125) / CB, u2 = s ? bs : .01, u1 = s ? bs + tk : .02; c.set(k < 0 ? '#b9b4c8' : duvar);
          v(x1, y1, z1, q, u1, w1); v(x2, y2, z2, q, u2, w2); v(x2, y1, z2, q, u2, w1); v(x1, y1, z1, q, u1, w1); v(x1, y2, z1, q, u1, w2); v(x2, y2, z2, q, u2, w2); }
      }
      if (b.cati) { // dört yana eğimli kiremit çatı
        c.set(b.tip === 4 ? '#5aa9d0' : CR[b.renk * 97 % 4 | 0]); const co = Math.cos(b.a), si = Math.sin(b.a), sc = b.tip === 6 ? 2.4 : 1.1, W = b.w / 2 + sc, H = b.h / 2 + sc, yk = kis(b.h * .36, 2.2, 7), r = Math.max(.2, W - H * .8), k = (u, w, y) => [b.x - x0 + u * co - w * si, y, b.y - y0 + u * si + w * co], A1 = k(-W, -H, ust - .4), B1 = k(W, -H, ust - .4), C1 = k(W, H, ust - .4), D1 = k(-W, H, ust - .4), E1 = k(-r, 0, ust + yk), F1 = k(r, 0, ust + yk);
        duz(A1, E1, F1); duz(A1, F1, B1); duz(C1, F1, E1); duz(C1, E1, D1); duz(B1, F1, C1); duz(D1, E1, A1);
      } else {
        c.set(b.tip === 4 ? '#a9c4dc' : b.tip === 3 ? '#e8a26c' : '#cfc9dc'); const K = []; for (let i = 0; i < n; i++) K.push(new T.Vector2(p[i * 2] - x0, p[i * 2 + 1] - y0));
        for (const f of T.ShapeUtils.triangulateShape(K, [])) { let [a, d, e] = f.map(i => K[i]); if ((d.x - a.x) * (e.y - a.y) - (d.y - a.y) * (e.x - a.x) > 0) [d, e] = [e, d]; for (const q of [a, d, e]) v(q.x, ust, q.y, [0, 1, 0], .01, .99); }
      }
    }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); G.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return G;
  }
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), Y1 = new T.Vector3(0, 1, 0), P3 = new T.Vector3(), S3 = new T.Vector3(), renk = new T.Color();
  function coklu(g, m, L, grup) { if (!L.length) return; const k = new T.InstancedMesh(g, m, L.length); L.forEach((e, i) => { M4.compose(P3.set(e[0], e[1], e[2]), Q.setFromAxisAngle(Y1, e[6]), S3.set(e[3], e[4], e[5])); k.setMatrixAt(i, M4); k.setColorAt(i, renk.set(e[7])); }); k.frustumCulled = false; k.castShadow = k.receiveShadow = true; grup.add(k); return k; }

  // Camiler ve yer adları
  const levhaG = (ad, g0) => { const s = new T.Sprite(new T.SpriteMaterial({ depthWrite: false, map: benek(512, 128, g => { g.font = '800 62px Overpass,"Trebuchet MS",sans-serif'; const w = Math.min(500, g.measureText(ad).width + 50); g.fillStyle = '#14202c'; g.fillRect(256 - w / 2, 12, w, 104); g.fillStyle = '#fff'; g.fillRect(262 - w / 2, 18, w - 12, 92); g.fillStyle = '#14202c'; g.textAlign = 'center'; g.fillText(ad, 256, 87, 480); }) })); s.scale.set(64, 16, 1); s.position.y = 66; g0.add(s); };
  const camiGe = birles([[new T.BoxGeometry(17, 14, 17).translate(0, 5, 0), '#e6e0f0', '#fffaf0'], [new T.CylinderGeometry(6.6, 7.6, 2.4, 18).translate(0, 12.6, 0), '#e6e0f0', '#fffaf0'], [new T.SphereGeometry(7, 18, 9, 0, TAU, 0, Math.PI / 2).translate(0, 13.4, 0), '#4b8fc4', '#7cc0e8'], [new T.ConeGeometry(.5, 3, 6).translate(0, 21.6, 0), '#ffc24a'], [new T.CylinderGeometry(1.4, 1.7, 40, 10).translate(11, 18, 8), '#fffaf0'], [new T.CylinderGeometry(2.4, 1.7, 1.6, 10).translate(11, 31, 8), '#ffe0a8'], [new T.ConeGeometry(1.9, 9, 10).translate(11, 42.5, 8), '#4b8fc4', '#7cc0e8'], ...[-5, 0, 5].flatMap(a => [[new T.BoxGeometry(2.2, 5, .4).translate(a, 6, 8.5), '#4a86b4'], [new T.BoxGeometry(2.2, 5, .4).translate(a, 6, -8.5), '#4a86b4'], [new T.BoxGeometry(.4, 5, 2.2).translate(-8.5, 6, a), '#4a86b4'], [new T.BoxGeometry(.4, 5, 2.2).translate(8.5, 6, a), '#4a86b4']])]);
  // Yalnızca yakındaki camiler çizilir
  const camiK = new T.InstancedMesh(camiGe, renkM, 70); camiK.frustumCulled = false; camiK.castShadow = camiK.receiveShadow = true; sahne.add(camiK); let caX = 1e9, caY = 0;
  function camiGuncelle(o) { if (Math.hypot(o.x - caX, o.y - caY) < 250) return; caX = o.x; caY = o.y; const L = camiler.map(c => [Math.hypot(c.x - o.x, c.y - o.y), c]).filter(q => q[0] < 4500).sort((a, b) => a[0] - b[0]).slice(0, 70); L.forEach(([, c], i) => camiK.setMatrixAt(i, M4.compose(P3.set(c.x - o.x, yuk(c.x, c.y) - .5, c.y - o.y), Q.setFromAxisAngle(Y1, -c.a), S3.set(c.ol, c.ol, c.ol)))); camiK.position.set(o.x, 0, o.y); camiK.count = L.length; camiK.instanceMatrix.needsUpdate = true; }
  // Fotoğraflarından çizilen simgeler: Eskipazar ve Safranbolu saat kuleleri, İncekaya su kemeri
  { const kt = (w, h, d, x, y, z, a, b) => [new T.BoxGeometry(w, h, d).translate(x, y + h / 2, z), a, b], TS = '#d99a62', TA = '#f0c08a', AK = '#fff6e6', DM = '#4a5078';
    const saat = (y, e) => [0, 1, 2, 3].flatMap(i => [[new T.CylinderGeometry(1.35, 1.35, .3, 20).rotateX(Math.PI / 2).translate(0, y, e).rotateY(i * Math.PI / 2), DM], [new T.CylinderGeometry(1.1, 1.1, .36, 20).rotateX(Math.PI / 2).translate(0, y, e).rotateY(i * Math.PI / 2), '#ffffff'], [new T.BoxGeometry(.18, .9, .4).translate(0, y + .35, e + .03).rotateY(i * Math.PI / 2), DM], [new T.BoxGeometry(.7, .18, .4).translate(.28, y, e + .03).rotateY(i * Math.PI / 2), DM]]);
    const korkuluk = (y, e) => [0, 1, 2, 3].flatMap(i => [[new T.BoxGeometry(e * 2, .2, .2).translate(0, y + 1.5, e).rotateY(i * Math.PI / 2), DM], ...Array.from({ length: 9 }, (_, k) => [new T.BoxGeometry(.14, 1.5, .14).translate(-e + k * e / 4, y + .75, e).rotateY(i * Math.PI / 2), DM])]);
    const model = { esksaat: birles([kt(12, 1, 12, 0, -.4, 0, '#cfc9dc', '#f2eefc'), ...[-1, 1].flatMap(a => [-1, 1].map(b => kt(2.6, 7, 2.6, a * 3.2, .5, b * 3.2, TS, TA))), kt(9, 2, 9, 0, 7.4, 0, TS, TA), kt(10.4, .7, 10.4, 0, 9.4, 0, AK, AK), ...korkuluk(10.1, 5), kt(5.4, 4.4, 5.4, 0, 10.1, 0, TS, TA), kt(7.4, .6, 7.4, 0, 14.5, 0, AK, AK), ...korkuluk(15.1, 3.5), kt(3.4, 11, 3.4, 0, 15.1, 0, TA, AK), kt(4.2, .5, 4.2, 0, 26, 0, AK, AK), kt(3.8, 3.6, 3.8, 0, 26.5, 0, AK, AK), ...saat(28.3, 1.9), [new T.ConeGeometry(3.4, 4, 4).rotateY(Math.PI / 4).translate(0, 32.1, 0), '#e8e4f2', '#ffffff']]),
      safsaat: birles([kt(7, 15, 7, 0, -1, 0, '#e6dcc8', '#fff6e6'), ...[4, 9].flatMap(y => [0, 1, 2, 3].map(i => [new T.BoxGeometry(1.4, 2.6, .3).translate(0, y, 3.5).rotateY(i * Math.PI / 2), DM])), kt(8, .6, 8, 0, 14, 0, '#6b4630', '#94603c'), kt(6, 4, 6, 0, 14.6, 0, '#94603c', '#b8744a'), ...saat(16.6, 3), [new T.ConeGeometry(6.2, 3.4, 4).rotateY(Math.PI / 4).translate(0, 20.3, 0), '#e85a50', '#f4794a']]) };
    for (const [t, g] of Object.entries(model)) for (const q of A.kuleler) if (q.tur === t) { const m = new T.Mesh(g, renkM); m.position.set(q.x, yuk(q.x, q.y), q.y); m.castShadow = m.receiveShadow = true; sahne.add(m); }
    const k = A.anit.find(q => q[0] === 'kemer'); if (k) { const p = k.slice(1), n = p.length, x1 = p[0], z1 = p[1], x2 = p[n - 2], z2 = p[n - 1], l = Math.hypot(x2 - x1, z2 - z1), a = -Math.atan2(z2 - z1, x2 - x1), ust = Math.max(yuk(x1, z1), yuk(x2, z2)) + 4, L = [kt(l + 6, 3, 4.4, 0, 0, 0, '#cdb48e', '#f0dcb8')], N = Math.max(3, Math.round(l / 14)), en = l / N;
      for (let i = 0; i <= N; i++) { const u = -l / 2 + i * en, d = ust - yuk(kar(x1, x2, i / N), kar(z1, z2, i / N)) + 3; L.push(kt(3.6, d, 4.4, u, -d, 0, '#cdb48e', '#f0dcb8')); if (i < N && d > 6) { const s = new T.Shape(), w = en / 2 - 1.8; s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, -w); s.absarc(0, -w, w, 0, Math.PI, false); s.lineTo(-w, 0); L.push([new T.ExtrudeGeometry(s, { depth: 4.4, bevelEnabled: false, curveSegments: 10 }).translate(u + en / 2, .02, -2.2), '#cdb48e', '#f0dcb8']); } }
      const m = new T.Mesh(birles(L), renkM); m.position.set((x1 + x2) / 2, ust, (z1 + z2) / 2); m.rotation.y = a; m.castShadow = m.receiveShadow = true; sahne.add(m); } }
  const camiG = V.koy.map((k, i) => { const g = new T.Group(), c = A.koyCami[i]; g.position.set(c.x, yuk(c.x, c.y), c.y); g.ad = k[1]; g.boy = 1; g.uzak = 2200; g.visible = false; sahne.add(g); return g; });
  for (const q of A.simge) if (q[0] !== 2) { const g = new T.Group(); g.position.set(q[2], yuk(q[2], q[3]) - 26, q[3]); g.ad = q[1]; g.boy = .62; g.uzak = 650; g.visible = false; sahne.add(g); camiG.push(g); }
  // Kardemir: bacalar, yüksek fırınlar, silolar ve duman
  const bacaG = birles([...Array.from({ length: 7 }, (_, i) => [new T.CylinderGeometry(3.6 - (i + 1) * .24, 3.6 - i * .24, 13, 14).translate(0, i * 13 + 4, 0), i % 2 ? '#f4554a' : '#fff6ea'])]);
  const firinG = birles([[new T.CylinderGeometry(7, 9.5, 18, 16).translate(0, 8, 0), '#a8583f', '#d08058'], [new T.CylinderGeometry(4.6, 7, 16, 16).translate(0, 25, 0), '#8c4a3a', '#c07050'], [new T.CylinderGeometry(5.4, 5.4, 2, 16).translate(0, 33, 0), '#ffc24a'], [new T.CylinderGeometry(2.6, 3.4, 10, 12).translate(0, 38, 0), '#6b6f94', '#8f96bc'], [new T.BoxGeometry(3, 3, 34).rotateX(-.95).translate(0, 22, 14), '#5b608a', '#8f96bc'], [new T.CylinderGeometry(3.4, 3.4, 24, 12).translate(14, 11, 0), '#7d84ab', '#aab2d4'], [new T.SphereGeometry(3.4, 12, 8).translate(14, 23, 0), '#7d84ab', '#aab2d4'], [new T.CylinderGeometry(1.2, 1.2, 15, 8).rotateZ(Math.PI / 2).translate(8, 27, 0), '#6b6f94', '#8f96bc']]);
  const depoG = birles([[new T.CylinderGeometry(8, 8, 15, 18).translate(0, 7, 0), '#c4cde4', '#eef2fc'], [new T.ConeGeometry(8.4, 4, 18).translate(0, 16.4, 0), '#5aa9d0', '#8fd0ee']]);
  for (const [t, g] of [['baca', bacaG], ['firin', firinG], ['depo', depoG]]) coklu(g, kuleM, A.kuleler.filter(q => q.tur === t).map(q => [q.x, yuk(q.x, q.y) - 1, q.y, 1, 1, 1, q.x, '#ffffff']), sahne);
  const dumanM = new T.SpriteMaterial({ transparent: true, depthWrite: false, opacity: .92, map: benek(128, 128, g => { for (const [r, k, d] of [['#b9c0e4', 1, 0], ['#f4f6ff', .86, -7]]) { g.fillStyle = r; for (const [x, y, R] of [[64, 70, 38], [38, 76, 24], [92, 74, 26], [54, 46, 26], [80, 48, 24]]) { g.beginPath(); g.arc(x + d * .5, y + d, R * k, 0, TAU); g.fill(); } } }) });
  const duman = A.kuleler.filter(q => q.tur === 'baca').flatMap((q, i) => Array.from({ length: 6 }, (_, k) => { const s = new T.Sprite(dumanM); s.q = q; s.f = k / 6 + i * .13; s.h = yuk(q.x, q.y) + 88; sahne.add(s); return s; }));
  function dumanGuncelle(o) { const t = sakin ? 0 : performance.now() / 14000; for (const s of duman) { s.visible = Math.hypot(s.q.x - o.x, s.q.y - o.y) < 6000; if (!s.visible) continue; const f = (s.f + t) % 1, b = 9 + f * 42; s.position.set(s.q.x + f * f * 95, s.h + f * 78, s.q.y - f * 22); s.scale.set(b * Math.min(1, (1 - f) * 4), b * Math.min(1, (1 - f) * 4), 1); } }
  for (const n of V.nokta) if (n[0] === 'antik') { const g = new T.Group(), s = new T.CylinderGeometry(1.1, 1.3, 1, 10).translate(0, .5, 0), m = lam({ color: 0xfff6e0 }); for (let i = 0; i < 7; i++) for (const y of [-9, 9]) { const q = new T.Mesh(s, m); q.scale.y = 5 + rast(i, y, 70) * 11; q.position.set(-18 + i * 6, 0, y); g.add(q); } g.position.set(n[2], yuk(n[2], n[3]) - .5, n[3]); sahne.add(g); }

  // Zemine yakından bakınca ot ve toprak dokusu
  const detay = benek(256, 256, g => { g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); g.lineCap = 'round'; for (let i = 0; i < 420; i++) { const x = rast(i, 0, 97) * 256, y = rast(i, 1, 97) * 256, R = 5 + rast(i, 2, 97) * 13, a0 = -.5 + rast(i, 3, 97) * .5; g.fillStyle = i % 2 ? '#94949438' : '#6c6c6c38'; for (const a of [-256, 0, 256]) for (const b of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + a, y + b, R, R * .32, a0, 0, TAU); g.fill(); } } }); detay.wrapS = detay.wrapT = T.RepeatWrapping; detay.anisotropy = 4;
  const zeminE = { u: { detay: { value: detay } }, b: 'uniform sampler2D detay;\n', r: 'diffuseColor.rgb*=mix(1.,.5+texture2D(detay,vUv*9.).r,clamp((diffuseColor.g-max(diffuseColor.b,diffuseColor.r*.96))*7.,.15,.85));float su=smoothstep(.3,.45,diffuseColor.b-diffuseColor.r);diffuseColor.rgb+=su*.24*smoothstep(.55,.64,texture2D(gur,wp.xz*vec2(.045,.07)+zaman*vec2(.013,.021)).g);' };
  const zeminM = t => boya(duzLam({ map: t }), 'zemin', zeminE);

  // ---------- Yakın arazi parçaları ----------
  const KM = 200, YC = mob ? 4 : 5, AGU = mob ? 520 : 850, parcalar = new Map(), aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
  const SV = mob ? [512, 256, 128] : [1024, 512, 256];
  function yap(i, j, sv, agacli) {
    const x0 = i * KM, y0 = j * KM, g = new T.Group(); g.position.set(x0, 0, y0); const N = 10, P = [], U = [], O = [], I = [];
    for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) { P.push(a * KM / N, yuk(x0 + a * KM / N, y0 + b * KM / N), b * KM / N); O.push(0, 1, 0); U.push(a / N, 1 - b / N); if (a < N && b < N) { const n = b * (N + 1) + a; I.push(n, n + N + 1, n + 1, n + 1, n + N + 1, n + N + 2); } }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(O, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); G.setIndex(I);
    const t = new T.CanvasTexture(parcaCiz(i, j, KM, SV[sv], true)); t.anisotropy = aniso; const z = new T.Mesh(G, zeminM(t)); z.receiveShadow = true; g.add(z);
    const govde = [];
    if (agacli) {
      const cam = [], yap = [], ic = (x, y) => x >= x0 && x < x0 + KM && y >= y0 && y < y0 + KM;
      agaclar(x0, y0, KM, 12.5, (x, y, b, n) => { if (!ic(x, y)) return; const c = .82 + rast(x | 0, y | 0, 71) * .36, k = '#' + new T.Color(c, c, c * .95).getHexString(), h = b * (n < 4 ? 2.3 : 1.5) + 3; (n < 4 ? cam : yap).push([x - x0, yuk(x, y) - .4, y - y0, b, h, b, n * 1.7, k]); govde.push(x, y); });
      coklu(camG, agacM, cam, g); coklu(yapG, agacM, yap, g);
      for (const e of A.engelAl(i, j)) {
        const L = [], ux = Math.cos(e.a), uy = Math.sin(e.a), n = Math.max(2, Math.round(e.L / 2)), w = e.L * 2 / n, nk = (t, d, h, en, bo, de, c, eg = 0) => { const x = e.x + ux * t - uy * d, y = e.y + uy * t + ux * d; L.push([x - x0, yuk(x, y) + h, y - y0, en, bo, de, -e.a + eg, c]); };
        if (e.tip === 1) { nk(0, 0, -.2, e.L * 2, 2.5, 2.5, '#6f5034'); coklu(kutukG, duzM, L, g); const D = []; for (const s of [-1, 1]) D.push([e.x + ux * s * e.L - x0, yuk(e.x + ux * s * e.L, e.y + uy * s * e.L), e.y + uy * s * e.L - y0, .25, 2.1, 2.1, -e.a, '#c9a878']); coklu(kutukG, duzM, D, g); }
        else if (e.tip === 2) { for (let q = 0; q < n; q++) nk(-e.L + (q + .5) * w, (rast(q, i, 98) - .5) * .5, -.1, w * .94, 2.4, 2.3, ['#d8b64e', '#cba643', '#e0c263'][q % 3], (rast(q, j, 98) - .5) * .12); coklu(kutu, duzM, L, g); }
        else { for (let q = 0; q <= n; q++) nk(-e.L + q * w, 0, -.5, .45, 3.3, .45, '#8a6f4b'); for (let q = 0; q < n; q++) for (const h of [.55, 1.35, 2.1]) nk(-e.L + (q + .5) * w, .26, h, w + .2, .4, .16, '#b7986a'); coklu(kutu, duzM, L, g); }
      }
      MR.forEach((_, n) => coklu(meyveAG[n], agacM, A.meyveAgac.filter(q => q.tip === n && ic(q.x, q.y)).map(q => { govde.push(q.x, q.y); return [q.x - x0, yuk(q.x, q.y) - .3, q.y - y0, 13, 17, 13, q.x, '#ffffff']; }), g));
      const bi = [...A.binalar(i, j)]; for (let b = Math.floor(y0 / EH); b <= (y0 + KM) / EH; b++) for (let a = Math.floor(x0 / EH); a <= (x0 + KM) / EH; a++) { const e = ev(a, b); if (e && ic(e.x, e.y)) bi.push(e); }
      if (bi.length) { const q = new T.Mesh(binaG(bi, x0, y0), binaM); q.castShadow = q.receiveShadow = true; q.bina = true; g.add(q); }
    }
    sahne.add(g); return { g, z, i, j, sv, agacli, govde };
  }
  function sil3(k, p) { sahne.remove(p.g); p.z.geometry.dispose(); p.z.material.map.dispose(); p.z.material.dispose(); p.g.children.forEach(c => { if (c.isInstancedMesh) c.dispose(); else if (c.bina) c.geometry.dispose(); }); parcalar.delete(k); }
  function parcaGuncelle(o, sure) {
    const ci = Math.floor(o.x / KM), cj = Math.floor(o.y / KM), ux = Math.cos(o.a), uy = Math.sin(o.a), L = [];
    for (let j = cj - YC; j <= cj + YC; j++) for (let i = ci - YC; i <= ci + YC; i++) {
      const dx = (i + .5) * KM - o.x, dy = (j + .5) * KM - o.y, d = Math.hypot(dx, dy); if (d > (YC + .3) * KM) continue; const p = parcalar.get(i + '|' + j), on = dx * ux + dy * uy > -150; if (p) { p.g.visible = on; const gl = d < 330; if (p.gl !== gl) { p.gl = gl; for (const c of p.g.children) if (c !== p.z) c.castShadow = gl; } } // gölge kutusu 170 m, uzaktakiler boşuna çizilmesin
      const sv = d < 210 ? 0 : d < 450 ? 1 : 2, ag = d < AGU; if (!p || p.sv > sv || ag && !p.agacli || p.sv < sv && d > [330, 600][p.sv]) L.push([d * (on ? 1 : 2.5) + (p ? 250 : 0), i, j, sv, ag || !!p?.agacli]);
    }
    L.sort((a, b) => a[0] - b[0]); const t = performance.now(); for (const [, i, j, sv, ag] of L) { const k = i + '|' + j, e = parcalar.get(k), y = yap(i, j, sv, ag); if (e) sil3(k, e); parcalar.set(k, y); if (performance.now() - t > sure) break; }
    for (const [k, p] of parcalar) if (Math.hypot((p.i + .5) * KM - o.x, (p.j + .5) * KM - o.y) > (YC + 1.5) * KM) sil3(k, p);
  }

  // ---------- Çayır, çiçekler ve iz ----------
  // Kayan ızgara: at ilerledikçe yalnızca yeni giren hücreler hesaplanır. Kökler ankraja göredir, büyük koordinatlar titremesin.
  const atK = { value: new T.Vector2() };
  function cayirM(cap) { const m = duzLam({ vertexColors: true, side: T.DoubleSide }), uc = { value: cap }; m.onBeforeCompile = s => { Object.assign(s.uniforms, ortak, { atK, cap: uc }); s.vertexShader = 'uniform float zaman,cap;uniform vec2 atK;uniform sampler2D gur;varying vec3 wp;\n' + s.vertexShader.replace('#include <project_vertex>', `
vec4 lq=instanceMatrix*vec4(transformed,1.);vec3 ko=instanceMatrix[3].xyz,mk=modelMatrix[3].xyz;float bo=clamp(position.y/1.5,0.,1.);
float so=1.-smoothstep(cap*.6,cap,distance(ko.xz+mk.xz,cameraPosition.xz));lq.xyz=mix(ko,lq.xyz,so);
float ru=(texture2D(gur,(ko.xz+mk.xz)*.0045-zaman*vec2(.034,.02)).r-.36)*3.+sin(zaman*2.6+ko.x*.5+ko.z*.37)*.16;
lq.xz+=vec2(.86,.5)*ru*bo*bo*so*.95;lq.y-=abs(ru)*bo*bo*so*.16;
vec2 it=ko.xz-atK;float di=length(it),ez=(1.-smoothstep(1.2,4.6,di))*bo;lq.xz+=it/max(di,.2)*ez*1.1;lq.y-=ez*.7;
wp=lq.xyz+mk;vec4 mvPosition=modelViewMatrix*lq;gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = 'uniform sampler2D gur;uniform float zaman,golgeB;varying vec3 wp;\n' + s.fragmentShader.replace('#include <color_fragment>', BOYA_F).replace('#include <normal_fragment_maps>', 'normal=normalize(vNormal);'); }; m.customProgramCacheKey = () => 'cayir'; return m; }
  function cayir(geo, adim, n, koy) {
    const k = new T.InstancedMesh(geo, cayirM(adim * n / 2), n * n), I = new Int32Array(n * n).fill(-1e9), J = new Int32Array(n * n).fill(-1e9); k.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * n * 3), 3); k.frustumCulled = false; k.receiveShadow = !mob; sahne.add(k); let ax = 1e9, ay = 0, sx = 1e9, sy = 0;
    return { sifirla() { sx = 1e9; }, guncelle(o) {
      if (Math.hypot(o.x - ax, o.y - ay) > 1200) { ax = Math.round(o.x); ay = Math.round(o.y); I.fill(-1e9); k.position.set(ax, 0, ay); sx = 1e9; } if (Math.hypot(o.x - sx, o.y - sy) < adim) return; sx = o.x; sy = o.y;
      const a = Math.floor(o.x / adim) - (n >> 1), b = Math.floor(o.y / adim) - (n >> 1); for (let j = b; j < b + n; j++) for (let i = a; i < a + n; i++) { const q = (j % n + n) % n * n + (i % n + n) % n; if (I[q] === i && J[q] === j) continue; I[q] = i; J[q] = j;
        const x = (i + rast(i, j, 81)) * adim, y = (j + rast(i, j, 82)) * adim, s = koy(i, j, x, y, renk); M4.compose(P3.set(x - ax, s ? yuk(x, y) - .1 : -500, y - ay), Q.setFromAxisAngle(Y1, rast(i, j, 83) * TAU), S3.set(s || .001, s || .001, s || .001)); k.setMatrixAt(q, M4); k.setColorAt(q, renk); }
      k.instanceMatrix.needsUpdate = k.instanceColor.needsUpdate = true; } };
  }
  const uclu = (P, C) => { const g = new T.BufferGeometry(), n = P.length / 3; g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Array.from({ length: n }, () => [0, 1, 0]).flat(), 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g; };
  const otG = (() => { const P = [], C = [], R = [[.8, .86, .84], [1.02, 1.04, .96], [1.3, 1.24, 1.02]]; for (let i = 0; i < 8; i++) { const a = i * 2.4, d = .12 + rast(i, 1, 85) * .6, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .75 + rast(i, 2, 85) * .75, e = .2 + rast(i, 3, 85) * .4, w = .075, px = -Math.sin(a + i) * w, pz = Math.cos(a + i) * w, k = [[x - px, 0, z - pz, 0], [x + px, 0, z + pz, 0], [x - px * .8 + Math.cos(a) * e * .3, h * .55, z - pz * .8 + Math.sin(a) * e * .3, 1], [x + px * .8 + Math.cos(a) * e * .3, h * .55, z + pz * .8 + Math.sin(a) * e * .3, 1], [x + Math.cos(a) * e, h, z + Math.sin(a) * e, 2]]; for (const q of [0, 1, 2, 2, 1, 3, 2, 3, 4]) { P.push(k[q][0], k[q][1], k[q][2]); C.push(...R[k[q][3]]); } } return uclu(P, C); })();
  const cicekG = (() => { const P = [], C = []; for (let c = 0; c < 3; c++) { const x = Math.cos(c * 2.1) * .5, z = Math.sin(c * 2.1) * .5, h = .8 + c * .22; P.push(x - .03, 0, z, x + .03, 0, z, x, h, z); for (let i = 0; i < 3; i++) C.push(.5, .8, .42); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, b = a + .95; P.push(x, h, z, x + Math.cos(a) * .19, h + .1, z + Math.sin(a) * .19, x + Math.cos(b) * .19, h + .1, z + Math.sin(b) * .19); C.push(1.1, 1, .7, 1, 1, 1, 1, 1, 1); } } return uclu(P, C); })();
  const cayirlar = [
    cayir(otG, mob ? 2.8 : 2.3, mob ? 46 : 72, (i, j, x, y, r) => { const q = rast(i, j, 80); if (q > .93 || !A.bosluk(x, y, .6)) return 0; const z = zemin(x, y, orman(x, y)), t = .95 + rast(i, j, 84) * .14; r.setRGB(z[0] / 255 * t, z[1] / 255 * t, z[2] / 255 * t); return .5 + q * .75; }),
    cayir(cicekG, 5.5, mob ? 20 : 30, (i, j, x, y, r) => { const q = rast(i, j, 86); if (q > .2 + (rast(i >> 2, j >> 2, 87) > .6 ? .55 : 0) || !A.bosluk(x, y, 1) || orman(x, y) > .5) return 0; r.set(['#ffffff', '#f2705c', '#ffd666', '#b79be8', '#ffb3c8'][rast(i >> 2, j >> 2, 88) * 5 | 0]); return .5 + q * .35; })];
  function otGuncelle(o) { for (const c of cayirlar) c.guncelle(o); const m = sahne.children.find(q => q.isInstancedMesh && q.geometry === otG); atK.value.set(o.x - m.position.x, o.y - m.position.z); }
  // Havada süzülen yapraklar; gece ateşböceği olur
  const zerre = (() => { const n = mob ? 40 : 80, g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => rast(i, 5, 90) * 70), 3)); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { kay: { value: new T.Vector3() }, bk: { value: 600 }, gece: { value: 0 }, ...ortak }, vertexShader: 'uniform vec3 kay;uniform float bk,zaman,gece;varying float f,s;void main(){s=fract(position.x*7.3+position.z*3.1);vec3 p=mod(position+vec3(zaman*(2.+s),-zaman*(.5+s*.4)+sin(zaman*.9+s*40.)*1.2,zaman*1.3+cos(zaman*.7+s*30.)*1.5)-kay,70.)-35.;p.y*=.4;vec4 v=viewMatrix*vec4(p+cameraPosition,1.);f=(1.-smoothstep(20.,34.,length(p)))*smoothstep(3.,7.,-v.z);gl_PointSize=clamp(bk*(.12+s*.1+gece*.22)/max(-v.z,1.),0.,14.+gece*16.);gl_Position=projectionMatrix*v;}', fragmentShader: 'uniform float gece,zaman;varying float f,s;void main(){vec2 q=gl_PointCoord-.5;float a=zaman*(1.+s)+s*9.;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;float y=1.-smoothstep(.34,.46,length(q*vec2(1.,1.9))),b=pow(max(1.-length(q)*2.,0.),1.6)*(.5+.5*sin(zaman*2.+s*50.));gl_FragColor=vec4(mix(mix(vec3(1.,.8,.84),vec3(1.,.98,.86),step(.45,s)),vec3(1.,.95,.5),gece),mix(y*.85,b,gece)*f);}' }), p = new T.Points(g, m); p.frustumCulled = false; sahne.add(p); return m.uniforms; })();  const izN = 26, iz = new T.InstancedMesh(new T.CircleGeometry(1, 12).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75, depthWrite: false }), izN); iz.frustumCulled = false; sahne.add(iz);
  function izGuncelle(o) { let n = 0; for (let s = Math.ceil((o.s + 24) / 16) * 16; n < izN && s < A.TOPLAM; s += 16) { const p = rotaNokta(s); M4.makeTranslation(p[0] - o.x, yuk(...p) + .5, p[1] - o.y); iz.setMatrixAt(n++, M4); } iz.position.set(o.x, 0, o.y); iz.count = n; iz.instanceMatrix.needsUpdate = true; }

  const meyveK = meyveG.map(g => { const k = new T.InstancedMesh(g, renkM, 40); k.frustumCulled = false; k.castShadow = true; k.count = 0; sahne.add(k); return k; });
  function meyveGuncelle(o, yenen) { const n = [0, 0, 0], t = performance.now() / 700; for (const m of A.meyveler) { if (Math.abs(m.x - o.x) > 320 || Math.abs(m.y - o.y) > 320 || yenen.has(m.no) || n[m.tip] > 39) continue; M4.compose(P3.set(m.x - o.x, yuk(m.x, m.y) + 1.5 + Math.sin(t * 2 + m.no) * .25, m.y - o.y), Q.setFromAxisAngle(Y1, t + m.no), S3.set(1.15, 1.15, 1.15)); meyveK[m.tip].setMatrixAt(n[m.tip]++, M4); } meyveK.forEach((k, i) => { k.count = n[i]; k.position.set(o.x, 0, o.y); k.instanceMatrix.needsUpdate = true; }); }

  // ---------- Arabalar ----------
  const arabaH = Array.from({ length: 7 }, () => { const g = new T.Group(), m = duzLam({ color: 0xffffff }), kara = duzLam({ color: 0x3b4354 }), ek = (w, h, d, M, x, y, z = 0) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), M); q.position.set(x, y, z); g.add(q); }; ek(8.4, 1.9, 3.7, m, 0, 1.9); ek(4.4, 1.6, 3.3, kara, -.5, 3.5); ek(4, .3, 3.2, m, -.5, 4.4); for (const x of [-2.7, 2.7]) for (const z of [-1.6, 1.6]) { const q = new T.Mesh(new T.CylinderGeometry(.95, .95, .6, 12).rotateX(Math.PI / 2), kara); q.position.set(x, .95, z); g.add(q); } g.m = m; g.visible = false; sahne.add(g); return g; });

  // ---------- At ve binici: Blender'da üretilen iskeletli model (araclar/at_model.py) ----------
  const at = new T.Group(), KM3 = {}, gizli = [], esinti = { value: 0 }, esGuc = { value: 0 }, sesli = { p: 0 }; at.scale.setScalar(E); sahne.add(at);
  const sacM = () => { const m = duzLam({ vertexColors: true }); m.onBeforeCompile = s => { s.uniforms.es = esinti; s.uniforms.eg = esGuc; s.vertexShader = 'uniform float es,eg;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat sl=uv.x*uv.x;transformed.x+=sin(es+uv.y*21.)*sl*(.012+eg*.05);transformed.y+=sin(es*1.3+uv.y*13.)*sl*eg*.045+sl*eg*.03;transformed.z+=sl*eg*.09;'); }; m.customProgramCacheKey = () => 'sac'; return m; };
  try { const h = atob(globalThis.ATMODEL), b = new Uint8Array(h.length); for (let i = 0; i < h.length; i++) b[i] = h.charCodeAt(i); globalThis.ATMODEL = null;
    new T.GLTFLoader().parse(b.buffer, '', q => { q.scene.traverse(n => { if (n.isBone) KM3[n.name] = n; if (!n.isMesh) return; const ad = n.material.name; delete n.material; n.material = ad.startsWith('sac') ? sacM() : ad.includes('parlak') ? new T.MeshBasicMaterial({ vertexColors: true }) : duzLam({ vertexColors: true }); n.frustumCulled = false; n.castShadow = !ad.includes('parlak'); n.receiveShadow = false; if (/govde|bas/.test(ad)) gizli.push(n); }); at.add(q.scene); }, e => console.warn('At modeli açılamadı', e)); } catch (e) { console.warn('At modeli açılamadı', e); }
  const don = (ad, x, y = 0, z = 0) => { const k = KM3[ad]; if (k) k.rotation.set(x, y, z); };
  // Bir bacağın adımı: basışta geriye kayar, kalkışta katlanıp öne uzanır. p 0 iken ayak yere değer.
  const bacakD = ['_aL', '_aR', '_oL', '_oR'].map(() => [0, 0, 0, 0]);
  function bacakAl(p, basis, gen, kat) { p = (p % 1 + 1) % 1; if (p < basis) { const s = p / basis; return [gen * (1 - 2 * s), 0]; } const s = (p - basis) / (1 - basis), y = s * s * (3 - 2 * s); return [gen * (2 * y - 1), Math.sin(Math.PI * Math.min(1, s * 1.12)) ** 1.3 * kat]; }
  function atHareket(o, tur, dt, f, hiz, arka, cigne) {
    const hava = o.z > 0, dort = o.v > 40, dur = o.v < 1, c = tur * TAU, t = performance.now() / 1000, y = Math.min(1, dt * 18 || 1);
    ['_aL', '_aR', '_oL', '_oR'].forEach((e, i) => {
      const on = i > 1; let L;
      if (hava) L = on ? [.95, -1.9, -.7, 0] : [-.75, -.25, .35, -.5]; else if (dur) L = [0, 0, 0, 0];
      else { const [u, k] = bacakAl(tur - (dort ? [0, .17, .35, .53][i] : o.v > 26 ? [0, .5, .5, 0][i] : [0, .5, .25, .75][i]), dort ? .3 : o.v > 26 ? .45 : .62, dort ? .62 : o.v > 26 ? .4 : .3, dort ? 1 : o.v > 26 ? .8 : .5); L = on ? [u + k * .35 + .04, -k * 1.45, -k * .85, 0] : [u * .9 + k * .42, -k * 1.05, k * 1.15, -k * 1.0]; }
      const d = bacakD[i]; for (let q = 0; q < 4; q++) d[q] = kar(d[q], L[q], y);
      if (on) { don('ust' + e, d[0]); don('alt' + e, d[1]); don('toy' + e, d[2]); } else { don('ust' + e, d[0]); don('alt' + e, d[1]); don('bil' + e, d[2]); don('toy' + e, d[3]); }
    });
    const es = dort && !hava ? Math.sin(c + .6) * .09 : 0; don('arka', es); don('on', -es * .5);
    const b = o.icer ? (arka ? -1.5 : -.7) : cigne > 0 ? -.12 : hava ? -.1 : dur ? Math.sin(t * .6) * .02 : dort ? -.1 + Math.sin(c + 2.4) * .1 : Math.sin(c * 2 + 1) * .035;
    sesli.p = kar(sesli.p, b, Math.min(1, dt * 5 || 1)); const n = sesli.p, yan = kis(-f * .5, -.25, .25);
    don('boyun1', n * .55, yan * .5); don('boyun2', n * .4, yan * .5); don('bas', n * (o.icer ? -.1 : -.35) + (cigne > 0 ? Math.sin(cigne * 26) * .05 : 0));
    for (const [e, i] of [['L', 0], ['R', 1]]) { const v = Math.max(0, Math.sin(t * 1.3 + i * 2.1) - .9) * 5; don('kulak' + e, hiz * .35 + v * .3, (i ? -1 : 1) * v * .5); }
    for (let i = 0; i < 4; i++) don('kuyruk' + (i + 1), -hiz * (i ? .16 : .75) + Math.sin(c + i) * .07 * hiz - .02, 0, Math.sin(t * 1.7 - i * .7) * (.09 + (dur ? .05 : 0)));
    don('bgovde', -.13 * hiz + (dort ? Math.sin(c + 1.8) * .04 : 0)); don('bbas', .1 * hiz - (dort ? Math.sin(c + 1.8) * .03 : 0), arka ? yan * -.8 : 0);
    esinti.value = t * (3 + hiz * 9); esGuc.value = sakin ? .1 : kis(hiz, .08, 1); for (const q of gizli) q.visible = arka;
  }

  // ---------- Kare ----------
  let kamM = 15, kamA = null, egY = 0, oran = Math.min(devicePixelRatio || 1, mob ? 1.25 : 1.5), ort = 16;
  const tamV = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
  // Işıma: parlak yerler altıda bir boyutta iki kez bulanıklaştırılıp geri eklenir
  const isiM = new T.ShaderMaterial({ depthTest: false, depthWrite: false, fog: false, uniforms: { renk: { value: null }, yon: { value: new T.Vector2() }, ilk: { value: 1 } }, vertexShader: tamV, fragmentShader: `
uniform sampler2D renk;uniform vec2 yon;uniform float ilk;varying vec2 u;
vec3 al(float k){vec3 c=texture2D(renk,u+yon*k).rgb;return ilk>.5?c*smoothstep(.55,1.,dot(c,vec3(.3,.55,.15))):c;}
void main(){gl_FragColor=vec4(al(0.)*.2+(al(1.4)+al(-1.4))*.22+(al(3.3)+al(-3.3))*.13+(al(5.2)+al(-5.2))*.05,1.);}` });
  const sonM = new T.ShaderMaterial({ depthTest: false, depthWrite: false, fog: false, uniforms: { renk: { value: null }, der: { value: null }, isi: { value: null }, px: { value: new T.Vector2() }, ...ortak }, vertexShader: tamV, fragmentShader: `
uniform sampler2D renk,der,isi,gur;uniform vec2 px;varying vec2 u;
float w(vec2 k){return (16000.-texture2D(der,u+k*px).x*(16000.-.4))/(.4*16000.);} // 1/uzaklık: düzlemde doğrusaldır, bu yüzden yalnızca gerçek kenar çizilir
void main(){vec3 c=texture2D(renk,u).rgb;float m=w(vec2(0.)),d=1./max(m,1e-5);
float e=max(abs(w(vec2(1.,0.))+w(vec2(-1.,0.))-2.*m),abs(w(vec2(0.,1.))+w(vec2(0.,-1.))-2.*m))/max(m,1e-5);
float k=smoothstep(.05,.2,e)*.34*exp(-d/110.)*smoothstep(1.,6.,d);
c=mix(c,c*c*vec3(.62,.55,.62)+vec3(.04,.03,.05),k);
vec3 b=texture2D(isi,u).rgb;c=1.-(1.-c)*(1.-b*.3);
float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.08);c=mix(c+vec3(.012,.014,.035)*(1.-l),c*vec3(1.02,1.,.97),l);
vec2 q=u-.5;c*=1.-dot(q,q)*.16;c*=.98+.04*texture2D(gur,gl_FragCoord.xy/420.).g; // kâğıt dokusu
gl_FragColor=vec4(c,1.);}` }), sonS = new T.Scene(), sonK = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sonQ = new T.Mesh(new T.PlaneGeometry(2, 2), sonM); sonQ.frustumCulled = false; sonS.add(sonQ);
  const isiH = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, { depthBuffer: false }));
  function isima() { const { width: w, height: h } = isiH[0]; sonQ.material = isiM; const g = (a, b, x, y, i) => { isiM.uniforms.renk.value = a; isiM.uniforms.yon.value.set(x, y); isiM.uniforms.ilk.value = i; r.setRenderTarget(b); r.render(sonS, sonK); }; g(hedef.texture, isiH[0], 1.6 / w, 0, 1); g(isiH[0].texture, isiH[1], 0, 1.6 / h, 0); sonM.uniforms.isi.value = isiH[1].texture; sonQ.material = sonM; }  let hedef = null, olcum = {};
  function boyut() { r.setPixelRatio(oran); r.setSize(innerWidth, innerHeight, false); const b = r.getDrawingBufferSize(new T.Vector2()); hedef?.depthTexture.dispose(); hedef?.dispose(); hedef = new T.WebGLRenderTarget(b.x, b.y, { samples: mob ? 0 : 4 }); isiH.forEach(q => q.setSize(Math.ceil(b.x / 6), Math.ceil(b.y / 6))); zerre.bk.value = b.y; hedef.depthTexture = new T.DepthTexture(b.x, b.y, T.UnsignedIntType); sonM.uniforms.renk.value = hedef.texture; sonM.uniforms.der.value = hedef.depthTexture; sonM.uniforms.px.value.set(1 / b.x, 1 / b.y).multiplyScalar(Math.max(1, oran * .8)); kam.aspect = innerWidth / innerHeight; kam.fov = kam.aspect < 1 ? 78 : 66; kam.updateProjectionMatrix(); }
  function ciz(o, tur, dt, arabalar, { bak, bakD, arka, cigne, yenen, sure }) {
    if (dt > 0) { ort = kar(ort, dt * 1000, .03); if (ort > 45 && oran > .8) { oran = Math.max(.75, oran * .8); ort = 20; boyut(); } }
    if (kamA === null) kamA = o.a; let f = o.a - kamA; f = Math.atan2(Math.sin(f), Math.cos(f)); kamA += f * Math.min(1, dt * 7 || 1);
    const ux = Math.cos(o.a), uy = Math.sin(o.a), hiz = kis(o.v / 62, 0, 1.2), hava = o.z > 0, dort = o.v > 40, h0 = yuk(o.x, o.y), eg = Math.atan2(yuk(o.x + ux * 20, o.y + uy * 20) - yuk(o.x - ux * 20, o.y - uy * 20), 40); egY = kar(egY, eg, Math.min(1, dt * 4 || 1));
    const c = tur * TAU, g = sakin ? .25 : 1, zip = o.v < 1 || hava ? 0 : (dort ? Math.sin(c) * .11 : Math.sin(c * 2) * .045) * g, yatis = hava ? kis(o.vz * .012, -.3, .3) : o.v < 1 ? 0 : (dort ? Math.sin(c + .9) * .02 : Math.sin(c) * .008) * g;
    at.position.set(o.x, h0 + o.z + zip * E * .55, o.y); at.rotation.set(0, 0, 0); at.rotation.order = 'YXZ'; at.rotation.y = -kamA - Math.PI / 2; at.rotation.x = egY * .75 + yatis; at.rotation.z = kis(-f * .25, -.1, .1);
    atHareket(o, tur, dt, f, hiz, arka, cigne);
    kam.position.set(0, 2.42 * E, .02 * E).applyEuler(at.rotation).add(at.position); kam.position.y += zip * E * .5; kam.rotation.order = 'YXZ'; kam.rotation.y = -bak - Math.PI / 2; kam.rotation.x = -.075 + bakD + egY * .6 * Math.cos(bak - kamA) + yatis * .6; kam.rotation.z = at.rotation.z * .6;
    if (arka) { let m = 15; for (let q = 3; q <= 15; q += 1.5) if (A.duvar(o.x - Math.cos(bak) * q, o.y - Math.sin(bak) * q)) { m = Math.max(4.5, q - 2); break; } kamM = m < kamM ? m : kar(kamM, m, Math.min(1, dt * 3)); kam.position.set(o.x - Math.cos(bak) * kamM, 0, o.y - Math.sin(bak) * kamM); kam.position.y = Math.max(h0 + o.z * .5 + 6.5 + kamM * .2 - (egY * Math.cos(bak - kamA) + bakD) * 9, yuk(kam.position.x, kam.position.z) + 3); kam.rotation.x = -.24 + bakD * .7 + egY * .5 * Math.cos(bak - kamA); kam.rotation.z = 0; }
    ortak.zaman.value = sakin ? 0 : performance.now() / 1000 % 36000; zerre.kay.value.set(...["x", "y", "z"].map(e => kam.position[e] % 70)); gok.material.uniforms.yildiz.value = zerre.gece.value = kis(1 - ortak.golgeB.value * 3, 0, 1);
    uzakGuncelle(o, sure); camiGuncelle(o); parcaGuncelle(o, sure); meyveGuncelle(o, yenen); otGuncelle(o); izGuncelle(o); isikKur(o.saat); gok.position.copy(kam.position);
    bulut.forEach((s, i) => { const a = s.a + performance.now() / 4e6; s.position.set(kam.position.x + Math.cos(a) * 9500, kam.position.y + s.y, kam.position.z + Math.sin(a) * 9500); });
    for (const q of camiG) { const d = Math.hypot(q.position.x - o.x, q.position.z - o.y); q.visible = d < q.uzak; if (q.visible && !q.levha) { q.levha = true; levhaG(q.ad, q); q.children[0].scale.multiplyScalar(q.boy); } }
    arabaH.forEach((q, i) => { const b = arabalar[i]; q.visible = !!b; if (!b) return; q.position.set(b.x, yuk(b.x, b.y), b.y); q.rotation.y = -b.a; q.scale.set(b.kam ? 1.25 : .9, b.kam ? 1.7 : .9, b.kam ? 1.1 : .9); q.m.color.set(b.renk); });
    dumanGuncelle(o); r.setRenderTarget(hedef); r.render(sahne, kam); olcum = { ...r.info.render }; isima(); r.setRenderTarget(null); r.render(sonS, sonK);
  }
  function engel(o) { const p = parcalar.get(Math.floor(o.x / KM) + '|' + Math.floor(o.y / KM)); if (p) for (let i = 0; i < p.govde.length; i += 2) A.it(p.govde[i], p.govde[i + 1], 3.2); }
  boyut();
  return { ciz, boyut, engel, temizle() { for (const [k, p] of [...parcalar]) sil3(k, p); }, sifirla() { kamA = null; cayirlar.forEach(c => c.sifirla()); }, bilgi: () => ({ ...olcum, parca: parcalar.size, oran, ort }) };
};
