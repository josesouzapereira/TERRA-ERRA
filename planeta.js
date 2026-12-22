/* =====================================================================
   TERRA ERRA · planeta
   Lugares, objetos (pato, fuselo, alfinete) e contas de verdade: onde está
   o Sol agora, a que velocidade a Terra corre e o que há do outro lado.
   ===================================================================== */
import {gl, fazObjeto, abreCidades, Placas, vet, lim, RAD} from './motor.js';

export const LUGARES = [
  {nome: 'Everest', lat: 27.99, lon: 86.93, num: '8.849 m', txt: 'O ponto mais alto acima do mar. E ainda crescendo.'},
  {nome: 'Fossa das Marianas', lat: 11.37, lon: 142.59, num: '10.935 m', txt: 'O fundo do fundo do mar. Cabe um Everest em pé e ainda sobram dois quilômetros de água por cima.'},
  {nome: 'Vale da Morte', lat: 36.46, lon: -116.87, num: '56,7 °C', txt: 'Recorde de calor no ar, medido na Califórnia em 10 de julho de 1913.'},
  {nome: 'Vostok', lat: -78.46, lon: 106.84, num: '−89,2 °C', txt: 'Recorde de frio, medido na estação russa da Antártida em 21 de julho de 1983.'},
  {nome: 'Rio Amazonas', lat: -0.6, lon: -51, num: '209 mil m³/s', txt: 'Despeja no mar mais água que os sete rios seguintes da lista somados.'},
  {nome: 'Arica', lat: -18.48, lon: -70.32, num: '0,76 mm', txt: 'A menor média de chuva por ano já registrada. É no Chile, e o mar fica na frente.'},
  {nome: 'Mawsynram', lat: 25.3, lon: 91.58, num: 'Quase 12 m', txt: 'De chuva por ano, na Índia. É a maior média do mundo.'},
  {nome: 'Antártida', lat: -84, lon: 60, num: '14 milhões de km²', txt: 'O maior deserto do mundo é de gelo. Quase não neva: o que cai não derrete.'},
  {nome: 'Lago Baikal', lat: 53.5, lon: 108.2, num: '1.642 m', txt: 'O lago mais fundo. Guarda perto de um quinto da água doce líquida da superfície.'},
  {nome: 'Ponto Nemo', lat: -48.88, lon: -123.39, num: '2.688 km', txt: 'O lugar do oceano mais longe de qualquer terra. Às vezes o vizinho mais próximo está na Estação Espacial.'},
  {nome: 'Mar Morto', lat: 31.5, lon: 35.48, num: 'Mais de 430 m', txt: 'Abaixo do nível do mar. É a margem mais baixa do planeta, e continua descendo.'},
  {nome: 'Salto Ángel', lat: 5.97, lon: -62.54, num: '979 m', txt: 'A cachoeira mais alta, na Venezuela. Boa parte da água vira névoa no caminho.'},
  {nome: 'Dorsal do Atlântico', lat: 1, lon: -27, num: '65.000 km', txt: 'A maior cordilheira do planeta dá a volta no mundo quase toda debaixo d’água. Aqui ela separa Brasil e África.'},
  {nome: 'Grande Barreira', lat: -18.3, lon: 147.7, num: '2.300 km', txt: 'A maior construção feita por seres vivos é de coral, na Austrália.'},
  {nome: 'Chimborazo', lat: -1.47, lon: -78.82, num: '6.384 km', txt: 'Do centro da Terra até o topo. Ninguém está mais longe do miolo do planeta que quem sobe aqui.'},
  {nome: 'Tristão da Cunha', lat: -37.07, lon: -12.31, num: '2.440 km', txt: 'Até o vizinho habitado mais próximo, a ilha de Santa Helena. É a vila mais isolada do mundo.'},
  {nome: 'Ponta do Seixas', lat: -7.15, lon: -34.79, num: 'Extremo leste', txt: 'O ponto mais a leste do continente americano fica em João Pessoa. Dali até a África são uns 2.900 km.'},
  {nome: 'Kiritimati', lat: 1.87, lon: -157.4, num: 'UTC+14', txt: 'Um dos primeiros lugares habitados a virar o ano. Às 7 da manhã do dia 31 em Brasília, lá já é dia 1º.'},
];

