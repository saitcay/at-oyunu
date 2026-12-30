// Doğlacık yolu. Dünya birimi metredir: x doğuya, y güneye artar.
{
const V = VERI, $ = i => document.getElementById(i), TAU = Math.PI * 2;
const kis = (v, a, b) => Math.max(a, Math.min(b, v)), kar = (a, b, t) => a + (b - a) * t;
const tr = (n, k = 0) => n.toLocaleString('tr-TR', { minimumFractionDigits: k, maximumFractionDigits: k });

// ---------- Yükseklik, gürültü ----------
const ham = atob(V.yuk.v), Z = new Float32Array(V.yuk.w * V.yuk.h);
for (let i = 0; i < Z.length; i++) Z[i] = (ham.charCodeAt(i * 2) | ham.charCodeAt(i * 2 + 1) << 8) / 8;
function yuk(x, y) {
  const u = kis(x / 100, 0, V.yuk.w - 1.001), v = kis(y / 100, 0, V.yuk.h - 1.001), i = u | 0, j = v | 0, n = j * V.yuk.w + i;
  return kar(kar(Z[n], Z[n + 1], u - i), kar(Z[n + V.yuk.w], Z[n + V.yuk.w + 1], u - i), v - j);
}
function rast(i, j, k = 0) { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k + 1, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
function dalga(x, y, k) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return kar(kar(rast(i, j, k), rast(i + 1, j, k), u), kar(rast(i, j + 1, k), rast(i + 1, j + 1, k), u), v); }
// Şehir merkezleri [x, y, yarıçap] ve Safranbolu evlerinin bulunduğu eski mahalleler
const KENT = V.koy.filter(k => k[0] < 2).map(k => [k[2], k[3], k[0] ? k[1] === 'Safranbolu' ? 2800 : 1500 : 4500]), kentte = (x, y, o = 1) => KENT.some(k => Math.hypot(k[0] - x, k[1] - y) < k[2] * o);
const KONAK = [[51400, 39450, 780], ...V.koy.filter(k => /^Yörük/.test(k[1])).map(k => [k[2], k[3], 380])], konakta = (x, y) => KONAK.some(k => Math.hypot(k[0] - x, k[1] - y) < k[2]);
const YEN = V.koy.find(k => k[1] === 'Yenice' && k[0] === 1) || V.koy[0], EFL = V.koy.find(k => k[1] === 'Eflani') || V.koy[0];
const isik = (x, y) => kis(1 + ((yuk(x + 60, y) - yuk(x - 60, y)) + (yuk(x, y + 60) - yuk(x, y - 60))) / 120 * 0.75, 0.62, 1.32);

// ---------- Orman, yerleşim, tarla katmanı (1 piksel = 40 m) ----------
const MW = Math.ceil(V.w / 40), MH = Math.ceil(V.h / 40);
function katman(ciz) {
  const c = document.createElement('canvas'); c.width = MW; c.height = MH; const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(1 / 40, 1 / 40); g.fillStyle = '#fff'; ciz(g);
  const d = g.getImageData(0, 0, MW, MH).data, r = new Uint8Array(MW * MH); for (let i = 0; i < r.length; i++) r[i] = d[i * 4 + 3]; return r;
}
const cokgen = (g, p) => { for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1]); };
const doldur = (g, L) => { for (const p of L) { g.beginPath(); cokgen(g, p); g.fill(); } };
const mOrman = katman(g => { for (const hs of V.orman) { g.beginPath(); for (const p of hs) { cokgen(g, p); g.closePath(); } g.fill('evenodd'); } });
const mYer = katman(g => {
  doldur(g, V.alan.filter(a => a[0] < 2).map(a => a[1]));
  for (const k of [...V.koy, ...V.mah]) { g.beginPath(); g.arc(k[2], k[3], [1300, 480, 130, 85][k[0]], 0, TAU); g.fill(); }
});
const mTarla = katman(g => doldur(g, V.alan.filter(a => a[0] === 2).map(a => a[1])));
function oku(m, x, y) { const u = kis(x / 40 - .5, 0, MW - 1.01), v = kis(y / 40 - .5, 0, MH - 1.01), i = u | 0, j = v | 0, n = j * MW + i; return kar(kar(m[n], m[n + 1], u - i), kar(m[n + MW], m[n + MW + 1], u - i), v - j) / 255; }
// Haritada orman çizilmemiş yerlerde ağaçlık, yükseklik ve gürültüyle tahmin edilir.
function orman(x, y) {
  const yer = oku(mYer, x, y); if (yer > .3) return 0;
  const n = dalga(x / 420, y / 420, 3) * .65 + dalga(x / 130, y / 130, 4) * .35 + kis(1 - Math.hypot(x - YEN[2], y - YEN[3]) / 24000, 0, 1) * .16 - kis(1 - Math.hypot(x - EFL[2], y - EFL[3]) / 14000, 0, 1) * .1, z = yuk(x, y); // Yenice ormanlık, Eflani açık yayladır
  const t = kis((n - kar(.68, .47, kis((z - 350) / 800, 0, 1))) * 7, 0, 1) * (1 - oku(mTarla, x, y));
  return Math.max(oku(mOrman, x, y) * (n > .3 ? 1 : .35), t);
}

// ---------- Çizgiler ve hücre dizini ----------
const HC = 200, dizin = new Map(), cizgiler = [];
const GEN = [11, 10, 8.5, 7, 5.5, 4.6]; // 0-3 ana yollar, 4 sokak, 5 toprak yol
function ekle(tur, p, o) {
  const c = { tur, p, ...o }; cizgiler.push(c); const pay = 45;
  for (let i = 0; i < p.length - 2; i += 2) {
    const s = { x1: p[i], y1: p[i + 1], x2: p[i + 2], y2: p[i + 3], c, i: i / 2 };
    for (let a = Math.floor((Math.min(s.x1, s.x2) - pay) / HC); a <= Math.floor((Math.max(s.x1, s.x2) + pay) / HC); a++)
      for (let b = Math.floor((Math.min(s.y1, s.y2) - pay) / HC); b <= Math.floor((Math.max(s.y1, s.y2) + pay) / HC); b++) {
        if (uz2((a + .5) * HC, (b + .5) * HC, s)[0] > HC * .72 + pay) continue;
        const k = a * 1000 + b; dizin.has(k) ? dizin.get(k).push(s) : dizin.set(k, [s]);
      }
  }
  return c;
}
function uz2(x, y, s) { const dx = s.x2 - s.x1, dy = s.y2 - s.y1, l = dx * dx + dy * dy, t = l ? kis(((x - s.x1) * dx + (y - s.y1) * dy) / l, 0, 1) : 0; return [Math.hypot(x - s.x1 - t * dx, y - s.y1 - t * dy), t]; }
for (const [t, ad, kopru, p] of V.yol) { const i = (p.length >> 2) * 2; ekle('yol', p, { sinif: t, ad, kopru, gen: GEN[t], kent: kentte(p[i], p[i + 1]), tas: t === 4 && konakta(p[i], p[i + 1]) }); }
for (const p of V.ray) ekle('ray', p, { gen: 5 });
for (const [t, ad, p] of V.su) ekle('su', p, { ad, gen: t ? 5 : 15 });

const hucre = (x, y) => dizin.get(Math.floor(x / HC) * 1000 + Math.floor(y / HC)) || [];
function yakin(x, y, tur) { let e = 1e9, c = null; for (const s of hucre(x, y)) if (s.c.tur === tur) { const d = uz2(x, y, s)[0] - s.c.gen / 2; if (d < e) { e = d; c = s.c; } } return [e, c]; }
const bosluk = (x, y, r) => { for (const s of hucre(x, y)) if (uz2(x, y, s)[0] < s.c.gen / 2 + r) return false; return true; };
const golK = V.gol.map(p => { const X = p.filter((_, i) => !(i % 2)), Y = p.filter((_, i) => i % 2); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; });
const golde = (x, y) => V.gol.some((p, q) => { const k = golK[q]; if (x < k[0] || y < k[1] || x > k[2] || y > k[3]) return false; let i = false; for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) if (p[a + 1] > y !== p[b + 1] > y && x < (p[b] - p[a]) * (y - p[a + 1]) / (p[b + 1] - p[a + 1]) + p[a]) i = !i; return i; });

// ---------- Binalar ----------
// Gerçek bina izleri BINA'dan gelir. Haritada bina çizilmemiş mahallelerde yer temsili evlerle dolar.
// tip: 0 ev, 1 apartman, 2 cami, 3 okul ve resmi bina, 4 sanayi, 5 stadyum, 6 Safranbolu konağı
const EH = 27, [KBx, KBy] = [V.koy[0][2], V.koy[0][3]], bnOn = new Map(), bnParca = new Map(), camiler = [], KP = BINA.kardemir;
const icinde = (p, x, y) => { let i = false; for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) if (p[a + 1] > y !== p[b + 1] > y && x < (p[b] - p[a]) * (y - p[a + 1]) / (p[b + 1] - p[a + 1]) + p[a]) i = !i; return i; };
function binaYap(tip, kat, p) {
  let e = 0, a = 0, al = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], l = Math.hypot(dx, dy); al += p[i] * p[j + 1] - p[j] * p[i + 1]; if (l > e) { e = l; a = Math.atan2(dy, dx); } } al /= 2;
  const c = Math.cos(a), s = Math.sin(a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = 0; i < p.length; i += 2) { const u = p[i] * c + p[i + 1] * s, v = p[i + 1] * c - p[i] * s; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const u = (u0 + u1) / 2, v = (v0 + v1) / 2, x = u * c - v * s, y = u * s + v * c, w = u1 - u0, h = v1 - v0, q = rast(x | 0, y | 0, 17), dolu = al / (w * h);
  if (tip < 2 && al < 700 && konakta(x, y)) { tip = 6; kat = al < 70 ? 2 : 2 + (q * 1.7 | 0); }
  kat ||= [al < 60 ? 1 : 2, (al < 260 ? 3 + (q * 3 | 0) : 4 + (q * 3 | 0)) + (Math.hypot(x - KBx, y - KBy) < 2500 ? 1 : 0), 1, 3, 2, 3][tip];
  return { tip, kat, p, x, y, w, h, a, al, r: Math.hypot(w, h) / 2, renk: rast(x | 0, y | 0, 18), cati: tip === 6 && dolu > .7 || dolu > .84 && (tip === 0 || tip === 1 && al < 420 && q < .6) };
}
function binaKoy(b) {
  for (let i = Math.floor((b.x - b.r - 12) / HC); i <= (b.x + b.r + 12) / HC; i++) for (let j = Math.floor((b.y - b.r - 12) / HC); j <= (b.y + b.r + 12) / HC; j++) { const k = i * 1000 + j; bnOn.has(k) ? bnOn.get(k).push(b) : bnOn.set(k, [b]); }
  const k = Math.floor(b.x / HC) + '|' + Math.floor(b.y / HC); bnParca.has(k) ? bnParca.get(k).push(b) : bnParca.set(k, [b]);
}
const bnHucre = (x, y) => bnOn.get(Math.floor(x / HC) * 1000 + Math.floor(y / HC)) || [];
function kenar(b, x, y) { let e = 1e9, nx = 0, ny = 0; const p = b.p; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, s = { x1: p[i], y1: p[i + 1], x2: p[j], y2: p[j + 1] }, [d] = uz2(x, y, s); if (d < e) { const dx = s.x2 - s.x1, dy = s.y2 - s.y1, l = Math.hypot(dx, dy) || 1; e = d; nx = dy / l; ny = -dx / l; } } return [e, nx, ny]; }
const binada = (x, y, pay) => bnHucre(x, y).some(b => Math.hypot(x - b.x, y - b.y) < b.r + pay && (icinde(b.p, x, y) || kenar(b, x, y)[0] < pay));
{ const L = []; for (const [tip, kat, ...q] of BINA.bina) { const p = []; let x = 0, y = 0; for (let i = 0; i < q.length; i += 2) { x += q[i]; y += q[i + 1]; p.push(x / 10, y / 10); } L.push(binaYap(tip < 2 && icinde(KP, p[0], p[1]) ? 4 : tip, kat, p)); }
  // Yola taşan binalar il.ps1'de elenir. Cami yolu kapatmayacak kadar küçültülür, sığmıyorsa alınmaz.
  const sk = BINA.anit.find(q => q[0] === 'safsaat');
  for (const b of L) { if (b.tip !== 2) { if (!(sk && b.al < 200 && icinde(b.p, sk[1], sk[2]))) binaKoy(b); continue; } let d = 60; for (const s of hucre(b.x, b.y)) if (s.c.tur === 'yol') d = Math.min(d, uz2(b.x, b.y, s)[0]); const ol = Math.min(kis(Math.sqrt(b.al) / 17, .55, 1.9), (d - 2) / 13); if (ol > .45) camiler.push({ x: b.x, y: b.y, a: b.a, ol }); } }
const koyCami = V.koy.map(k => {
  let e = 700, c = null; for (const q of camiler) { const d = Math.hypot(q.x - k[2], q.y - k[3]); if (d < e) { e = d; c = q; } } if (c) return c;
  for (let r = 25; r < 160; r += 12) for (let a = 0; a < 8; a++) { const x = k[2] + Math.cos(a) * r, y = k[3] + Math.sin(a) * r; if (bosluk(x, y, 13) && !binada(x, y, 13)) { camiler.push(c = { x, y, a: 0, ol: 1 }); return c; } } return { x: k[2], y: k[3] };
});
// Kardemir: arazi sınırı ve üç baca gerçek, fırınlar ve atölyeler temsili
const tesis = BINA.simge.filter(q => q[0] === 9 && q[1] === 'chimney').map(q => ({ tur: 'baca', x: q[2], y: q[3], r: 5 }));
for (let i = 0, n = 0; i < 1500 && n < 34; i++) {
  const x = 44940 + rast(i, 1, 120) * 1800, y = 45038 + rast(i, 2, 120) * 2750; if (!icinde(KP, x, y) || !bosluk(x, y, 30) || binada(x, y, 30) || tesis.some(q => Math.hypot(q.x - x, q.y - y) < 48)) continue;
  const tur = ['atolye', 'firin', 'atolye', 'depo', 'atolye', 'baca'][n++ % 6]; tesis.push({ tur, x, y, r: { atolye: 30, firin: 11, depo: 9, baca: 5 }[tur] });
  if (tur === 'atolye') { const a = .9 + (rast(i, 3, 120) < .5 ? 0 : Math.PI / 2), c = Math.cos(a), s = Math.sin(a), w = 21 + rast(i, 4, 120) * 6, h = 10; const b = binaYap(4, 3, [[-w, -h], [w, -h], [w, h], [-w, h]].flatMap(([u, v]) => [x + u * c - v * s, y + u * s + v * c])); b.cati = true; binaKoy(b); }
}
const kuleler = tesis.filter(q => q.tur !== 'atolye'), evOn = new Map(), camiOn = new Map();
for (const c of camiler) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = (Math.floor(c.x / HC) + i) * 1000 + Math.floor(c.y / HC) + j; camiOn.has(k) ? camiOn.get(k).push(c) : camiOn.set(k, [c]); }
const camide = (x, y, r) => (camiOn.get(Math.floor(x / HC) * 1000 + Math.floor(y / HC)) || []).some(c => Math.abs(c.x - x) < r && Math.abs(c.y - y) < r);
// Saat kuleleri. Eskipazar'ınkinin tam yeri haritada yok, belediyenin yanındaki ilk boşluğa konur.
for (const [tur, x, y] of BINA.anit) if (tur === 'safsaat') kuleler.push({ tur, x, y, r: 5 }); else if (tur === 'esksaat') ara: for (let r = 12; r < 120; r += 8) for (let a = 0; a < 6.2; a += .5) { const X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r; if (bosluk(X, Y, 8) && !binada(X, Y, 8) && !camide(X, Y, 24)) { kuleler.push({ tur, x: X, y: Y, r: 6 }); break ara; } }
function ev(i, j) {
  const k = i * 4000 + j; if (evOn.has(k)) return evOn.get(k);
  let e = null; const x = (i + .3 + rast(i, j, 10) * .4) * EH, y = (j + .3 + rast(i, j, 11) * .4) * EH, sehir = kentte(x, y, .6);
  if (rast(i, j, 12) < (sehir ? .8 : .5) && oku(mYer, x, y) > .55 && bosluk(x, y, 13) && !camide(x, y, 28) && !icinde(KP, x, y) && !gercekYakin(x, y)) {
    const a = Math.floor(rast(i >> 2, j >> 2, 15) * 6) * .26 + (rast(i, j, 16) < .5 ? 0 : Math.PI / 2), w = 5.5 + rast(i, j, 13) * 3.5, h = 4.5 + rast(i, j, 14) * 2, c = Math.cos(a), s = Math.sin(a);
    e = binaYap(sehir && rast(i, j, 18) < .6 ? 1 : 0, 0, [[-w, -h], [w, -h], [w, h], [-w, h]].flatMap(([u, v]) => [x + u * c - v * s, y + u * s + v * c]));
  }
  if (evOn.size > 20000) evOn.clear(); evOn.set(k, e); return e;
}
// Bina çizilmiş mahalleye temsili ev konmaz
function gercekYakin(x, y) { for (const [a, b] of [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60]]) if (bnHucre(x + a, y + b).some(q => Math.hypot(q.x - x, q.y - y) < q.r + 60)) return true; return false; }
// ---------- Ağaç resimleri ----------
const MUREKKEP = '#2b2f4a';
const agac = Array.from({ length: 8 }, (_, n) => {
  const c = document.createElement('canvas'); c.width = c.height = 80; const g = c.getContext('2d'), cam = n < 4; g.translate(37, 37);
  g.fillStyle = '#2b2f4a40'; g.beginPath(); g.ellipse(8, 9, 30, 28, .7, 0, TAU); g.fill(); g.strokeStyle = MUREKKEP; g.lineWidth = 3; g.lineJoin = 'round';
  const R = cam ? ['#1f7a63', '#2b9270', '#45ad7c', '#7fd093'] : ['#3f9a4a', '#58b553', '#84cf5f', '#bdea7f'];
  for (let k = 0; k < 4; k++) {
    g.fillStyle = R[k]; g.beginPath(); const r = [30, 23, 15, 7][k], u = cam ? 11 : 7;
    for (let i = 0; i <= u * 2; i++) { const a = i / u / 2 * TAU + n + k * .4, q = r * (cam ? (i % 2 ? .74 : 1) : .88 + .12 * rast(i % (u * 2), n, k)), x = Math.cos(a) * q - k * 1.6, y = Math.sin(a) * q - k * 1.8; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    if (!k) g.stroke(); g.fill();
  }
  return c;
});

// ---------- Zemin parçaları ----------
const tuval = $('sahne'), G = tuval.getContext('2d'), PB = 512, parca = new Map();
let dpr = 1, olcek = 3.2, W = 0, H = 0, zoom = 0;
const YUZEY = [[203, [134, 188, 98]], [600, [158, 200, 106]], [1000, [184, 206, 120]], [1400, [146, 186, 124]], [1800, [158, 180, 150]]];
function zemin(x, y, o) {
  const z = yuk(x, y); let i = 0; while (i < 3 && z > YUZEY[i + 1][0]) i++;
  const ex = yuk(x + 60, y) - yuk(x - 60, y), ey = yuk(x, y + 60) - yuk(x, y - 60), kaya = kis((Math.hypot(ex, ey) / 120 - .5) * 2.6, 0, .8) * (1 - o * .5); // sarp yamaçlarda Karabük'ün açık renk kayalığı
  const t = kis((z - YUZEY[i][0]) / (YUZEY[i + 1][0] - YUZEY[i][0]), 0, 1), f = o * .75, s = kis(1 + (ex + ey) / 120 * .75, .62, 1.32) * (.93 + dalga(x / 37, y / 37, 7) * .14), q = [82, 144, 98], K = [226, 214, 190];
  return YUZEY[i][1].map((v, k) => kar(kar(kar(v, YUZEY[i + 1][1][k], t), q[k], f), K[k], kaya) * s);
}
function cizgiCiz(g, p) { g.beginPath(); cokgen(g, p); g.stroke(); }
function parcaCiz(pi, pj, m, B = PB, yalin = false) { // yalin: yalnızca zemin, su ve yol (3B görünümün dokusu)
  const c = document.createElement('canvas'); c.width = c.height = B; const g = c.getContext('2d'), x0 = pi * m, y0 = pj * m, N = 26, s = B / m;
  const k = document.createElement('canvas'); k.width = k.height = N + 2; const kg = k.getContext('2d'), im = kg.createImageData(N + 2, N + 2);
  for (let j = 0; j < N + 2; j++) for (let i = 0; i < N + 2; i++) { const x = x0 + (i - .5) / N * m, y = y0 + (j - .5) / N * m, r = zemin(x, y, orman(x, y)), n = (j * (N + 2) + i) * 4; im.data[n] = r[0]; im.data[n + 1] = r[1]; im.data[n + 2] = r[2]; im.data[n + 3] = 255; }
  kg.putImageData(im, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(k, 1, 1, N, N, 0, 0, B, B);
  g.setTransform(s, 0, 0, s, -x0 * s, -y0 * s); g.lineJoin = g.lineCap = 'round';
  // tarlalar
  const T = 90, kose = (i, j) => [(i + rast(i, j, 20) * .5) * T, (j + rast(i, j, 21) * .5) * T], TR = ['#f0d98a', '#c6d680', '#deba8c', '#a8cc7a', '#f3e6ae'];
  for (let j = Math.floor(y0 / T) - 1; j <= (y0 + m) / T; j++) for (let i = Math.floor(x0 / T) - 1; i <= (x0 + m) / T; i++) {
    if (oku(mTarla, (i + .7) * T, (j + .7) * T) < .55) continue;
    const q = [kose(i, j), kose(i + 1, j), kose(i + 1, j + 1), kose(i, j + 1)]; g.save(); g.beginPath(); q.forEach((p, n) => n ? g.lineTo(...p) : g.moveTo(...p)); g.closePath();
    g.globalAlpha = .62; g.fillStyle = TR[rast(i, j, 22) * 5 | 0]; g.fill(); g.clip(); g.globalAlpha = .16; g.strokeStyle = '#4b3a1c'; g.lineWidth = 1.1; const d = rast(i, j, 23) < .5; g.beginPath();
    for (let n = -20; n < 160; n += 5) d ? (g.moveTo(i * T + n, j * T - 20), g.lineTo(i * T + n + 14, j * T + 160)) : (g.moveTo(i * T - 20, j * T + n), g.lineTo(i * T + 160, j * T + n - 14)); g.stroke(); g.restore();
  }
  const L = new Set(); for (let a = Math.floor(x0 / HC); a <= (x0 + m) / HC; a++) for (let b = Math.floor(y0 / HC); b <= (y0 + m) / HC; b++) for (const q of dizin.get(a * 1000 + b) || []) L.add(q.c);
  const al = t => [...L].filter(q => q.tur === t);
  // ot ve taş
  for (let j = Math.floor(y0 / 9); j <= (y0 + m) / 9; j++) for (let i = Math.floor(x0 / 9); i <= (x0 + m) / 9; i++) { const r = rast(i, j, 30); if (r > .42) continue; const x = (i + rast(i, j, 31)) * 9, y = (j + rast(i, j, 32)) * 9; g.fillStyle = r < .05 ? '#ffffffcc' : r < .22 ? '#5fb04e99' : '#d8f08a77'; g.beginPath(); g.ellipse(x, y, .7 + r * 2, .5 + r, r * 9, 0, TAU); g.fill(); }
  // su
  g.fillStyle = '#45b4e6'; g.strokeStyle = '#e9f7e4'; g.lineWidth = 4; for (const [n, p] of V.gol.entries()) { const [a, b, d, e] = golK[n]; if (d < x0 - 9 || a > x0 + m + 9 || e < y0 - 9 || b > y0 + m + 9) continue; g.beginPath(); cokgen(g, p); g.closePath(); g.stroke(); g.fill(); }
  for (const [w, r] of [[5, '#f2f3d2'], [1.5, '#ffffff'], [0, '#3ba7e0'], [-5, '#74d0f4']]) { g.strokeStyle = r; for (const q of al('su')) if (q.gen + w > 0) { g.lineWidth = q.gen + w; cizgiCiz(g, q.p); } }
  // demiryolu
  for (const q of al('ray')) { g.strokeStyle = '#8b8378'; g.lineWidth = 5; cizgiCiz(g, q.p); g.lineCap = 'butt'; g.strokeStyle = '#5a4433'; g.lineWidth = 3.6; g.setLineDash([.8, 1.6]); cizgiCiz(g, q.p); g.setLineDash([]); g.strokeStyle = '#d5d5d8'; g.lineWidth = 2.3; cizgiCiz(g, q.p); g.strokeStyle = '#6f675f'; g.lineWidth = 1.5; cizgiCiz(g, q.p); g.lineCap = 'round'; }
  // yollar
  const Y = al('yol').sort((a, b) => b.sinif - a.sinif);
  for (const q of Y) { g.strokeStyle = q.sinif > 4 ? '#b98a5a' : q.tas ? '#8f8272' : '#fff6d8'; g.lineWidth = q.gen + 1.8; cizgiCiz(g, q.p); if (q.kent && q.sinif < 3) { g.lineCap = 'butt'; g.strokeStyle = '#ffc21a'; g.setLineDash([3, 3]); cizgiCiz(g, q.p); g.setLineDash([]); g.lineCap = 'round'; } } // şehir içinde sarı beyaz bordür
  for (const q of Y) { g.strokeStyle = q.tas ? '#cfc3b2' : ['#9495a4', '#9c9ca9', '#a6a5ae', '#b5b2b6', '#bdb9ba', '#e2c49a'][q.sinif]; g.lineWidth = q.gen; cizgiCiz(g, q.p); }
  g.lineCap = 'butt'; for (const q of Y) if (q.tas) { g.strokeStyle = '#8f827266'; g.lineWidth = q.gen; g.setLineDash([.35, 1.1]); cizgiCiz(g, q.p); g.lineWidth = q.gen * .34; g.strokeStyle = '#efe6d8aa'; g.setLineDash([.9, .5]); cizgiCiz(g, q.p); } else if (q.sinif < 3) { g.strokeStyle = '#ffffff'; g.lineWidth = .55; g.setLineDash([5, 6]); cizgiCiz(g, q.p); } g.setLineDash([]); g.lineCap = 'round';
  if (yalin) return c;
  // binalar
  const ciZ = (b, dx = 0) => { g.beginPath(); for (let i = 0; i < b.p.length; i += 2) i ? g.lineTo(b.p[i] + dx, b.p[i + 1] + dx) : g.moveTo(b.p[i] + dx, b.p[i + 1] + dx); g.closePath(); }, evler = new Set();
  for (let j = Math.floor(y0 / HC); j <= (y0 + m) / HC; j++) for (let i = Math.floor(x0 / HC); i <= (x0 + m) / HC; i++) for (const b of bnOn.get(i * 1000 + j) || []) evler.add(b);
  for (let j = Math.floor(y0 / EH) - 1; j <= (y0 + m) / EH + 1; j++) for (let i = Math.floor(x0 / EH) - 1; i <= (x0 + m) / EH + 1; i++) { const e = ev(i, j); if (e) evler.add(e); }
  g.lineJoin = 'round'; for (const b of evler) { g.fillStyle = '#2b2f4a55'; ciZ(b, 1.6 + b.kat * .5); g.fill(); }
  for (const b of evler) {
    const R = b.cati ? [['#f4694a', '#d64f3c'], ['#ee7d4c', '#cf5f3c'], ['#e85a50', '#c8433f']] : [['#fff0d6', ''], ['#dfe6f2', ''], ['#ffe0cc', '']], c = b.tip === 4 ? ['#7cc0dc', '#5aa3c6'] : b.tip === 5 ? ['#e4e8f4', ''] : b.tip === 3 ? ['#ffe9a8', ''] : R[b.renk * 3 | 0];
    g.fillStyle = c[0]; ciZ(b); g.fill(); if (b.cati) { g.save(); g.clip(); g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = c[1]; g.fillRect(-b.w, 0, b.w * 2, b.h); g.strokeStyle = '#ffd0b0'; g.lineWidth = .6; g.beginPath(); g.moveTo(-b.w / 2, 0); g.lineTo(b.w / 2, 0); g.stroke(); g.restore(); }
    g.strokeStyle = MUREKKEP; g.lineWidth = .7; ciZ(b); g.stroke();
  }
  for (const q of kuleler) { if (q.x < x0 - 30 || q.x > x0 + m + 30 || q.y < y0 - 30 || q.y > y0 + m + 30) continue; g.fillStyle = '#2b2f4a55'; g.beginPath(); g.arc(q.x + 5, q.y + 5, q.r, 0, TAU); g.fill(); g.lineWidth = .9; for (const [r, c] of { baca: [[1, '#fff'], [.75, '#f4554a'], [.4, '#4a4560']], firin: [[1, '#b0654a'], [.6, '#e08a5a'], [.3, '#ffd23e']], depo: [[1, '#dfe6f2'], [.5, '#a9b7d0']], safsaat: [[1, '#fff6e0'], [.7, '#f4694a']], esksaat: [[1, '#d9a06a'], [.6, '#fff6e0']] }[q.tur]) { g.fillStyle = c; g.strokeStyle = MUREKKEP; g.beginPath(); g.arc(q.x, q.y, q.r * r, 0, TAU); g.fill(); g.stroke(); } }
  camiler.forEach(q => { if (q.x < x0 - 25 || q.x > x0 + m + 25 || q.y < y0 - 25 || q.y > y0 + m + 25) return; g.fillStyle = '#1d1a1455'; g.fillRect(q.x - 6, q.y - 6, 17, 17); g.fillStyle = '#e9e2d2'; g.fillRect(q.x - 8, q.y - 8, 16, 16); g.fillStyle = '#7f98a3'; g.beginPath(); g.arc(q.x, q.y, 6.2, 0, TAU); g.fill(); g.fillStyle = '#a9bec6'; g.beginPath(); g.arc(q.x - 1.6, q.y - 1.8, 3, 0, TAU); g.fill(); g.fillStyle = '#1d1a1455'; g.fillRect(q.x + 9, q.y + 7, 13, 2.4); g.fillStyle = '#fff'; g.beginPath(); g.arc(q.x + 9, q.y + 8, 2.1, 0, TAU); g.fill(); g.fillStyle = '#6c8490'; g.beginPath(); g.arc(q.x + 9, q.y + 8, 1, 0, TAU); g.fill(); });
  for (const n of V.nokta) { if (n[2] < x0 - 40 || n[2] > x0 + m + 40 || n[3] < y0 - 40 || n[3] > y0 + m + 40) continue;
    if (n[0] === 'antik') { g.strokeStyle = '#efe6d0'; g.lineWidth = 2; g.strokeRect(n[2] - 22, n[3] - 13, 44, 26); g.fillStyle = '#f5eedd'; for (let i = 0; i < 7; i++) for (const y of [-9, 9]) { g.beginPath(); g.arc(n[2] - 18 + i * 6, n[3] + y, 1.7, 0, TAU); g.fill(); } }
    if (n[0] === 'cesme') { g.fillStyle = '#d8d0bd'; g.fillRect(n[2] - 4, n[3] - 3, 8, 6); g.fillStyle = '#5da3b8'; g.fillRect(n[2] - 3, n[3] - 1, 6, 3); } }
  // ağaçlar
  agaclar(x0, y0, m, m > 500 ? 19 : 12.5, (x, y, b, n) => g.drawImage(agac[n], x - b / 2, y - b / 2, b, b));
  return c;
}
// Her ağacın yeri sabittir; iki görünüm de aynı ağaçları çizer. n < 4 çam, diğerleri yapraklı.
function agaclar(x0, y0, m, A, ver) {
  for (let j = Math.floor(y0 / A) - 1; j <= (y0 + m) / A + 1; j++) for (let i = Math.floor(x0 / A) - 1; i <= (x0 + m) / A + 1; i++) {
    const x = (i + rast(i, j, 40) * .9) * A, y = (j + rast(i, j, 41) * .9) * A, r = rast(i, j, 42), o = orman(x, y), sd = yakin(x, y, 'su')[0], tek = sd < 26 ? .3 : .025;
    if (r > Math.max(o * .82, tek) || !bosluk(x, y, 5.5) || golde(x, y)) continue;
    const e = ev(Math.floor(x / EH), Math.floor(y / EH)); if (e && Math.hypot(e.x - x, e.y - y) < 13 || binada(x, y, 5) || camide(x, y, 22) || kuleler.some(q => Math.abs(q.x - x) < 16 && Math.abs(q.y - y) < 16)) continue;
    ver(x, y, (8 + rast(i, j, 43) * 8) * (m > 500 ? 1.35 : 1), (sd > 30 && yuk(x, y) > 420 + rast(i, j, 44) * 450 ? 0 : 4) + (rast(i, j, 45) * 4 | 0));
  }
}
function parcaAl(i, j, m, hak) { const k = m.toFixed(2) + '|' + i + '|' + j; let c = parca.get(k); if (c) { parca.delete(k); parca.set(k, c); return c; } if (hak.n <= 0) return null; hak.n--; c = parcaCiz(i, j, m); parca.set(k, c); if (parca.size > 70) parca.delete(parca.keys().next().value); return c; }

const simge = BINA.simge.filter(q => q[0] < 9).map(q => [q[0], q[1].replace('Araştırma Araştırma', 'Araştırma').replace(/  +/g, ' '), q[2], q[3]]);

// ---------- Yol bulma ----------
// Düğüm: yolların birleştiği ya da bittiği nokta. Her yol, düğümleri arasındaki parçalarla ağa girer.
const AG = { kom: [], ana: null }, AGIR = [1, 1.05, 1.1, 1.2, 1.35, 1.7];
{ const say = new Map(), no = new Map(), Y = cizgiler.filter(c => c.tur === 'yol'), an = (p, i) => p[i] * 1e6 + p[i + 1];
  for (const c of Y) for (let i = 0; i < c.p.length; i += 2) { const k = an(c.p, i); say.set(k, (say.get(k) || 0) + (i === 0 || i === c.p.length - 2 ? 2 : 1)); }
  for (const k of [...V.koy, ...V.mah]) say.set(k[5] * 1e6 + k[6], 9);
  for (const c of Y) { c.dug = []; c.boy = [0]; for (let i = 0; i < c.p.length; i += 2) { if (i) c.boy.push(c.boy.at(-1) + Math.hypot(c.p[i] - c.p[i - 2], c.p[i + 1] - c.p[i - 1])); const k = an(c.p, i); if (say.get(k) < 2) continue; if (!no.has(k)) { no.set(k, AG.kom.length); AG.kom.push([]); } c.dug.push([i / 2, no.get(k)]); }
    for (let i = 1; i < c.dug.length; i++) { const [a, x] = c.dug[i - 1], [b, y] = c.dug[i], m = (c.boy[b] - c.boy[a]) * AGIR[c.sinif]; AG.kom[x].push([y, m, c, a, b]); AG.kom[y].push([x, m, c, b, a]); } }
  const ana = new Uint8Array(AG.kom.length), k = V.koy[0], st = [no.get(k[5] * 1e6 + k[6])]; ana[st[0]] = 1; while (st.length) for (const [n] of AG.kom[st.pop()]) if (!ana[n]) { ana[n] = 1; st.push(n); }
  for (const c of Y) c.ana = !!ana[c.dug[0][1]]; }
function yolYeri(x, y) { // haritadaki en yakın bağlı yol noktası
  let e = 1e9, r = null; const a = Math.floor(x / HC), b = Math.floor(y / HC);
  for (let q = 0; q < 40 && e > (q - 1) * HC; q++) for (let i = -q; i <= q; i++) for (let j = -q; j <= q; j += Math.abs(i) === q ? 1 : 2 * q || 1) for (const s of dizin.get((a + i) * 1000 + b + j) || []) if (s.c.ana) { const [d, t] = uz2(x, y, s); if (d < e) { e = d; r = { c: s.c, s: s.i + t }; } }
  return r;
}
const yolNokta = (c, s) => { const i = Math.min(Math.floor(s), c.boy.length - 2), t = s - i; return [kar(c.p[i * 2], c.p[i * 2 + 2], t), kar(c.p[i * 2 + 1], c.p[i * 2 + 3], t)]; };
const yolBoy = (c, s) => { const i = Math.min(Math.floor(s), c.boy.length - 2); return kar(c.boy[i], c.boy[i + 1], s - i); };
function yolParca(c, a, b) { const r = [yolNokta(c, a)]; if (b > a) for (let v = Math.floor(a) + 1; v < b; v++) r.push([c.p[v * 2], c.p[v * 2 + 1]]); else for (let v = Math.ceil(a) - 1; v > b; v--) r.push([c.p[v * 2], c.p[v * 2 + 1]]); r.push(yolNokta(c, b)); return r; }
function yolBul(x1, y1, x2, y2) {
  const A = yolYeri(x1, y1), B = yolYeri(x2, y2); if (!A || !B) return null;
  const uclar = K => { const D = K.c.dug, i = D.findIndex(d => d[0] >= K.s), u = [D[i], D[Math.max(0, i - 1)]]; return u.map(([v, n]) => ({ n, v, m: Math.abs(yolBoy(K.c, K.s) - K.c.boy[v]) * AGIR[K.c.sinif] })); };
  const n = AG.kom.length, u = new Float64Array(n).fill(Infinity), ge = new Array(n), H = [], son = new Map();
  const koy = (m, d) => { let i = H.length; H.push([m, d]); while (i) { const a = i - 1 >> 1; if (H[a][0] <= m) break; H[i] = H[a]; i = a; } H[i] = [m, d]; };
  const al = () => { const r = H[0], s = H.pop(); if (H.length) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= H.length) break; if (k + 1 < H.length && H[k + 1][0] < H[k][0]) k++; if (H[k][0] >= s[0]) break; H[i] = H[k]; i = k; } H[i] = s; } return r; };
  for (const q of uclar(B)) son.set(q.n, q); for (const q of uclar(A)) if (q.m < u[q.n]) { u[q.n] = q.m; ge[q.n] = q; koy(q.m, q.n); }
  let e = Infinity, bit = -1; if (A.c === B.c) e = Math.abs(yolBoy(A.c, A.s) - yolBoy(B.c, B.s)) * AGIR[A.c.sinif];
  while (H.length) { const [m, d] = al(); if (m > u[d]) continue; if (m >= e) break; const q = son.get(d); if (q && m + q.m < e) { e = m + q.m; bit = d; } for (const k of AG.kom[d]) if (m + k[1] < u[k[0]]) { u[k[0]] = m + k[1]; ge[k[0]] = { k, d }; koy(u[k[0]], k[0]); } }
  if (e === Infinity) return null; if (bit < 0) return yolParca(A.c, A.s, B.s).flat();
  const L = [yolParca(B.c, son.get(bit).v, B.s)]; let d = bit; while (ge[d].k) { const [, , c, a, b] = ge[d].k; L.push(yolParca(c, a, b)); d = ge[d].d; } L.push(yolParca(A.c, A.s, ge[d].v)); return L.reverse().flat(2);
}
// Gidilebilecek yerler: köyler, mahalleler ve gezilecek yerler
const YERLER = [...V.koy, ...V.mah].map(k => ({ ad: k[1], il: k[4], x: k[2], y: k[3], nx: k[5], ny: k[6], tur: k[0] }));
{ const ilde = (x, y) => (V.ilce.find(([, ...h]) => h.some(p => icinde(p, x, y))) || [''])[0], ad = new Set(YERLER.map(y => y.ad)); for (const q of [...simge.filter(q => [3, 6, 7, 8].includes(q[0])), ...V.nokta.filter(n => n[0] === 'antik')]) if (!ad.has(q[1]) && !/Lisesi|Fakültesi|Terminal/.test(q[1])) { ad.add(q[1]); YERLER.push({ ad: q[1], il: ilde(q[2], q[3]), x: q[2], y: q[3], nx: q[2], ny: q[3], tur: 4 }); } }
const yerBul = ad => YERLER.find(y => y.ad === ad);
function yolAl(bas, hedef) { // Karabük'ten Doğlacık'a yol Eskipazar'dan geçer
  if (bas.ad === 'Karabük' && hedef.ad === 'Doğlacık') { const e = yerBul('Eskipazar'), a = yolBul(bas.nx, bas.ny, e.nx, e.ny), b = yolBul(e.nx, e.ny, hedef.nx, hedef.ny); if (a && b) return [...a, ...b]; }
  return yolBul(bas.nx, bas.ny, hedef.nx, hedef.ny);
}