/* ---------------------------------------------------------------- céu */
const dias = t => t / 864e5 + 2440587.5 - 2451545;
/* direção do Sol em coordenadas do globo */
export function sol(t) {
  const n = dias(t),
    L = (280.46 + 0.9856474 * n) * RAD,
    g = (357.528 + 0.9856003 * n) * RAD,
    l = L + (1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD,
    e = 23.439 * RAD,
    ar = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)),
    de = Math.asin(Math.sin(e) * Math.sin(l)),
    gst = (18.697374558 + 24.06570982441908 * n) * 15 * RAD,
    lo = ar - gst;
  return [Math.cos(de) * Math.cos(lo), Math.cos(de) * Math.sin(lo), Math.sin(de)];
}
/* velocidade da Terra na órbita agora, em km/s (mais rápida em janeiro, mais lenta em julho) */
export function orbita(t) {
  const g = (357.528 + 0.9856003 * dias(t)) * RAD,
    r = 1.00014 - 0.01671 * Math.cos(g) - 0.00014 * Math.cos(2 * g);
  return 29.7847 * Math.sqrt(2 / r - 1);
}
/* velocidade do chão, em km/h, no elipsoide */
export const chao = la => {
  const f = la * RAD,
    N = 6378.137 / Math.sqrt(1 - 0.00669438 * Math.sin(f) ** 2);
  return ((2 * Math.PI * N * Math.cos(f)) / 86164.1) * 3600;
};
export const rotulo = (lo, la) => `${Math.round(Math.abs(la))}° ${la < 0 ? 'S' : 'N'}, ${Math.round(Math.abs(lo))}° ${lo < 0 ? 'O' : 'L'}`;
const volta = lo => ((((lo + 180) % 360) + 360) % 360) - 180;