// ---------- Rota ----------
let R = [], RU = [0], TOPLAM = 0, hedefY = yerBul('Doğlacık'), basAd = 'Karabük';
function rotaKoy(q) { R = [q[0], q[1]]; RU = [0]; for (let i = 2; i < q.length; i += 2) { const l = Math.hypot(q[i] - R.at(-2), q[i + 1] - R.at(-1)); if (l < .5) continue; R.push(q[i], q[i + 1]); RU.push(RU.at(-1) + l); } if (R.length < 4) { R.push(R[0] + 1, R[1]); RU.push(1); } TOPLAM = RU.at(-1); engelKur(); }
function rotaBul(x, y, s) { // önce yakın çevrede ara; uzaklaşıldıysa bütün rotada
  let e = 1e9, r = 0; const tara = (a, b) => { const L = []; for (let i = 0; i < RU.length - 1; i++) { if (RU[i + 1] < a || RU[i] > b) continue; const [d, t] = uz2(x, y, { x1: R[i * 2], y1: R[i * 2 + 1], x2: R[i * 2 + 2], y2: R[i * 2 + 3] }); e = Math.min(e, d); L.push([d, kar(RU[i], RU[i + 1], t)]); }
    for (const [d, q] of L) if (d <= e + 1) r = q; }; // aynı yoldan gidip dönülen yerde ilerideki noktayı seç
  tara(s - 25, s + 60); if (e > 120) { e = 1e9; tara(0, TOPLAM); } return [r, e];
}
function rotaNokta(s) { s = kis(s, 0, TOPLAM); let a = 0, b = RU.length - 1; while (b - a > 1) { const c = a + b >> 1; RU[c] <= s ? a = c : b = c; } const t = (s - RU[a]) / (RU[b] - RU[a] || 1); return [kar(R[a * 2], R[b * 2], t), kar(R[a * 2 + 1], R[b * 2 + 1], t)]; }
const DOG = V.koy.find(k => k[1] === 'Doğlacık');

// ---------- Engeller ve meyveler ----------
// Araba geçmeyen yollarda yolun üstünde, açık arazide tarla kenarlarında durur. tip: 0 çit, 1 kütük, 2 saman
const engOn = new Map(), rotaEngel = new Map(); let meyveler = [], meyveAgac = [];
function engelKur() { engOn.clear(); rotaEngel.clear(); meyveler = []; meyveAgac = []; for (let s = 350, i = 0; s < TOPLAM - 150; s += 240 + rast(i, 1, 100) * 220, i++) {
  const p = rotaNokta(s), q = rotaNokta(s + 4), a = Math.atan2(q[1] - p[1], q[0] - p[0]), c = yakin(p[0], p[1], 'yol')[1]; if (!c) continue;
  if ((c.sinif === 3 || c.sinif === 5) && !c.kent && i % 2 && yakin(p[0], p[1], 'su')[0] > 12) { const k = Math.floor(p[0] / HC) + '|' + Math.floor(p[1] / HC); (rotaEngel.get(k) || rotaEngel.set(k, []).get(k)).push({ x: p[0], y: p[1], a: a + Math.PI / 2, L: c.gen / 2 + 3, tip: (i >> 1) % 3 }); continue; }
  const y = rast(i, 2, 100) < .5 ? -1 : 1, d = c.sinif < 3 ? c.gen / 2 + 2.5 : 1.8, n = [-Math.sin(a) * y, Math.cos(a) * y], tip = rast(i, 3, 100) * 3 | 0;
  for (let k = 0; k < 3; k++) { const m = rotaNokta(s + k * 11); meyveler.push({ no: i * 3 + k, x: m[0] + n[0] * d, y: m[1] + n[1] * d, tip }); }
  const ax = p[0] + n[0] * (c.gen / 2 + 11), ay = p[1] + n[1] * (c.gen / 2 + 11); if (bosluk(ax, ay, 5) && !binada(ax, ay, 6)) meyveAgac.push({ x: ax, y: ay, tip });
} }
function engelAl(i, j) {
  const k = i + '|' + j; if (engOn.has(k)) return engOn.get(k); const L = [...(rotaEngel.get(k) || [])];
  if (rast(i, j, 101) < .4) {
    const e = { x: (i + .2 + rast(i, j, 102) * .6) * HC, y: (j + .2 + rast(i, j, 103) * .6) * HC, a: rast(i, j, 104) * Math.PI, L: 12 + rast(i, j, 105) * 14, tip: [0, 0, 2, 1][rast(i, j, 106) * 4 | 0] }; if (e.tip === 1) e.L = 9;
    if ([-1, -.5, 0, .5, 1].every(t => { const x = e.x + Math.cos(e.a) * e.L * t, y = e.y + Math.sin(e.a) * e.L * t; return bosluk(x, y, 7) && orman(x, y) < .35 && oku(mYer, x, y) < .2 && !golde(x, y) && !binada(x, y, 4); })) L.push(e);
  }
  if (engOn.size > 4000) engOn.clear(); engOn.set(k, L); return L;
}
function engelTara(f) { const a = Math.floor(o.x / HC), b = Math.floor(o.y / HC); for (let j = b - 1; j < b + 2; j++) for (let i = a - 1; i < a + 2; i++) for (const e of engelAl(i, j)) f(e); }
const yerel = (e, x, y) => { const c = Math.cos(e.a), s = Math.sin(e.a); return [(x - e.x) * c + (y - e.y) * s, (y - e.y) * c - (x - e.x) * s]; };
function zipla() {
  if (o.z > 0 || urk > 0) return; if (o.yorgun) { levha('At yorgun', 'Dinlenmeden zıplayamaz', 1800); return; }
  o.z = .01; o.vz = 25; o.v = Math.max(o.v, 24); o.guc = Math.max(0, o.guc - 3); if (ses && sesAcik) { zeminTur = zeminTur || 'ot'; vur(ses.currentTime + .005, .9, -.2); vur(ses.currentTime + .06, .9, .2); }
}
function engelBak(ex, ey) {
  engelTara(e => {
    const [u, v] = yerel(e, o.x, o.y), v0 = yerel(e, ex, ey)[1]; if (Math.abs(u) > e.L + .8 || Math.abs(v) > 1.5 && v * v0 > 0) return;
    if (o.z > 1.4) { if (Math.abs(o.saat - (e.son ?? -9)) > .03) { o.atla++; e.son = o.saat; } return; }
    const g = (v0 || 1) > 0 ? 5 : -5, c = Math.cos(e.a), s = Math.sin(e.a); o.x = e.x + u * c - g * s; o.y = e.y + u * s + g * c; o.v = 0; levha('At engelde durdu', 'Zıplamak için Boşluk tuşuna ya da Zıpla düğmesine bas', 2200);
  });
  if (o.oto && !o.z) { const d = Math.max(7, o.v * .4), x = o.x + Math.cos(o.a) * d, y = o.y + Math.sin(o.a) * d; engelTara(e => { const [u, v] = yerel(e, x, y); if (Math.abs(u) < e.L + 1 && v * yerel(e, o.x, o.y)[1] < 0) zipla(); }); }
  for (const m of meyveler) if (Math.abs(m.x - o.x) < 5.5 && Math.abs(m.y - o.y) < 5.5 && o.z < 4 && !yenen.has(m.no)) { yenen.add(m.no); o.yenen.push(m.no); o.guc = Math.min(100, o.guc + 12); cigne = 1.2; if (o.yenen.length === 1) levha(['Elma', 'Armut', 'Erik'][m.tip], 'Atın güç topladı', 2000); citir(); }
}
function citir() { if (!ses || !sesAcik) return; for (let i = 0; i < 4; i++) { const t = ses.currentTime + .05 + i * .2 + Math.random() * .03, n = ses.createBufferSource(), f = ses.createBiquadFilter(), v = ses.createGain(); n.buffer = ses.hisir; f.type = 'bandpass'; f.frequency.value = 2100 - i * 220; f.Q.value = 1.1; v.gain.setValueAtTime(.3 - i * .05, t); v.gain.exponentialRampToValueAtTime(.0001, t + .08); n.connect(f).connect(v).connect(ses.ana); n.start(t, Math.random(), .1); } }

// ---------- Durum ve oyun adımı ----------
const HIZ = { yuru: 24, tiris: 50, dort: 88 };
const ilkAci = () => { const p = rotaNokta(40); return Math.atan2(p[1] - R[1], p[0] - R[0]); };
rotaKoy(yolAl(yerBul(basAd), hedefY));
const yeniOyun = () => ({ x: R[0], y: R[1], a: ilkAci(), v: 0, guc: 100, yorgun: false, saat: 8.5, cikis: 8.5, s: 0, uzak: 0, yol: 0, gez: [basAd], bitti: false, oto: false, z: 0, vz: 0, atla: 0, yenen: [] });
let o = yeniOyun(), oynuyor = false, faz = 0, dort = false, urk = 0, zeminTur = '', arabalar = [], tur = 0, binici = null, gozden = false, kamera = 'goz', yenen = new Set(), cigne = 0; // gozden: kamera binicinin gözünde
const tus = new Set(); let isaret = null;
// Yön konsolu: çubuğun yönü kameraya göredir, ileri itince at kameranın baktığı yöne gider. bak: kameranın açısı, dik: yukarı aşağı bakış
let cubuk = null, kilit = false, bak = null, bakD = 0, bakSure = 0, bakan = null, geriA = null;
const sar = a => Math.atan2(Math.sin(a), Math.cos(a));
function yonAl() {
  const x = (tus.has('sag') ? 1 : 0) - (tus.has('sol') ? 1 : 0), y = (tus.has('alt') ? 1 : 0) - (tus.has('ust') ? 1 : 0);
  if (x || y) { if (kilit) birak(); return { x, y, m: 1, donus: 1.2 }; }
  if (cubuk) return cubuk.m > .18 ? cubuk : null;
  return kilit ? { x: 0, y: -1, m: 1, kos: true, donus: 0 } : null;
}

function levha(ad, alt, sure = 3200) { const k = $('koy'); k.firstChild.textContent = ad; k.lastChild.textContent = alt; k.classList.add('var'); clearTimeout(levha.t); levha.t = setTimeout(() => k.classList.remove('var'), sure); }