/* ---------------------------------------------------------------- cidades */
const MARES = [
  ['mar das Filipinas', 122, 148, 5, 34],
  ['mar da China Meridional', 105, 122, 0, 23],
  ['mar do Japão', 128, 142, 35, 48],
  ['mar do Caribe', -88, -60, 9, 21],
  ['golfo do México', -98, -81, 21, 31],
  ['mar Mediterrâneo', -5, 36, 30, 46],
  ['mar da Arábia', 50, 77, 5, 25],
  ['baía de Bengala', 80, 98, 5, 23],
  ['mar de Coral', 146, 165, -26, -9],
  ['mar da Tasmânia', 148, 170, -45, -28],
  ['golfo da Guiné', -8, 10, -3, 6],
];
export const infoLugar = {
  L: [],
  async abre() {
    const j = await fetch('dados/cidades.json').then(r => r.json()),
      b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
      ps = new Int16Array(b(j.pos).buffer),
      pop = b(j.pop),
      nm = j.nomes.split('|'),
      uf = j.uf.split('|');
    let pais;
    try {
      pais = new Intl.DisplayNames(['pt-BR'], {type: 'region'});
    } catch {}
    this.terra = b(j.terra);
    this.L = nm.map((n, i) => ({n, u: i < j.br ? uf[i] : pais?.of(uf[i]) || uf[i], lon: ps[i * 2] / 180, lat: ps[i * 2 + 1] / 180, p: pop[i], k: semAcento(n), br: i < j.br}));
    const cap = new Set(j.cap),
      d = [];
    this.L.forEach((c, i) => {
      if (cap.has(i)) c.p = Math.max(c.p, 200);
      if (c.p > 60) d.push(c.lon * RAD, c.lat * RAD, (c.p / 255) ** 1.6, 0);
    });
    if (gl) abreCidades(new Float32Array(d));
  },
  busca(q) {
    const k = semAcento(q).replace(/^sao (.)/, 'sao $1').replace('nova york', 'nova iorque').trim();
    if (k.length < 2) return [];
    return this.L.filter(c => c.k.startsWith(k) || c.k.includes(' ' + k))
      .map(c => [c, c.p + (c.br ? 62 : 0) + (c.k.startsWith(k) ? 60 : 0) + (c.k == k ? 90 : 0)])
      .sort((a, b) => b[1] - a[1])
      .map(c => c[0])
      .slice(0, 5);
  },
  ehTerra(lo, la) {
    if (!this.terra) return false;
    const x = Math.floor(volta(lo) + 180) % 360,
      y = lim(Math.floor(90 - la), 0, 179),
      i = y * 360 + x;
    return (this.terra[i >> 3] >> (7 - (i & 7))) & 1;
  },
  perto(lo, la) {
    const v = vet(lo, la);
    let m = -1,
      r = null;
    for (const c of this.L) {
      const u = vet(c.lon, c.lat),
        d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
      if (d > m) {
        m = d;
        r = c;
      }
    }
    return {c: r, km: Math.acos(lim(m, -1, 1)) * 6371};
  },
  /* nome do que existe ali: "no mar das Filipinas", "perto de Manaus" */
  nome(lo, la) {
    lo = volta(lo);
    if (this.L.length) {
      const p = this.perto(lo, la);
      if (p.km < 60 || (this.ehTerra(lo, la) && p.km < 1200)) return 'perto de ' + p.c.n;
    }
    const m = MARES.find(m => lo > m[1] && lo < m[2] && la > m[3] && la < m[4]);
    if (m) return m[0];
    if (la > 67) return 'oceano Ártico';
    if (la < -60) return this.ehTerra(lo, la) ? 'gelo da Antártida' : 'oceano Antártico';
    if (lo > (la > 0 ? -82 : -68) && lo < 20) return 'oceano Atlântico';
    if (lo >= 20 && lo < (la > 0 ? 100 : 130)) return 'oceano Índico';
    return 'oceano Pacífico';
  },
  mar(lo, la) {
    const n = this.nome(lo, la);
    return n.startsWith('perto') ? n : (n.startsWith('baía') ? 'na ' : 'no ') + n;
  },
  /* onde esse chão estava há t milhões de anos */
  antes(lo, la, t) {
    if (!Placas.v) return; // sem 3D o modelo de placas nem é baixado
    const r = Placas.antes(vet(lo, la), t);
    return r && {lon: Math.atan2(r[1], r[0]) / RAD, lat: Math.asin(lim(r[2], -1, 1)) / RAD};
  },
};
export const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/* ---------------------------------------------------------------- objetos */
const Malha = () => ({v: [], i: []});
/* esferoide: centro, raios, cor, deformação opcional */
function bola(m, c, r, cor, f, nu = 22, nv = 14, asa = 0) {
  const b = m.v.length / 8,
    ps = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const a = (i / nu) * Math.PI * 2,
        t = (j / nv) * Math.PI;
      let p = [Math.sin(t) * Math.cos(a) * r[0], Math.cos(t) * r[1], Math.sin(t) * Math.sin(a) * r[2]];
      if (f) p = f(p);
      ps.push(p.map((x, k) => x + c[k]));
    }
  const N = ps.map(() => [0, 0, 0]),
    t = [];
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i,
        q = a + nu + 1;
      t.push(a, a + 1, q, a + 1, q + 1, q);
    }
  for (let k = 0; k < t.length; k += 3) {
    const [a, b2, c2] = [ps[t[k]], ps[t[k + 1]], ps[t[k + 2]]],
      u = b2.map((x, i) => x - a[i]),
      w = c2.map((x, i) => x - a[i]),
      n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (let q = 0; q < 3; q++) n.forEach((x, i) => (N[t[k + q]][i] += x));
  }
  // costura
  for (let j = 0; j <= nv; j++) {
    const a = j * (nu + 1),
      z = a + nu;
    for (let i = 0; i < 3; i++) N[a][i] = N[z][i] = N[a][i] + N[z][i];
  }
  ps.forEach((p, k) => {
    const n = N[k],
      l = Math.hypot(...n) || 1;
    m.v.push(...p, ...n.map(x => x / l), cor, asa);
  });
  m.i.push(...t.map(x => x + b));
}
export function fazPato() {
  const m = Malha();
  bola(m, [0, 0.36, 0], [0.66, 0.4, 0.45], 0, ([x, y, z]) => [x, y + (x < -0.2 ? (x + 0.2) ** 2 * 1.7 : 0) - (y < -0.2 ? (y + 0.2) * 0.6 : 0), z * (x < -0.3 ? 1 - (-x - 0.3) * 1.3 : 1)], 30, 20);
  bola(m, [0.4, 0.98, 0], [0.33, 0.32, 0.31], 0, null, 26, 18);
  bola(m, [0.76, 0.9, 0], [0.22, 0.075, 0.16], 1, ([x, y, z]) => [x, y + (x > 0 ? x * 0.25 : 0), z], 18, 10);
  bola(m, [0.74, 0.85, 0], [0.17, 0.05, 0.12], 1, null, 16, 8);
  for (const s of [1, -1]) {
    bola(m, [0.55, 1.07, 0.23 * s], [0.055, 0.07, 0.045], 2, null, 12, 8);
    bola(m, [-0.08, 0.42, 0.4 * s], [0.36, 0.2, 0.09], 0, ([x, y, z]) => [x, y + (x < 0 ? x * x * 0.9 : 0), z], 20, 12);
  }
  fazObjeto('pato', m.v, m.i);
}
/* fuselo visto de cima: corpo cheio, bico comprido levemente curvado, asa em foice com três faixas de pena */
export function fazFuselo() {
  const m = Malha();
  bola(m, [0, -0.02, 0.03], [0.125, 0.4, 0.11], 0, ([x, y, z]) => [x * (y > 0.1 ? 1 - (y - 0.1) * 1.3 : 1 + (y + 0.1) * 0.5), y, z], 20, 20);
  bola(m, [0, -0.04, 0.085], [0.08, 0.3, 0.07], 3, ([x, y, z]) => [x * (1 - Math.abs(y) * 0.8), y, z], 16, 16);
  bola(m, [0, 0.43, 0.05], [0.074, 0.1, 0.072], 0, null, 16, 12);
  bola(m, [0, 0.44, 0.095], [0.045, 0.085, 0.04], 3, null, 12, 10);
  bola(m, [0, 0.67, 0.05], [0.02, 0.21, 0.018], 2, ([x, y, z]) => [x * (1 - (y + 0.21) * 1.7) + y * y * 0.12, y, z], 10, 14);
  /* lâminas: cada seção tem [x, frente, trás, 1ª faixa, 2ª faixa, cor da 3ª] */
  const lam = (pts, cores, z, asa) => {
    for (const s of [1, -1])
      for (let f = 0; f < 3; f++) {
        const b = m.v.length / 8;
        pts.forEach(([x, fr, tr, a, c, k]) => {
          const q = [fr, mix(fr, tr, a), mix(fr, tr, c), tr];
          for (const j of [f, f + 1]) m.v.push(x * s, q[j], z + 0.03 * Math.sin((Math.PI * (q[j] - tr)) / (fr - tr || 1)), 0.1 * s, (q[j] - (fr + tr) / 2) * 1.5, 1, (k && k[f]) ?? cores[f], asa);
        });
        for (let k = 0; k < pts.length - 1; k++) {
          const a = b + k * 2,
            d = a + 2;
          s > 0 ? m.i.push(a, a + 1, d, d, a + 1, d + 1) : m.i.push(a, d, a + 1, d, d + 1, a + 1);
        }
      }
  };
  const E = [2, 2, 2],
    dente = i => (i % 2 ? 0.018 : -0.006);
  const asa = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22,
      x = 0.05 + t * 1.17;
    // bordo de ataque sobe até o punho e desce na mão; bordo de fuga côncavo
    const pun = 0.4,
      m2 = (t - pun) / (1 - pun),
      fr = t < pun ? 0.17 + 0.17 * Math.sin((t / pun) * Math.PI * 0.5) : 0.34 - 0.43 * Math.pow(m2, 1.7),
      tr = t < pun ? -0.17 + 0.09 * Math.pow(t / pun, 1.6) + dente(i) : -0.08 - 0.02 * m2 + 0.11 * m2 * (1 - m2) + dente(i) * (1 - t);
    const s = [x, fr, Math.min(tr, fr - 0.004), 0.34, 0.78];
    if (t > 0.6) {
      asa.push([...s]);
      s.push(E);
    }
    asa.push(s);
  }
  lam(asa, [3, 1, 2], 0.05, 1);
  lam(
    [
      [0, -0.3, -0.66, 0.4, 0.8],
      [0.06, -0.3, -0.655, 0.4, 0.8],
      [0.12, -0.31, -0.63, 0.4, 0.8],
      [0.17, -0.33, -0.58, 0.4, 0.8],
    ],
    [1, 1, 2],
    0.02,
    0,
  );
  fazObjeto('fuselo', m.v, m.i);
}
const mix = (a, b, t) => a + (b - a) * t;
export function fazAlfinete() {
  const m = Malha();
  // gota: ponta em y = 0, cabeça redonda em cima
  bola(m, [0, 0, 0], [1, 1, 1], 0, ([x, y, z]) => {
    const t = Math.acos(lim(-y, -1, 1)),
      r = 0.66 * Math.sin(t) * Math.pow(Math.sin(t / 2), 1.7),
      k = Math.hypot(x, z) || 1;
    return [(x / k) * r, 0.8 + y * 0.8, (z / k) * r];
  }, 30, 34);
  bola(m, [0, 1.08, 0.34], [0.19, 0.19, 0.16], 1, null, 20, 14);
  fazObjeto('alfinete', m.v, m.i);
}