function adim(dt) {
  const tempo = gozden ? .7 : 1, c = yonAl(); let dx = 0, dy = 0, keskin = 1, hedefA = null; if (bak === null) bak = o.a;
  if (c) {
    otoYap(false); const sapma = Math.atan2(c.x, -c.y); // 0 ileri, artı sağ
    if (kamera === 'goz') { // binicinin gözünde bakış atın başıyla birlikte döner; geri itince at bir kez arkasına döner
      bakSure = 0; if (Math.abs(sapma) > 2.2) { geriA ??= o.a + Math.PI; bak += kis(sar(geriA - bak) * 5, -2.3, 2.3) * dt; hedefA = geriA; }
      else { geriA = null; if (Math.abs(sapma) > .12) bak += kis(sapma * 1.4, -1.8, 1.8) * dt; hedefA = bak + sapma * .3; }
    } else if (gozden) { if (Math.abs(sapma) > .12 && Math.abs(sapma) < 2.2) bak += sapma * c.donus * dt; hedefA = bak + sapma; bakSure = 0; } else hedefA = Math.atan2(c.y, c.x);
  } else {
    geriA = null;
    if (isaret) { const a = isaret.x - W / 2, b = isaret.y - H / 2; if (Math.hypot(a, b) > 24) { dx = a; dy = b; otoYap(false); } }
    if (o.oto) { const p = rotaNokta(o.uzak > 45 ? o.s : o.s + (gozden ? 34 : 26)); dx = p[0] - o.x; dy = p[1] - o.y; if (o.s > TOPLAM - 6) dx = dy = 0; }
    if (dx || dy) hedefA = Math.atan2(dy, dx);
    if (o.oto && !bakan) bakSure = Math.max(0, bakSure - dt);
    if (!bakSure) { bak += sar(o.a - bak) * Math.min(1, dt * (o.oto ? 5 : 2.5)); bakD = kar(bakD, 0, Math.min(1, dt * 2.5)); }
  }
  const gider = hedefA !== null;
  if (gider) { let f = sar(hedefA - o.a); const e = gozden ? 2.6 : 5.5; if (gozden) { keskin = kis(1.25 - Math.abs(f) * .8, .4, 1); f *= Math.min(1, dt * 6); } o.a += kis(f, -e * dt, e * dt); }
  const [yd] = yakin(o.x, o.y, 'yol'), [sd] = yakin(o.x, o.y, 'su'), yolda = yd < 2, suda = !yolda && (sd < -1 || golde(o.x, o.y)), or = yolda ? 0 : orman(o.x, o.y);
  zeminTur = suda ? 'su' : yolda ? 'yol' : or > .5 ? 'orman' : 'ot';
  const egim = (yuk(o.x + Math.cos(o.a) * 50, o.y + Math.sin(o.a) * 50) - yuk(o.x - Math.cos(o.a) * 50, o.y - Math.sin(o.a) * 50)) / 100;
  if (o.guc <= 0) { if (!o.yorgun) levha('At yoruldu', 'Biraz yürüt ya da durup dinlendir'); o.yorgun = true; } else if (o.guc > 25) o.yorgun = false;
  const kos = (dort || tus.has('kos') || c?.kos) && !o.yorgun;
  let hedef = tempo * keskin * (!gider || urk > 0 ? 0 : o.yorgun || c && c.m < .55 ? HIZ.yuru : kos ? HIZ.dort : HIZ.tiris);
  hedef *= { su: .35, yol: 1, orman: .62, ot: .85 }[zeminTur] * kis(1 - Math.max(0, egim) * 1.8, .5, 1);
  if (!o.z) o.v += kis(hedef - o.v, -130 * dt, 65 * dt); urk = Math.max(0, urk - dt);
  const ex = o.x, ey = o.y; o.x = kis(o.x + Math.cos(o.a) * o.v * dt, 30, V.w - 30); o.y = kis(o.y + Math.sin(o.a) * o.v * dt, 30, V.h - 30);
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const e = ev(Math.floor(o.x / EH) + i, Math.floor(o.y / EH) + j); if (e) binaIt(e); }
  for (const b of bnHucre(o.x, o.y)) binaIt(b); for (const q of kuleler) it(q.x, q.y, q.r + 2);
  for (const c of camiler) if (Math.abs(c.x - o.x) < 40) it(c.x, c.y, 13 * c.ol);
  if (o.z > 0) { o.z += o.vz * dt; o.vz -= 54 * dt; if (o.z <= 0) { o.z = o.vz = 0; if (ses && sesAcik) for (const [t, y] of [[0, -.3], [.05, .3], [.13, -.2], [.18, .2]]) vur(ses.currentTime + .005 + t, 1.15, y); } }
  engelBak(ex, ey); cigne = Math.max(0, cigne - dt);
  o.yol += Math.hypot(o.x - ex, o.y - ey);
  const suYani = sd < 14 || golde(o.x + 14, o.y) || golde(o.x - 14, o.y) || V.nokta.some(n => n[0] === 'cesme' && Math.hypot(n[2] - o.x, n[3] - o.y) < 25);
  o.icer = o.v < 2 && suYani;
  o.guc = kis(o.guc + dt * (o.v < 2 ? (suYani ? 14 : 5) : o.v > HIZ.tiris * tempo + 2 ? -3 - Math.max(0, egim) * 8 : o.yorgun ? 2.5 : zeminTur === 'orman' || suda ? -.6 : -Math.max(0, egim) * 2 + .4), 0, 100);
  o.saat += dt * 30 * tempo / 3600; faz += dt * (o.v < 1 ? 0 : 4 + o.v * .15);
  if (o.v > 1 && !o.z) { const h = o.v / tempo, b = h > 56 ? .47 : h > 30 ? .64 : 1.05; if ((tur += dt / b) >= 1) { tur %= 1; nal(b, h > 56 ? 2 : h > 30 ? 1 : 0); } } else if (!o.z) tur = 0;
  if (gozden) binici.engel(o); ruzgar();
  [o.s, o.uzak] = rotaBul(o.x, o.y, o.s);
  for (const k of V.koy) if (Math.hypot(k[2] - o.x, k[3] - o.y) < (k[0] < 2 ? 600 : 330) && !o.gez.includes(k[1])) { o.gez.push(k[1]); if (k[1] === hedefY.ad) continue; if (k[0] < 2) { o.guc = 100; levha(k[1], o.bitti ? 'Atın dinlendi.' : `Atın dinlendi. ${hedefY.ad} için ${tr((TOPLAM - o.s) / 1000)} km kaldı.`, 5000); } else levha(k[1], `Gördüğün yer: ${o.gez.length}/${V.koy.length}`); }
  for (const n of V.nokta) if (n[1] && (n[0] === 'antik' || n[0] === 'tepe') && !o.gez.includes('*' + n[1]) && Math.hypot(n[2] - o.x, n[3] - o.y) < 200) { o.gez.push('*' + n[1]); levha(n[1], n[0] === 'antik' ? 'Mozaikleriyle bilinen antik kent' : `Zirve, ${tr(yuk(n[2], n[3]))} metre`, 5000); }
  if (!o.bitti && (Math.hypot(R.at(-2) - o.x, R.at(-1) - o.y) < 40 || Math.hypot(hedefY.x - o.x, hedefY.y - o.y) < 60)) bitir();
  araba(dt);
}
function binaIt(b) { if (Math.hypot(o.x - b.x, o.y - b.y) > b.r + 2.4) return; const ic = icinde(b.p, o.x, o.y), [d, nx, ny] = kenar(b, o.x, o.y); if (ic) { o.x += nx * (d + 2.4); o.y += ny * (d + 2.4); } else if (d < 2.4) { o.x += nx * (2.4 - d); o.y += ny * (2.4 - d); } }
function it(x, y, r) { const d = Math.hypot(o.x - x, o.y - y); if (d < r && d > .01) { o.x = x + (o.x - x) / d * r; o.y = y + (o.y - y) / d * r; } }

function araba(dt) {
  if (arabalar.length < 7 && Math.random() < dt * 1.2) {
    const a = Math.random() * TAU, r = Math.hypot(W, H) / 2 / olcek + 60, S = hucre(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r).filter(s => s.c.tur === 'yol' && s.c.sinif < 3);
    if (S.length) { const s = S[Math.random() * S.length | 0], i = s.c.p.findIndex((v, n) => n % 2 === 0 && v === s.x1 && s.c.p[n + 1] === s.y1 && s.c.p[n + 2] === s.x2); if (i >= 0) arabalar.push({ c: s.c, i, t: 0, yon: Math.random() < .5 ? 1 : -1, x: s.x1, y: s.y1, a: 0, yan: 2.6, renk: ['#ffc21a', '#d8dde0', '#a5302c', '#2c4c78', '#efefef', '#ffc21a', '#5f6570', '#c98a2b'][Math.random() * 8 | 0], kam: Math.random() < .22 }); }
  }
  arabalar = arabalar.filter(b => {
    const p = b.c.p, q = b.i + b.yon * 2; if (q < 0 || q >= p.length) return false;
    const dx = p[q] - p[b.i], dy = p[q + 1] - p[b.i + 1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, ileri = (o.x - b.x) * ux + (o.y - b.y) * uy, yana = (o.x - p[b.i]) * -uy + (o.y - p[b.i + 1]) * ux;
    const once = ileri > -12 && ileri < 140 && Math.abs(yana) < 9; b.yan += kis((once ? yana + (yana > 0 ? -7.5 : 7.5) : 2.6) - b.yan, -14 * dt, 14 * dt);
    b.t += (once ? 26 : 46) * dt; const t = Math.min(b.t, l); b.x = p[b.i] + ux * t - uy * b.yan; b.y = p[b.i + 1] + uy * t + ux * b.yan; b.a = Math.atan2(uy, ux);
    if (b.t >= l) { b.t -= l; b.i = q; }
    if (urk <= 0 && !b.vur && o.z < 3.5 && Math.hypot(b.x - o.x, b.y - o.y) < 4.2) { b.vur = true; urk = 1.1; o.v = 0; o.guc = Math.max(0, o.guc - 12); levha('At ürktü', 'Arabalara dikkat et', 2000); }
    return Math.hypot(b.x - o.x, b.y - o.y) < 900;
  });
}

// ---------- Ses ----------
let ses = null, sesAcik = true;
function sesKur() {
  if (ses) { ses.resume?.(); return; }
  try {
    ses = new AudioContext(); const n = ses.sampleRate, b = ses.createBuffer(1, n * 2, n), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; ses.hisir = b;
    ses.ana = ses.createGain(); ses.ana.gain.value = .9; const k = ses.createDynamicsCompressor(); ses.ana.connect(k).connect(ses.destination);
    const r = ses.createBufferSource(), f = ses.createBiquadFilter(); r.buffer = b; r.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .5; ses.ruz = ses.createGain(); ses.ruz.gain.value = 0; ses.ruzF = f; r.connect(f).connect(ses.ruz).connect(ses.ana); r.start();
  } catch { ses = null; }
}
// Bir nalın yere vuruşu: tok gövde sesi ve üstünde nalın tıkırtısı. Zemine göre değişir.
function vur(t, guc, yan) {
  const Z = { yol: [150, 1500, .5, .05], su: [90, 750, .55, .13], orman: [85, 330, .3, .08], ot: [95, 420, .34, .07] }[zeminTur] || [95, 420, .34, .07], o = .93 + Math.random() * .14;
  const p = ses.createStereoPanner ? ses.createStereoPanner() : ses.createGain(); if (p.pan) p.pan.value = yan; p.connect(ses.ana);
  const s = ses.createOscillator(), v = ses.createGain(); s.frequency.setValueAtTime(Z[0] * o, t); s.frequency.exponentialRampToValueAtTime(42, t + .09); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(.75 * guc, t + .004); v.gain.exponentialRampToValueAtTime(.0001, t + .14); s.connect(v).connect(p); s.start(t); s.stop(t + .16);
  const n = ses.createBufferSource(), f = ses.createBiquadFilter(), w = ses.createGain(); n.buffer = ses.hisir; f.type = 'bandpass'; f.frequency.value = Z[1] * o; f.Q.value = zeminTur === 'yol' ? 3.2 : .9; w.gain.setValueAtTime(Z[2] * guc * (zeminTur === 'yol' ? 2.2 : 1), t); w.gain.exponentialRampToValueAtTime(.0001, t + Z[3]); n.connect(f).connect(w).connect(p); n.start(t, Math.random() * 1.5, Z[3] + .02);
}
// Bir tam adımın ritmi. Yürüyüş: dört eşit vuruş. Tırıs: iki çift. Dörtnala: art arda dört vuruş, sonra havada kısa sessizlik.
const RITIM = [[[0, .5, -.3], [.25, .45, -.2], [.5, .5, .3], [.75, .45, .2]], [[0, .8, -.25], [.03, .5, .25], [.5, .8, .25], [.53, .5, -.25]], [[0, .75, -.35], [.17, .85, .35], [.35, .9, -.25], [.53, 1, .25]]];
function nal(boy, tip) {
  if (!ses || !sesAcik || !oynuyor) return; const t = ses.currentTime + .01; for (const [z, g, y] of RITIM[tip]) vur(t + z * boy, g * (.9 + Math.random() * .2), y);
  if (tip === 2 && gozden) { const n = ses.createBufferSource(), f = ses.createBiquadFilter(), v = ses.createGain(), s = t + .6 * boy; n.buffer = ses.hisir; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .8; v.gain.setValueAtTime(.0001, s); v.gain.linearRampToValueAtTime(.075, s + .05); v.gain.exponentialRampToValueAtTime(.0001, s + .19); n.connect(f).connect(v).connect(ses.ana); n.start(s, Math.random(), .2); } // atın soluğu
}
function ruzgar() { if (ses) { ses.ruz.gain.value = sesAcik && oynuyor ? .012 + (o.v / 88) ** 2 * .11 : 0; ses.ruzF.frequency.value = 320 + o.v * 5; } }
// ---------- At ----------
function atCiz(g) {
  const h = o.v / HIZ.dort, sal = Math.sin(faz), sal2 = Math.sin(faz + 1.6), bas = o.icer ? 2.4 : sal * .5 * h;
  g.lineCap = g.lineJoin = 'round';
  g.fillStyle = '#16140f55'; g.save(); g.rotate(-o.a); g.translate(1.6, 2.2); g.rotate(o.a); g.beginPath(); g.ellipse(0, 0, 9.5, 3.8, 0, 0, TAU); g.fill(); g.restore();
  // bacaklar
  g.strokeStyle = '#4a2814'; g.lineWidth = 1.35;
  for (const [x, y, f] of [[4.2, 2, 0], [4.2, -2, .9], [-4.8, 2.1, 3.1], [-4.8, -2.1, 4]]) { const u = Math.sin(faz + f) * (1 + 3.6 * h) * (o.v > 1 ? 1 : 0); g.beginPath(); g.moveTo(x, y * .8); g.lineTo(x + u, y * 1.35); g.stroke(); g.fillStyle = '#1e130b'; g.beginPath(); g.arc(x + u, y * 1.35, .8, 0, TAU); g.fill(); }
  // kuyruk
  g.strokeStyle = '#24140b'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(-7.2, 0); g.quadraticCurveTo(-10, sal * 1.2, -12.2 - h * 1.5, sal2 * 2); g.stroke();
  // gövde
  const d = g.createLinearGradient(0, -3.6, 0, 3.6); d.addColorStop(0, '#b56c36'); d.addColorStop(.5, '#93502a'); d.addColorStop(1, '#6b371b'); g.fillStyle = d;
  g.beginPath(); g.moveTo(-7.6, 0); g.bezierCurveTo(-7.8, -3.6, -4, -3.5, -1.5, -2.8); g.bezierCurveTo(2, -2.7, 4.5, -3.4, 6.4, -1.5); g.lineTo(6.4, 1.5); g.bezierCurveTo(4.5, 3.4, 2, 2.7, -1.5, 2.8); g.bezierCurveTo(-4, 3.5, -7.8, 3.6, -7.6, 0); g.fill();
  // boyun ve baş
  g.save(); g.translate(5.6, 0); g.rotate(sal2 * .05); g.beginPath(); g.moveTo(-1, -2); g.quadraticCurveTo(3, -1.6, 5 + bas, -1.15); g.quadraticCurveTo(8 + bas, -1, 8.6 + bas, -.6); g.quadraticCurveTo(9.2 + bas, 0, 8.6 + bas, .6); g.quadraticCurveTo(8 + bas, 1, 5 + bas, 1.15); g.quadraticCurveTo(3, 1.6, -1, 2); g.fill();
  g.fillStyle = '#7b4020'; for (const y of [-1, 1]) { g.beginPath(); g.moveTo(4.4 + bas, y * .7); g.lineTo(4 + bas, y * 1.75); g.lineTo(5.3 + bas, y * 1.05); g.fill(); }
  g.fillStyle = '#f2e6d4'; g.beginPath(); g.ellipse(7 + bas, 0, 1.3, .32, 0, 0, TAU); g.fill();
  g.strokeStyle = '#24140b'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-1, 0); g.quadraticCurveTo(2, sal * .5, 4.8 + bas, 0); g.stroke(); g.restore();
  // eyer ve binici
  g.fillStyle = '#a3242b'; g.beginPath(); g.roundRect(-3.4, -3.1, 5.2, 6.2, .8); g.fill(); g.strokeStyle = '#f0d9a0'; g.lineWidth = .4; g.stroke();
  g.strokeStyle = '#3a2413'; g.lineWidth = .35; g.beginPath(); g.moveTo(2.2, -.9); g.lineTo(11 + bas, -.9); g.moveTo(2.2, .9); g.lineTo(11 + bas, .9); g.stroke();
  g.strokeStyle = '#2d3d57'; g.lineWidth = 1.5; for (const y of [-1, 1]) { g.beginPath(); g.moveTo(-1, y * 1.4); g.quadraticCurveTo(1.2, y * 3.6, 1.6, y * 3.2); g.stroke(); }
  g.fillStyle = '#34507a'; g.beginPath(); g.ellipse(-.9, 0, 1.6, 2.7, 0, 0, TAU); g.fill(); g.strokeStyle = '#34507a'; g.lineWidth = 1.1; for (const y of [-1, 1]) { g.beginPath(); g.moveTo(-.6, y * 2.2); g.lineTo(2.3, y * .9); g.stroke(); }
  g.fillStyle = '#6d6a5f'; g.beginPath(); g.arc(-.5, 0, 1.55, 0, TAU); g.fill(); g.beginPath(); g.ellipse(.7, 0, 1.05, 1.25, 0, 0, TAU); g.fill(); g.fillStyle = '#8a8779'; g.beginPath(); g.arc(-.8, -.35, .8, 0, TAU); g.fill();
}

// ---------- Kare çizimi ----------
function boyut() { dpr = Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight; tuval.width = W * dpr; tuval.height = H * dpr; olcek = [W < 600 ? 2.7 : 3.2, 1.6, .8][zoom]; }
function ciz(hepsi) {
  const m = PB / (olcek * dpr), vx = W / olcek / 2, vy = H / olcek / 2, x0 = o.x - vx, y0 = o.y - vy, hak = { n: hepsi ? 999 : 1 };
  G.setTransform(1, 0, 0, 1, 0, 0); const ek = [];
  for (let j = Math.floor(y0 / m); j <= (y0 + vy * 2) / m; j++) for (let i = Math.floor(x0 / m); i <= (x0 + vx * 2) / m; i++) {
    const c = parcaAl(i, j, m, hak), px = Math.round((i * m - x0) * olcek * dpr), py = Math.round((j * m - y0) * olcek * dpr);
    if (c) G.drawImage(c, px, py); else { const r = zemin((i + .5) * m, (j + .5) * m, .4); G.fillStyle = `rgb(${r.map(Math.round)})`; G.fillRect(px, py, PB, PB); ek.push(1); }
  }
  // gidilen yöndeki parçaları önceden hazırla
  if (!ek.length && hak.n) { const i = Math.floor((o.x + Math.cos(o.a) * (vx + m * .6)) / m), j = Math.floor((o.y + Math.sin(o.a) * (vy + m * .6)) / m); for (const [a, b] of Math.abs(Math.cos(o.a)) * vy > Math.abs(Math.sin(o.a)) * vx ? [[0, 0], [0, 1], [0, -1], [0, 2], [0, -2]] : [[0, 0], [1, 0], [-1, 0], [2, 0], [-2, 0]]) if (hak.n) parcaAl(i + a, j + b, m, hak); }
  const D = olcek * dpr; G.setTransform(D, 0, 0, D, -x0 * D, -y0 * D);
  // rota izi
  G.fillStyle = '#fff'; const ara = 14 / Math.min(1, olcek / 2.7), son = Math.min(TOPLAM, o.s + Math.max(vx, vy) * 2.2);
  if (o.s < TOPLAM - 30) for (let s = Math.ceil((o.s + 16) / ara) * ara; s < son; s += ara) { const p = rotaNokta(s); G.globalAlpha = .85; G.beginPath(); G.arc(p[0], p[1], 1.15 * Math.max(1, 1.8 / olcek), 0, TAU); G.fill(); } G.globalAlpha = 1;
  for (const b of arabalar) { G.save(); G.translate(b.x, b.y); G.fillStyle = '#0005'; const u = b.kam ? 6.5 : 4, e = b.kam ? 2.1 : 1.8; G.fillRect(-u + 1, -e + 1.2, u * 2, e * 2); G.rotate(b.a); G.fillStyle = b.renk; G.beginPath(); G.roundRect(-u, -e, u * 2, e * 2, .9); G.fill(); G.fillStyle = '#22303a'; G.fillRect(u - (b.kam ? 3 : 3.4), -e + .4, 1.3, e * 2 - .8); if (!b.kam) G.fillRect(-u + 1, -e + .4, 1, e * 2 - .8); else { G.strokeStyle = '#0003'; G.lineWidth = .4; G.strokeRect(-u + .3, -e + .3, u * 1.3, e * 2 - .6); } G.restore(); }
  for (let j = Math.floor(y0 / HC); j <= (y0 + vy * 2) / HC; j++) for (let i = Math.floor(x0 / HC); i <= (x0 + vx * 2) / HC; i++) for (const e of engelAl(i, j)) { G.save(); G.translate(e.x, e.y); G.rotate(e.a); G.fillStyle = '#0004'; G.fillRect(-e.L + 1, -.4, e.L * 2, 2.6); G.fillStyle = ['#d9c6a0', '#6b4a2c', '#d8b64e'][e.tip]; G.fillRect(-e.L, e.tip ? -1.2 : -.45, e.L * 2, e.tip ? 2.4 : .9); if (e.tip !== 1) { G.fillStyle = e.tip ? '#a98a35' : '#8a6f47'; for (let x = -e.L; x <= e.L; x += 4) G.fillRect(x - .4, -1.2, .8, 2.4); } G.restore(); }
  for (const m of meyveler) if (!yenen.has(m.no) && Math.abs(m.x - o.x) < vx + 5 && Math.abs(m.y - o.y) < vy + 5) { G.fillStyle = '#0004'; G.beginPath(); G.arc(m.x + .6, m.y + .7, 1.5, 0, TAU); G.fill(); G.fillStyle = ['#cf2f2a', '#c3cf3e', '#7a3f8f'][m.tip]; G.beginPath(); G.arc(m.x, m.y, 1.5, 0, TAU); G.fill(); }
  const bz = Math.max(1, 1.9 / olcek) * (1 + o.z * .06); G.save(); G.translate(o.x, o.y); G.rotate(o.a); G.scale(bz * 1.1, bz * 1.1); atCiz(G); G.restore();
  // toz
  if (o.v > 40 && zeminTur !== 'su') for (let i = 0; i < 5; i++) { const t = (faz * .35 + i / 5) % 1; G.fillStyle = `rgba(226,208,165,${.32 * (1 - t)})`; G.beginPath(); G.arc(o.x - Math.cos(o.a) * (8 + t * 20) + Math.sin(i * 9) * 3, o.y - Math.sin(o.a) * (8 + t * 20) + Math.cos(i * 7) * 3, 1.4 + t * 3, 0, TAU); G.fill(); }
  // yer adları
  G.setTransform(dpr, 0, 0, dpr, 0, 0); G.textAlign = 'center'; G.lineJoin = 'round';
  const yaz = (ad, x, y, b) => { const X = (x - x0) * olcek, Y = (y - y0) * olcek; if (X < -80 || X > W + 80 || Y < -30 || Y > H + 30) return; G.font = `800 ${b}px Overpass,"Trebuchet MS",sans-serif`; G.strokeStyle = '#fffd'; G.lineWidth = 4; G.fillStyle = '#14202c'; G.strokeText(ad, X, Y); G.fillText(ad, X, Y); };
  V.koy.forEach((k, i) => yaz(k[1], koyCami[i].x, koyCami[i].y - 16, k[0] < 2 ? 24 : 18)); for (const q of simge) yaz(q[1], q[2], q[3], 15); for (const n of V.nokta) if (n[1] && n[0] !== 'petrol') yaz(n[1], n[2], n[3] - 20, 16);
  // günün ışığı
  const s = o.saat % 24, gece = s < 6 || s > 20.5 ? 1 : s < 7.5 ? (7.5 - s) / 1.5 : s > 18.5 ? (s - 18.5) / 2 : 0, aksam = kis(1 - Math.abs(s - 18.3) / 2, 0, 1);
  if (aksam) { G.fillStyle = `rgba(255,140,50,${aksam * .17})`; G.fillRect(0, 0, W, H); }
  if (gece) { const g = G.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, Math.max(W, H) * .6); g.addColorStop(0, `rgba(14,24,58,${gece * .22})`); g.addColorStop(1, `rgba(10,18,48,${gece * .62})`); G.fillStyle = g; G.fillRect(0, 0, W, H); }
  // hedef oku: rotadan uzaklaşınca yolu gösterir
  if (o.uzak > 90) { const p = rotaNokta(o.s), a = Math.atan2(p[1] - o.y, p[0] - o.x), r = Math.min(W, H) * .3; G.save(); G.translate(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r); G.rotate(a); G.fillStyle = '#ffd23e'; G.strokeStyle = '#14202c'; G.lineWidth = 3; G.beginPath(); G.moveTo(20, 0); G.lineTo(-12, -14); G.lineTo(-5, 0); G.lineTo(-12, 14); G.closePath(); G.stroke(); G.fill(); G.restore(); }
}

// ---------- Büyük harita ----------
// Bir bölgenin çizgi film haritası. H: [tuval, sol, üst, genişlik, yükseklik, ölçek, zemin adımı] ; il haritası kaba, atın çevresi ayrıntılı çizilir.
const kuzey = document.createElement('canvas'), cevre = document.createElement('canvas'), IL = { c: kuzey, x: 0, y: 0, HO: 1 / 40 }; let CV = null;
function bolgeCiz(M, gen, yuks, adim) {
  const HO = M.HO, w = Math.round(gen * HO), h = Math.round(yuks * HO), k = document.createElement('canvas'), kaba = HO < .03; k.width = Math.ceil(gen / adim); k.height = Math.ceil(yuks / adim); const g0 = k.getContext('2d'), im = g0.createImageData(k.width, k.height);
  for (let j = 0; j < k.height; j++) for (let i = 0; i < k.width; i++) { const x = M.x + (i + .5) * adim, y = M.y + (j + .5) * adim, r = zemin(x, y, orman(x, y)), n = (j * k.width + i) * 4, q = isik(x, y), u = q < .84 ? .84 : q > 1.16 ? 1.14 : 1, v = u < 1 ? 14 : 0; im.data[n] = kis(r[0] / q * u, 0, 255); im.data[n + 1] = kis(r[1] / q * u, 0, 255); im.data[n + 2] = kis(r[2] / q * u + v, 0, 255); im.data[n + 3] = 255; }
  g0.putImageData(im, 0, 0); M.c.width = w; M.c.height = h; const g = M.c.getContext('2d'); g.drawImage(k, 0, 0, w, h); g.scale(HO, HO); g.translate(-M.x, -M.y); g.lineJoin = g.lineCap = 'round';
  const var1 = p => { for (let i = 0; i < p.length; i += 2) if (p[i] > M.x - 900 && p[i] < M.x + gen + 900 && p[i + 1] > M.y - 900 && p[i + 1] < M.y + yuks + 900) return true; return false; }, gorunen = kaba ? cizgiler : cizgiler.filter(c => var1(c.p)), kt = kaba ? 2.2 : 1;
  g.fillStyle = '#ffe6bfcc'; doldur(g, V.alan.filter(a => a[0] === 0).map(a => a[1])); g.fillStyle = '#d9d3e6cc'; doldur(g, V.alan.filter(a => a[0] === 1).map(a => a[1])); g.fillStyle = '#3ba7e0'; doldur(g, V.gol);
  for (const [e, r] of [[26, '#fff'], [0, '#3ba7e0']]) for (const c of gorunen) if (c.tur === 'su') { g.strokeStyle = r; g.lineWidth = (c.gen > 9 ? 80 : 34) + e; cizgiCiz(g, c.p); }
  if (kaba) { g.strokeStyle = '#8a4fc0'; g.lineWidth = 110; g.setLineDash([340, 260]); for (const [, ...hs] of V.ilce) for (const p of hs) cizgiCiz(g, p); g.setLineDash([]); g.fillStyle = '#26392fb0'; g.beginPath(); g.rect(0, 0, V.w, V.h); for (const [, ...hs] of V.ilce) for (const p of hs) { cokgen(g, p); g.closePath(); } g.fill('evenodd'); } // il dışı koyu
  const Y = gorunen.filter(c => c.tur === 'yol' && (!kaba || c.sinif < 4)).sort((a, b) => b.sinif - a.sinif), YG = [95, 82, 62, 40, 24, 16].map(v => v * kt);
  for (const c of Y) if (c.sinif < 4) { g.strokeStyle = MUREKKEP; g.lineWidth = YG[c.sinif] + 26 * kt; cizgiCiz(g, c.p); }
  for (const c of Y) { g.strokeStyle = c.sinif < 1 ? '#ffc24a' : c.sinif < 3 ? '#fff' : c.sinif > 4 ? '#e8c48c' : '#fff3d2'; g.lineWidth = YG[c.sinif]; cizgiCiz(g, c.p); }
  g.lineCap = 'butt'; for (const c of gorunen) if (c.tur === 'ray') { g.strokeStyle = MUREKKEP; g.lineWidth = 34; cizgiCiz(g, c.p); g.strokeStyle = '#fff'; g.lineWidth = 18; g.setLineDash([70, 70]); cizgiCiz(g, c.p); g.setLineDash([]); }
  for (const L of bnParca.values()) for (const b of L) { g.fillStyle = b.tip === 4 ? '#5aa3c6' : b.tip === 3 ? '#f0b429' : '#f4694a'; g.fillRect(b.x - b.w / 2 - 6, b.y - b.h / 2 - 6, b.w + 12, b.h + 12); }
  // çizgi film simgeleri: ağaç, ev, dağ
  g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = MUREKKEP; g.lineWidth = 1.3; g.lineCap = 'round'; const dol = (r, f) => { g.fillStyle = r; g.beginPath(); f(); g.closePath(); g.fill(); g.stroke(); };
  const agacS = (x, y, cam) => cam ? dol('#2b9270', () => { g.moveTo(x, y - 11); g.lineTo(x + 5, y); g.lineTo(x - 5, y); }) : dol('#3f9a4a', () => g.arc(x, y - 5, 5, 0, TAU));
  const evS = (x, y, b = 1) => { dol('#fff6e0', () => g.rect(x - 4 * b, y - 5 * b, 8 * b, 5 * b)); dol('#f4694a', () => { g.moveTo(x - 6 * b, y - 5 * b); g.lineTo(x, y - 10 * b); g.lineTo(x + 6 * b, y - 5 * b); }); };
  for (let j = 0; j * 17 < h; j++) for (let i = 0; i * 17 < w; i++) { const x = (i + rast(i, j, 130) * .8) * 17, y = (j + rast(i, j, 131) * .8) * 17, X = M.x + x / HO, Z = M.y + y / HO; if (orman(X, Z) > .55 && rast(i, j, 132) < .6 && yakin(X, Z, 'yol')[0] > 90 && yakin(X, Z, 'su')[0] > 90) agacS(x, y, yuk(X, Z) > 520 || rast(i, j, 133) < .3); }
  const px = x => (x - M.x) * HO, py = y => (y - M.y) * HO;
  for (const n of V.nokta) if (n[0] === 'tepe') { const x = px(n[2]), y = py(n[3]); dol('#9aa7d6', () => { g.moveTo(x - 17, y + 8); g.lineTo(x, y - 18); g.lineTo(x + 17, y + 8); }); dol('#fff', () => { g.moveTo(x - 6, y - 8); g.lineTo(x, y - 18); g.lineTo(x + 6, y - 8); g.lineTo(x + 2, y - 5); g.lineTo(x - 1, y - 9); }); }
  for (const k of V.koy) if (k[0]) for (const [a, b] of kaba && k[0] > 1 ? [[0, 12]] : [[-9, 14], [3, 17], [13, 12]]) evS(px(k[2]) + a, py(k[3]) + b, k === DOG ? 1.5 : kaba ? .7 : 1);
  { const x = px(46190), y = py(46338); for (const a of [-12, -3]) { dol('#fff', () => g.rect(x + a, y - 24, 5, 24)); dol('#f4554a', () => g.rect(x + a, y - 20, 5, 5)); dol('#fff', () => g.arc(x + a + 8, y - 30, 5, 0, TAU)); } dol('#7cc0dc', () => { g.moveTo(x - 16, y + 4); g.lineTo(x - 16, y - 9); g.lineTo(x - 6, y - 3); g.lineTo(x - 6, y - 9); g.lineTo(x + 4, y - 3); g.lineTo(x + 4, y - 9); g.lineTo(x + 16, y - 3); g.lineTo(x + 16, y + 4); }); yaziS(g, 'Kardemir', x, y + 17); }
  { const n = V.nokta.find(q => q[0] === 'antik'); if (n) { const x = px(n[2]), y = py(n[3]); for (const a of [-8, -2, 4]) dol('#fff6e0', () => g.rect(x + a, y - 10, 3.5, 12)); dol('#ffe0a0', () => { g.moveTo(x - 11, y - 10); g.lineTo(x, y - 17); g.lineTo(x + 11, y - 10); }); } }
}
const haritaKur = () => bolgeCiz(IL, V.w, V.h, 120);
function cevreAl(yari, x = o.x, y = o.y) { if (CV && CV.yari === yari && Math.hypot(CV.ox - x, CV.oy - y) < yari * .55) return CV; CV = { c: cevre, x: Math.round(x - yari), y: Math.round(y - yari), HO: 1 / 20, yari, ox: x, oy: y }; bolgeCiz(CV, yari * 2, yari * 2, 40); return CV; }
function yaziS(g, ad, x, y) { g.font = '800 13px Overpass,"Trebuchet MS",sans-serif'; g.textAlign = 'center'; g.save(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeText(ad, x, y); g.fillStyle = MUREKKEP; g.fillText(ad, x, y); g.restore(); }
const oyuncuIsaret = (g, x, y, b) => { g.save(); g.translate(x, y); g.rotate(o.a); g.fillStyle = '#ffd23e'; g.strokeStyle = '#14202c'; g.lineWidth = b / 5; g.beginPath(); g.moveTo(b, 0); g.lineTo(-b * .75, -b * .7); g.lineTo(-b * .35, 0); g.lineTo(-b * .75, b * .7); g.closePath(); g.stroke(); g.fill(); g.restore(); };
let haritaIl = false, haritaM = null, haritaNokta = [];
function haritaAc(ac) {
  $('harita').hidden = !ac; tus.clear(); isaret = null; birak(); if (!ac) return; $('holcek').textContent = haritaIl ? 'Yakın çevre' : 'Bütün il';
  let M = IL; if (!haritaIl) { const x = o.x, y = o.y, yr = 9000; M = haritaAc.M && Math.hypot(haritaAc.M.ox - x, haritaAc.M.oy - y) < 2500 ? haritaAc.M : { c: document.createElement('canvas'), x: Math.round(x - yr), y: Math.round(y - yr), HO: 1 / 14, ox: x, oy: y }; if (M !== haritaAc.M) { bolgeCiz(M, yr * 2, yr * 2, 40); haritaAc.M = M; } }
  const HO = M.HO, c = $('buyuk'), w = M.c.width, h = M.c.height, g = c.getContext('2d'), f = w / Math.min(1000, innerWidth); c.width = w; c.height = h; g.drawImage(M.c, 0, 0); haritaM = M; haritaNokta = [];
  g.lineJoin = g.lineCap = 'round'; g.save(); g.scale(HO, HO); g.translate(-M.x, -M.y); g.strokeStyle = '#0b4a94'; g.lineWidth = 6.5 * f / HO; cizgiCiz(g, R); g.strokeStyle = '#ffd23e'; g.lineWidth = 3 * f / HO; cizgiCiz(g, R); g.restore();
  g.textAlign = 'center'; const sira = [...V.koy, ...(haritaIl ? [] : V.mah)].sort((a, b) => (b[1] === hedefY.ad) - (a[1] === hedefY.ad) || (b === DOG) - (a === DOG) || a[0] - b[0]), dolu = [];
  for (const k of sira) {
    const x = (k[2] - M.x) * HO, y = (k[3] - M.y) * HO, buyuk = k[0] < 2 || k === DOG || k[1] === hedefY.ad; if (x < 0 || y < 0 || x > w || y > h) continue; haritaNokta.push([x, y, k[1]]); const b = (buyuk ? 21 : 14) * f, go = o.gez.includes(k[1]); g.fillStyle = go ? '#0b4a94' : '#fff'; g.strokeStyle = '#14202c'; g.lineWidth = 2 * f; g.beginPath(); g.arc(x, y, (buyuk ? 7 : 4) * f, 0, TAU); g.fill(); g.stroke();
    g.font = `${buyuk ? 800 : 600} ${b}px Overpass,"Trebuchet MS",sans-serif`; const gw = g.measureText(k[1]).width / 2, X = kis(x, gw + 6, w - gw - 6), Y = y - 10 * f, q = [X - gw, Y - b, X + gw, Y]; if (dolu.some(d => q[0] < d[2] && q[2] > d[0] && q[1] < d[3] && q[3] > d[1])) continue; dolu.push(q);
    g.lineWidth = 4 * f; g.strokeStyle = '#ffffffe0'; g.strokeText(k[1], X, Y); g.fillStyle = '#14202c'; g.fillText(k[1], X, Y);
  }
  oyuncuIsaret(g, (o.x - M.x) * HO, (o.y - M.y) * HO, 17 * f); $('hyazi').textContent = `Gitmek istediğin köye dokun. Gördüğün yer: ${o.gez.filter(x => x[0] !== '*').length}/${V.koy.length}`;
  $('harita').scrollTop = (o.y - M.y) * HO * c.clientWidth / w - innerHeight / 2 + 60; $('hkapat').focus({ preventScroll: true });
}
const mg = $('mini').firstChild.getContext('2d');
function gosterge() {
  const kalan = Math.max(0, TOPLAM - o.s) + (o.uzak > 90 ? o.uzak : 0); $('kalan').textContent = o.bitti ? hedefY.ad : `${hedefY.ad} ${tr(kalan / 1000, 1)} km`;
  let e = 1e9, y = ''; for (const L of [V.koy, V.mah]) for (const k of L) { const d = Math.hypot(k[2] - o.x, k[3] - o.y); if (d < e) { e = d; y = k[1]; } } $('nerede').textContent = `${y} yakını, ${tr(yuk(o.x, o.y))} m${o.icer ? '. At su içiyor' : ''}`;
  $('sayim').textContent = `Meyve ${o.yenen.length}, engel ${o.atla}`; $('yolc').firstChild.style.width = o.s / TOPLAM * 100 + '%'; $('enerji').firstChild.style.width = o.guc + '%'; $('enerji').classList.toggle('az', o.guc < 25);
  const d = Math.floor(o.saat * 60) % 1440; $('saat').textContent = `${String(d / 60 | 0).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`;
  mg.fillStyle = '#7b8a58'; mg.fillRect(0, 0, 224, 224); const s = 150, M = cevreAl(5000); mg.save(); mg.translate(112, 112); mg.scale(224 / s, 224 / s); mg.scale(M.HO, M.HO); mg.translate(-o.x, -o.y); mg.drawImage(M.c, M.x, M.y, M.yari * 2, M.yari * 2); mg.strokeStyle = '#ffd23e'; mg.lineWidth = 75; mg.lineJoin = 'round'; cizgiCiz(mg, R); mg.restore(); oyuncuIsaret(mg, 112, 112, 15);
}

// ---------- Akış ----------
function goster(ilk) { if (gozden) binici.ciz(o, tur, ilk ? 0 : goster.dt || .016, arabalar, { bak: bak ?? o.a, bakD, arka: kamera === 'arka', cigne, yenen, sure: ilk ? 900 : 6 }); else ciz(!!ilk); }
const KAMERA = { goz: 'Kamera: binici', arka: 'Kamera: arkadan', kus: 'Kamera: kuşbakışı' };
function gorusSec(k) {
  kamera = binici ? k : 'kus'; gozden = kamera !== 'kus'; tuval.hidden = gozden; $('uc').hidden = !gozden; $('yakin').hidden = gozden; $('gorus').textContent = KAMERA[kamera]; isaret = null; bak = null; bakD = bakSure = 0;
  try { localStorage.setItem('doglacik-gorus', kamera); } catch { /* tercih kaydedilemezse sorun değil */ }
  parca.clear(); if (gozden) { binici.boyut(); binici.sifirla(); } goster(true);
}
const sonrakiKamera = () => gorusSec({ goz: 'arka', arka: 'kus', kus: 'goz' }[kamera]);
const kaydet = () => { try { localStorage.setItem('karabuk-at', JSON.stringify(o)); } catch { /* kayıt yoksa oyun yine çalışır */ } };
const rotaKaydet = () => { try { localStorage.setItem('karabuk-rota', JSON.stringify({ hedef: hedefY.ad, bas: basAd, R: R.map(Math.round) })); } catch { /* aynı */ } };
// Kayıt. Yalnızca Doğlacık yolunu içeren ilk sürümün kaydı da yeni haritadaki yerine taşınır.
function yukle() { try { let k = JSON.parse(localStorage.getItem('karabuk-at')); const r = JSON.parse(localStorage.getItem('karabuk-rota')); if (k && r && yerBul(r.hedef) && r.R?.length > 3) { hedefY = yerBul(r.hedef); basAd = r.bas; rotaKoy(r.R); } else { k = JSON.parse(localStorage.getItem('doglacik-yolu')); if (k) { k.x += 32743; k.y += 41089; k.yenen = []; k.s = rotaBul(k.x, k.y, 1e9)[0]; } } return k && [k.x, k.y, k.a, k.guc, k.saat, k.s, k.yol].every(Number.isFinite) && Array.isArray(k.gez) ? { ...yeniOyun(), ...k, v: 0, z: 0, vz: 0, oto: false } : null; } catch { return null; } }
function otoYap(v) { if (o.oto === v) return; if (v) { birak(); bakSure = 0; } o.oto = v; $('oto').setAttribute('aria-pressed', v); }
function basla(k) { o = k; bak = null; bakD = bakSure = 0; birak(); yenen = new Set(o.yenen); cigne = 0; oynuyor = true; arabalar = []; urk = 0; sesKur(); $('basla').hidden = $('son').hidden = $('sec').hidden = true; rotaKaydet(); binici?.temizle(); $('oyunUst').hidden = false; $('oto').setAttribute('aria-pressed', false); arabalar = []; parca.clear(); binici?.sifirla(); goster(true); if (!o.yol) levha(basAd, `${hedefY.ad} ${tr(TOPLAM / 1000)} km. Noktalı izi takip et.`, 5000); }
// Yeni hedef: oyun sürüyorsa atın durduğu yerden, başlangıçta seçilen merkezden yol çizilir
function hedefSec(ad) {
  const y = yerBul(ad); if (!y) return; const b = oynuyor ? { ad: '', nx: o.x, ny: o.y } : yerBul($('nereden').value), q = yolAl(b, y); $('sec').hidden = true; haritaAc(false);
  if (!q) { levha(ad, 'Buraya bağlı bir yol bulunamadı', 3000); return; } hedefY = y;
  if (!oynuyor) { basAd = b.ad; rotaKoy(q); basla(yeniOyun()); return; }
  rotaKoy(q); Object.assign(o, { s: 0, uzak: 0, bitti: false, cikis: o.saat, yol: .1, atla: 0, yenen: [] }); yenen = new Set(); $('son').hidden = true; rotaKaydet(); kaydet(); parca.clear(); binici?.temizle(); goster(true); gosterge(); levha(ad, `${tr(TOPLAM / 1000, 1)} km. Noktalı izi takip et.`, 4000);
}
let secIl = '';
function secAc(ac) { $('sec').hidden = !ac; tus.clear(); birak(); if (ac) { secListe(); $('ara').focus({ preventScroll: true }); } }
const sade = s => s.toLocaleLowerCase('tr-TR').replace(/[ıİ]/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function secListe() {
  const a = sade($('ara').value.trim()), n = oynuyor ? o : (y => ({ x: y.x, y: y.y }))(yerBul($('nereden').value)), uz = y => Math.hypot(y.x - n.x, y.y - n.y), ON = ['Doğlacık', 'Karabük', 'Safranbolu', 'Eskipazar', 'Yenice', 'Eflani', 'Ovacık', 'Hadrianopolis', 'İncekaya Su Kemeri'];
  $('ilceler').replaceChildren(...['', 'Merkez', 'Safranbolu', 'Eskipazar', 'Yenice', 'Eflani', 'Ovacık', 'gez'].map(i => { const b = document.createElement('button'); b.textContent = i === 'gez' ? 'Gezilecek' : i || 'Hepsi'; b.setAttribute('aria-pressed', secIl === i); b.onclick = () => { secIl = i; secListe(); }; return b; }));
  const L = YERLER.filter(y => (!secIl || (secIl === 'gez' ? y.tur === 4 : y.il === secIl)) && (!a || sade(y.ad).includes(a))), sr = y => (a && sade(y.ad).startsWith(a) ? -1e7 : 0) + (!a && !secIl && ON.includes(y.ad) ? ON.indexOf(y.ad) - 100 : y.tur === 3 && !a ? 1e6 + uz(y) : uz(y)); L.sort((p, q) => sr(p) - sr(q));
  $('liste').replaceChildren(...L.slice(0, 80).map(y => { const b = document.createElement('button'), s = document.createElement('span'); b.textContent = y.ad; s.textContent = `${y.tur === 3 ? 'mahalle, ' : ''}${y.il}, kuş uçuşu ${tr(uz(y) / 1000)} km`; b.append(s); b.onclick = () => hedefSec(y.ad); return b; }));
  $('say').textContent = L.length ? L.length > 80 ? `${L.length} yer var, ilk 80'i görünüyor. Adını yazarak ara.` : `${L.length} yer` : 'Bu adla bir yer yok. Başka türlü yazmayı dene.';
}
function bitir() {
  o.bitti = true; otoYap(false); birak(); o.v = 0; kaydet(); const d = Math.round((o.saat - (o.cikis ?? 8.5)) * 60); if (!o.gez.includes(hedefY.ad) && hedefY.tur < 3) o.gez.push(hedefY.ad); $('sonad').textContent = `${hedefY.ad}: vardın`;
  $('ozet').textContent = `${tr(o.yol / 1000, 1)} km yol yaptın, yolculuk ${Math.floor(d / 60)} saat ${d % 60} dakika sürdü. ${o.gez.filter(x => x[0] !== '*').length} yerden geçtin, ${o.atla} engel atladın, atın ${o.yenen.length} meyve yedi.`; $('son').hidden = false; $('gez').focus();
}
const TUS = { ArrowUp: 'ust', KeyW: 'ust', ArrowDown: 'alt', KeyS: 'alt', ArrowLeft: 'sol', KeyA: 'sol', ArrowRight: 'sag', KeyD: 'sag', ShiftLeft: 'kos', ShiftRight: 'kos' };
addEventListener('keydown', e => { if (!oynuyor) return; if (!$('sec').hidden) { if (e.code === 'Escape') secAc(false); return; } if (e.code === 'KeyV' && !e.repeat && binici) return sonrakiKamera(); if (e.code === 'KeyM' && !e.repeat) return haritaAc($('harita').hidden); if (e.code === 'Escape') return haritaAc(false); if (!$('harita').hidden || !$('son').hidden) return; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) zipla(); return; } const t = TUS[e.code]; if (t) { tus.add(t); e.preventDefault(); } });
addEventListener('keyup', e => tus.delete(TUS[e.code]));
addEventListener('blur', () => { tus.clear(); isaret = null; bakan = null; birak(); });
tuval.onpointerdown = e => { birak(); isaret = { x: e.clientX, y: e.clientY }; tuval.setPointerCapture(e.pointerId); };
tuval.onpointermove = e => { if (isaret) isaret = { x: e.clientX, y: e.clientY }; };
tuval.onpointerup = tuval.onpointercancel = () => isaret = null;
// 3B görünümde ekranı kaydırmak etrafa baktırır
const uc = $('uc');
uc.onpointerdown = e => { if (bakan) return; bakan = { id: e.pointerId, x: e.clientX, y: e.clientY }; uc.setPointerCapture(e.pointerId); };
uc.onpointermove = e => { if (!bakan || bakan.id !== e.pointerId) return; bak = (bak ?? o.a) + (e.clientX - bakan.x) * .006; bakD = kis(bakD - (e.clientY - bakan.y) * .004, -.35, .35); bakan.x = e.clientX; bakan.y = e.clientY; bakSure = 2; };
uc.onpointerup = uc.onpointercancel = e => { if (bakan?.id === e.pointerId) bakan = null; };
// Yön konsolu: halkanın içinde yön ve hız, öndeki koşu simgesinde bırakılırsa dörtnala kilitlenir
const kc = $('cubuk'), CR = 56;
function cubukCiz() { const k = cubuk ? cubuk.kos : kilit, x = k || !cubuk ? 0 : cubuk.px, y = k ? -98 : cubuk ? cubuk.py : 0; $('topuz').style.transform = `translate(${x}px,${y}px)`; kc.classList.toggle('kos', !!k); kc.classList.toggle('kilit', kilit); }
function birak() { cubuk = null; kilit = false; cubukCiz(); }
function cubukAl(e) {
  const b = $('halka').getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2, d = Math.hypot(x, y) || 1, k = Math.min(1, CR / d), kos = y < -72 && Math.abs(x) < 46;
  cubuk = { id: e.pointerId, x: kos ? 0 : x / d, y: kos ? -1 : y / d, m: Math.min(1, d / CR), px: x * k, py: y * k, kos, donus: .7 }; cubukCiz();
}
kc.onpointerdown = e => { e.preventDefault(); if (cubuk) return; kilit = false; kc.setPointerCapture(e.pointerId); cubukAl(e); };
kc.onpointermove = e => { if (cubuk?.id === e.pointerId) cubukAl(e); };
kc.onpointerup = e => { if (cubuk?.id !== e.pointerId) return; kilit = cubuk.kos; cubuk = null; cubukCiz(); };
kc.onpointercancel = e => { if (cubuk?.id === e.pointerId) birak(); };
$('gorus').onclick = () => { sonrakiKamera(); $('gorus').blur(); };
$('zip').onpointerdown = e => { e.preventDefault(); zipla(); }; $('zip').onclick = e => { if (!e.detail) zipla(); };
$('dort').onclick = () => { dort = !dort; $('dort').setAttribute('aria-pressed', dort); $('dort').blur(); };
$('oto').onclick = () => { otoYap(!o.oto); $('oto').blur(); };
$('yakin').onclick = () => { zoom = (zoom + 1) % 3; $('yakin').textContent = zoom === 2 ? 'Yakınlaş' : 'Uzaklaş'; boyut(); parca.clear(); ciz(true); $('yakin').blur(); };
$('ses').onclick = () => { sesAcik = !sesAcik; $('ses').setAttribute('aria-pressed', sesAcik); $('ses').textContent = sesAcik ? 'Ses açık' : 'Ses kapalı'; $('ses').blur(); };
$('mini').onclick = () => haritaAc(true); $('hkapat').onclick = () => haritaAc(false);
$('yeni').onclick = () => hedefSec('Doğlacık'); $('baska').onclick = $('yersec').onclick = $('bastan').onclick = () => secAc(true); $('skapat').onclick = () => secAc(false); $('ara').oninput = secListe; $('ara').onkeydown = e => { if (e.key === 'Enter') $('liste').firstChild?.click(); };
$('holcek').onclick = () => { haritaIl = !haritaIl; haritaAc(true); };
$('buyuk').onclick = e => { const b = $('buyuk').getBoundingClientRect(), k = $('buyuk').width / b.width, x = (e.clientX - b.left) * k, y = (e.clientY - b.top) * k; let en = 26 * k, ad = ''; for (const [a, c, n] of haritaNokta) { const d = Math.hypot(a - x, c - y); if (d < en) { en = d; ad = n; } } if (ad) hedefSec(ad); };
$('nereden').replaceChildren(...['Karabük', 'Safranbolu', 'Eskipazar', 'Yenice', 'Eflani', 'Ovacık', 'Doğlacık'].map(a => new Option(a, a))); $('nereden').onchange = () => { if (!$('sec').hidden) secListe(); }; $('gez').onclick = () => { $('son').hidden = true; };
addEventListener('resize', () => { boyut(); parca.clear(); binici?.boyut(); goster(true); });
addEventListener('pagehide', () => oynuyor && kaydet());
const kayit = yukle(); if (kayit) { $('devam').hidden = false; $('devam').textContent = `Devam et: ${hedefY.ad}`; $('yeni').className = ''; $('devam').onclick = () => basla(kayit); o = kayit; }
boyut(); haritaKur();
try { if (window.THREE) binici = BINICI({ V, yuk, orman, zemin, ev, EH, camiler, koyCami, kuleler, simge, duvar: (x, y) => { if (binada(x, y, 1.6)) return true; const e = ev(Math.floor(x / EH), Math.floor(y / EH)); return !!e && icinde(e.p, x, y); }, binalar: (i, j) => bnParca.get(i + '|' + j) || [], parcaCiz, agaclar, rotaNokta, get TOPLAM() { return TOPLAM; }, bosluk, engelAl, get meyveler() { return meyveler; }, get meyveAgac() { return meyveAgac; }, anit: BINA.anit, it, kis, kar, rast, tuval: $('uc') }); } catch (e) { console.warn('3B görünüm açılamadı', e); }
$('gorus').hidden = !binici; $('ucyok').hidden = !!binici;
let tercih = null; try { tercih = localStorage.getItem('doglacik-gorus'); } catch { /* varsayılan görünüm kullanılır */ } gorusSec(KAMERA[tercih] ? tercih : 'goz');
let son = 0, sayac = 0, kSaat = 0;
function kare(t) {
  const dt = Math.min(.05, (t - son) / 1000 || 0); son = t;
  if (oynuyor && $('harita').hidden && $('son').hidden && $('sec').hidden) { adim(dt); goster.dt = dt; goster(); if (++sayac % 6 === 0) gosterge(); if ((kSaat += dt) > 5) { kSaat = 0; kaydet(); } }
  requestAnimationFrame(kare);
}
requestAnimationFrame(kare);
document.fonts?.ready.then(() => { if (!oynuyor && !gozden) ciz(true); });
globalThis.OYUN = { get yon() { return { bak, bakD, kilit, cubuk }; }, get binici() { return binici; }, get tur() { return tur; }, goster, gorusSec, zipla, engelAl, rotaEngel, YERLER, yolBul, yerBul, hedefSec, haritaAc, AG, get R() { return R; }, get o() { return o; }, adim, ciz, gosterge, parcaCiz, get TOPLAM() { return TOPLAM; }, get arabalar() { return arabalar; } };
}
