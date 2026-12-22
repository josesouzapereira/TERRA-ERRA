/* =====================================================================
   TERRA ERRA · roteiro
   Cada cena é uma folha do atlas. A rolagem vira a folha em torno do eixo
   da Terra e acelera: de 2 milímetros por ano a 107 mil quilômetros por hora.
   ===================================================================== */
import * as M from './motor.js';
import {CORES} from './cores.js';
import {LUGARES, fazPato, fazFuselo, fazAlfinete, infoLugar, orbita, sol, rotulo, chao, semAcento} from './planeta.js';
const {V, lim, mist, suave, linha, mola, RAD, dedo, Letras, fileira, naTela, Placas, Terra} = M;

const $ = s => document.querySelector(s),
  $$ = s => [...document.querySelectorAll(s)];
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
const TAU = Math.PI * 2;

/* ---------------------------------------------------------------- estado */
export const S = {
  solto: 0, // 0 = com o T no lugar, tudo para; 1 = sem o T, tudo erra
  freio: true,
  tempo: 0, // só anda quando está solto
  nasce: 0, // abertura, as letras: 0 a 1
  globo: 0, // abertura, o planeta: 0 a 1
  giro: 0,
  y: 0,
  vel: 0,
  livre: {lon: -52, lat: -12, vlon: 0, lugar: null, preso: false},
  agulha: {d: 0, v: 0, preso: false}, // desvio que a mão dá no globo; volta como agulha de bússola
  casa: null, // lugar da pessoa
  furo: {r: 0, alvo: 0, x: 0, y: 0},
  rec: 0,
};
const P = {w: 0, h: 0, pe: true, topo: 62, x0: 18, lar: 0, base: 150}; // medidas da folha

/* ---------------------------------------------------------------- letra */
/* a letra é ilha: afunda (q = 0) e emerge (q = 1) */
const ilha = (l, q) => {
  l.niv = (1 - lim(q)) * 0.29 * l.h;
  l.peso *= suave(0, 0.18, q);
  return l;
};
const todas = (ls, q, atraso = 0.5) => ls.forEach((l, i) => ilha(l, lim((q - (atraso * i) / Math.max(ls.length, 1)) / (1 - atraso + 1e-4))));
/* solta, cada letra deriva como placa: gira um pouco e abre mar em volta */
function deriva(ls, k = 1, sem = 0) {
  const s = S.solto * k,
    t = S.tempo;
  ls.forEach((l, i) => {
    const a = i * 2.4 + sem;
    l.r += s * (Math.sin(a * 1.7 + 0.6) * 0.055 + Math.sin(t * 0.42 + a) * 0.022);
    l.x += s * l.h * (Math.cos(a) * 0.012 + Math.sin(t * 0.31 + a * 1.3) * 0.013);
    l.y += s * l.h * (Math.sin(a * 1.3) * 0.014 + Math.cos(t * 0.37 + a) * 0.014);
    l.h *= 1 - 0.055 * s;
    l.sem = a;
  });
  return ls;
}
/* sílaba, globo, sílaba: o planeta é o hífen da palavra */
function compoe(cima, baixo, o = {}) {
  const c = [],
    b = [],
    vao = 5;
  let g;
  if (P.pe) {
    const total = [...cima, ...baixo].reduce((a, t) => a + Math.min(P.lar / [...t].reduce((s, c) => s + Letras.larg(c), 0), P.h * (o.hm || 0.2)), 0),
      quer = P.h - (o.base ?? P.base) - P.topo - P.w * 0.62,
      hm = P.h * (o.hm || 0.2) * (baixo.length ? lim(quer / total, 0.62, 1) : 1);
    let y = P.topo;
    cima.forEach((t, i) => {
      const f = fileira(t, P.x0, y, P.lar, hm, {al: o.al ?? 0.5});
      f.forEach(l => (l.fi = i));
      c.push(...f);
      y += f.h + vao;
    });
    const fb = baixo.map(t => fileira(t, P.x0, 0, P.lar, hm)),
      hb = fb.reduce((a, f) => a + f.h + vao, 0),
      ov = o.ov ?? 13,
      base = o.base ?? P.base;
    const r = Math.min(P.w * (o.rm || 0.4), (P.h - base - y - hb + ov * 2) / 2),
      sobra = P.h - base - y - hb + ov * 2 - r * 2,
      gy = y + r - ov + sobra * 0.4;
    let yb = gy + r - ov + Math.min(sobra * 0.2, 10);
    fb.forEach((f, i) => {
      f.forEach(l => {
        l.y += yb;
        l.fi = i;
      });
      b.push(...f);
      yb += f.h + vao;
    });
    g = {x: P.w / 2, y: gy, r};
  } else {
    const r = P.h * (P.rl || o.rl || 0.315),
      gy = P.h * (P.gy || o.gy || 0.46),
      ov = r * 0.05,
      lar = o.lar || P.w / 2 - r - P.x0 * 2 + ov;
    g = {x: P.w / 2, y: gy, r};
    const lado = (txts, x0, saida, al) => {
      const fs = txts.map(t => fileira(t, x0, 0, lar, P.h * (o.hl || (txts.length > 1 ? 0.27 : 0.36)), {al}));
      let y = gy - fs.reduce((a, f) => a + f.h + 8, -8) / 2;
      fs.forEach((f, i) => {
        f.forEach(l => {
          l.y += y;
          l.fi = i;
        });
        saida.push(...f);
        y += f.h + 8;
      });
    };
    lado(cima, P.x0 * 2, c, 1);
    lado(baixo, P.w / 2 + r - ov, b, 0);
  }
  c.forEach(l => (l.g = -1));
  b.forEach(l => (l.g = 1));
  return {c, b, g};
}
/* as sílabas se afastam e o planeta toma a folha */
const afasta = (ls, q) => {
  if (q <= 0) return ls;
  const e = q * q * (3 - 2 * q);
  ls.forEach((l, i) => {
    const s = l.g || (l.y < P.h / 2 ? -1 : 1);
    if (P.pe) l.y += s * e * P.h * 0.62;
    else l.x += s * e * P.w * 0.55;
    l.r += e * s * (0.25 + 0.12 * Math.sin(i * 3.1));
    l.peso *= 1 - suave(0.72, 1, q);
  });
  return ls;
};

/* ---------------------------------------------------------------- caminhos */
const MIGRA = [
  [-164.6, 60.6],
  [-168, 48],
  [-171, 33],
  [-172, 19],
  [-177, 7],
  [174, -3],
  [168, -16],
  [163, -27],
  [156, -36],
  [148.3, -41.1],
];
const BOIA = [
  [178.1, 44.7],
  [-172, 45.6],
  [-160, 47.4],
  [-148, 50.2],
  [-139.5, 54],
  [-135.5, 57],
];
const Rota = {};

/* ---------------------------------------------------------------- cenas */
const eixo = () => 23.44 * S.solto;
const palcoGrande = (o = {}) => (P.pe ? {x: P.w / 2, y: P.h * (o.y ?? 0.46), r: P.w * (o.r ?? 0.62)} : {x: P.w * (o.lx ?? 0.5), y: P.h * (o.ly ?? 0.5), r: P.h * (o.lr ?? 0.44)});
const EXAG = 30;
export const CENAS = [
  {
    id: 'capa',
    t: 1.15,
    vel: ['Legenda', ''],
    globo: p => {
      const g = compoe(['ER'], ['RA'], {base: P.capa}).g;
      return {...g, r: g.r * (0.94 + 0.06 * S.solto) * mist(0.02, 1, suave(0, 1, S.globo)), lon: -54 + S.giro, lat: -9, rol: eixo()};
    },
    letras: p => {
      const s = S.solto,
        a = compoe(['TER'], ['RA'], {base: P.capa}),
        b = compoe(['ER'], ['RA'], {base: P.capa}),
        o = [];
      const T = a.c[0],
        e = suave(0, 1, s);
      // o T sai do continente e vai virar a tecla do freio
      const bt = {x: P.x0 + 18, y: P.pe ? 38 : 44};
      T.x = mist(T.x, bt.x, e) - Math.sin(e * Math.PI) * 10;
      T.y = mist(T.y, bt.y, e) + Math.sin(e * Math.PI) * P.h * 0.03;
      T.h = mist(T.h, 24, e * e);
      T.r = -0.9 * Math.sin(e * Math.PI) - 0.24 * e;
      T.peso = 1 - suave(0.93, 1, s);
      T.frente = true;
      o.push(T);
      const de = [...a.c.slice(1), ...a.b],
        para = [...b.c, ...b.b];
      para.forEach((l, i) => {
        const d = de[i];
        o.push({...l, x: mist(d.x, l.x, e), y: mist(d.y, l.y, e), h: mist(d.h, l.h, e)});
      });
      deriva(o.slice(1), 1, 1);
      todas(o, S.nasce / 0.7, 0.55);
      return afasta(o, linha(0.7, 1.35, p));
    },
  },
  {
    id: 'everest',
    t: 1.75,
    vel: ['2 mm', 'por ano'],
    globo: p => {
      const q = suave(0.32, 0.6, p),
        R = P.pe ? mist(P.w * 3.7, P.w * 5, q) : mist(P.w * 1.5, P.w * 1.9, q),
        pe = P.pe ? P.topo + compoe(['NE', 'VE', 'REST'], [], {hm: 0.19, base: 0}).c.reduce((a, l) => Math.max(a, l.y + l.h / 2 - P.topo), 0) + 22 : 0,
        hz = P.pe ? mist(Math.max(P.h * 0.59, pe), P.h * 0.5, q) : P.h * mist(0.66, 0.6, q);
      return {x: P.w / 2, y: hz + R, r: R, lon: mist(84, 87, p), lat: mist(-44, -37, q), rol: 0};
    },
    serra: p => EXAG * suave(-0.05, 0.16, p) * (1 - suave(0.93, 1, p)),
    letras: (p, sai) => {
      const n = suave(0.12, 0.26, p);
      let l;
      if (P.pe) l = compoe(['NE', 'VE', 'REST'], [], {hm: 0.19, base: 0}).c;
      else {
        l = [...fileira('NEVE', P.x0, P.topo + 8, P.lar, P.h * 0.3), ...fileira('REST', P.x0, P.topo + 14 + P.h * 0.3, P.lar, P.h * 0.3)];
        l.forEach(x => (x.g = -1));
      }
      l.forEach((x, i) => ilha(x, i ? 1 : n));
      deriva(l, 1, 4);
      const e = suave(0.32, 0.6, p);
      l.forEach((x, i) => {
        x.y -= e * P.h * (P.pe ? 0.075 : 0.05);
        if (P.pe) x.h *= 1 - 0.1 * e;
      });
      return l;
    },
  },
  {
    id: 'filme',
    t: 3.1,
    vel: ['3,5 cm', 'por ano'],
    globo: p => {
      const a = {...compoe(['FIL'], ['ME'], {base: P.eb}).g, lon: -27, lat: 0, rol: eixo() * 0.6},
        b = {...palcoGrande({r: 0.6, y: 0.47, lr: 0.45}), lon: -22, lat: -2, rol: eixo() * 0.4},
        c = {...palcoGrande({r: 0.56, y: 0.45, lr: 0.45}), lon: -9, lat: -3, rol: eixo() * 0.25};
      return mistG(mistG(a, b, suave(0.16, 0.34, p)), c, suave(0.4, 0.95, p));
    },
    idade: p => 200 * suave(0.27, 0.93, p),
    deriva: p => suave(0.2, 0.27, p),
    letras: p => {
      const {c, b} = compoe(['FIL'], ['ME'], {base: P.eb}),
        r = compoe(['FIR'], ['ME'], {base: P.eb}).c,
        q = suave(0.05, 0.15, p),
        o = [];
      // o R afunda e o L emerge no lugar dele
      c.slice(0, 2).forEach((l, i) => o.push({...l, x: mist(r[i].x, l.x, q), y: mist(r[i].y, l.y, q), h: mist(r[i].h, l.h, q)}));
      o.push(ilha({...r[2]}, 1 - q * 2), ilha({...c[2]}, q * 2 - 1), ...b);
      deriva(o, 1, 7);
      return afasta(o, linha(0.17, 0.34, p));
    },
  },
  {
    id: 'gelo',
    t: 2.7,
    vel: ['46 m', 'por dia'],
    globo: p => {
      const a = {...degeloG(1), lon: -52, lat: -82, rol: 0},
        b = {...palcoGrande({r: 0.5, y: 0.4, lr: 0.42, lx: 0.56}), lon: -30, lat: -84, rol: 0},
        c = {...palcoGrande({r: 0.74, y: 0.42, lr: 0.6, lx: 0.44}), lon: -55, lat: -14, rol: eixo() * 0.3};
      return mistG(mistG(a, b, suave(0.2, 0.36, p)), c, suave(0.56, 0.68, p));
    },
    mar: p => 0.065 * suave(0.68, 0.92, p),
    letras: p => {
      const q = suave(0.05, 0.15, p),
        a = compoe(['GELO'], [], {base: 0, lar: P.w * 0.4}).c,
        b = compoe(['DE', 'GELO'], [], {base: 0, hm: 0.17, lar: P.w * 0.4, hl: 0.34}).c;
      const o = b.map((l, i) => (i < 2 ? ilha({...l}, q * 1.6 - i * 0.3) : {...l, x: mist(a[i - 2].x, l.x, q), y: mist(a[i - 2].y, l.y, q), h: mist(a[i - 2].h, l.h, q)}));
      // a letra derrete com os anos: 1979 a 2050
      const ano = suave(0.1, 0.4, p) * 8,
        k = Math.min(ano | 0, 7);
      o.forEach(l => {
        if (k) l.ch = l.ch + k;
        l.larg = l.ch[0];
        l.ch2 = l.larg + (k + 1);
        l.mix = ano - k;
      });
      o.forEach(l => (l.g = -1));
      deriva(o, 1, 2);
      return afasta(o, linha(0.27, 0.42, p));
    },
  },
  {
    id: 'corrente',
    t: 2.3,
    vel: ['9 km/h', ''],
    globo: p => {
      const a = {...palcoGrande({r: 0.66, y: 0.43, lr: 0.47}), lon: -52, lat: 27, rol: eixo() * 0.4},
        b = {...palcoGrande({r: 0.82, y: 0.4, lr: 0.6}), lon: -60, lat: 32, rol: eixo() * 0.4},
        c = {...palcoGrande({r: 0.92, y: 0.37, lr: 0.66}), lon: -161 + p * 8, lat: 47, rol: 0};
      return mistG(mistG(a, b, suave(0.2, 0.4, p)), c, suave(0.58, 0.7, p));
    },
    letras: p => {
      const q = suave(0.07, 0.2, p),
        k = P.pe ? {c: compoe(['COR', 'RE', 'GEN', 'TE'], [], {base: 0, hm: 0.165}).c, b: []} : compoe(['COR', 'RE'], ['GEN', 'TE'], {rl: 0.3}),
        o = [...k.c, ...k.b],
        sai = linha(0.22, 0.4, p);
      // cada letra é uma boia: sobe e desce com a onda, e a corrente leva
      o.forEach((l, i) => {
        const f = l.x / P.w * 4.2 - S.tempo * 0.9 + (l.fi || 0) * 0.8 + (i > 4 ? 1 : 0),
          s = S.solto;
        l.y += Math.sin(f) * l.h * 0.06 * s;
        l.r += Math.cos(f) * 0.1 * s;
        l.h *= 1 - 0.07 * s;
        l.sem = i;
        l.frente = true;
        if (i == 5 || i == 6) ilha(l, q * 1.5 - (i - 5) * 0.5);
        const e = lim(sai * 1.5 - ((P.w - l.x) / P.w) * 0.35 - (l.fi % 2) * 0.12);
        l.x += e * e * P.w * 1.35;
        l.y -= e * e * P.h * 0.16;
        l.r -= e * 0.5;
        l.peso *= l.x > P.w + l.h * 1.5 ? 0 : 1;
      });
      return o;
    },
  },
  {
    id: 'ave',
    t: 2.5,
    vel: ['51 km/h', ''],
    globo: p => {
      const v = voo(p),
        k = Rota.ave ? Rota.ave.em(v) : [0, 0, 1],
        lon = Math.atan2(k[1], k[0]) / RAD,
        lat = Math.asin(k[2]) / RAD;
      const a = {...compoe(['NA'], ['VE'], {base: P.eb}).g, lon: -175, lat: 22, rol: eixo() * 0.4},
        b = {...palcoGrande({r: 0.95, y: 0.46, lr: 0.72}), lon: lon + 6, lat: lat * 0.86 - 4, rol: 0};
      return mistG(a, b, suave(0.16, 0.32, p));
    },
    letras: p => {
      const {c, b} = compoe(['NA'], ['VE'], {base: P.eb}),
        q = suave(0.04, 0.17, p),
        o = [...c, ...b];
      // o N chega voando
      o[0].x = mist(-P.w * 0.5, o[0].x, 1 - (1 - q) ** 3);
      o[0].r = -(1 - q) * 0.9;
      deriva(o, 1, 5);
      return afasta(o, linha(0.18, 0.34, p));
    },
  },
  {
    id: 'vento',
    t: 2,
    vel: ['408 km/h', ''],
    globo: p => {
      const a = {...compoe(['FE'], ['RA'], {base: P.eb}).g, lon: -120 - S.giro * 0.7, lat: 20, rol: eixo()},
        b = {...palcoGrande({r: 0.5, y: 0.35, lr: 0.42, lx: 0.6}), lon: -186 - S.giro * 0.4, lat: 34, rol: eixo()};
      return mistG(a, b, suave(0.24, 0.42, p));
    },
    letras: p => {
      const {c, b} = compoe(['FE'], ['RA'], {base: P.eb}),
        q = suave(0.06, 0.22, p),
        e = q * q,
        o = [];
      // ATMOS vai embora com o vento e o que sobra cresce
      const g = compoe(['ATMOS', 'FERA'], [], {base: 0, hm: 0.16}),
        at = P.pe ? g.c.slice(0, 5) : [...fileira('ATMOS', P.x0 * 2, 0, P.w * 0.44, P.h * 0.2, {al: 1})].map(l => ({...l, y: P.h * 0.46})),
        fe = P.pe ? g.c.slice(5) : [...fileira('FERA', P.w * 0.44 + P.x0 * 2 + 6, 0, P.w * 0.44, P.h * 0.2, {al: 0})].map(l => ({...l, y: P.h * 0.46}));
      at.forEach((l, i) => o.push({...l, vento: q * 2.6, sem: i * 0.37, x: l.x + e * P.w * (0.5 + i * 0.12), peso: 1 - suave(0.55, 0.95, q), frente: true}));
      [...c, ...b].forEach((l, i) => o.push({...l, x: mist(fe[i].x, l.x, q), y: mist(fe[i].y, l.y, q), h: mist(fe[i].h, l.h, q), r: Math.sin(q * Math.PI) * (i % 2 ? -0.2 : 0.2), frente: q < 0.98}));
      deriva(o, 1, 3);
      const f = linha(0.25, 0.42, p);
      afasta(o.slice(5), f);
      return o;
    },
  },
  {
    id: 'fuso',
    t: 2.6,
    vel: ['1.674 km/h', ''],
    globo: p => {
      const k = suave(0.16, 0.34, p),
        u = suave(0.32, 0.6, p),
        a = {...compoe(['CON'], ['FU', 'SO'], {base: P.eb, hm: 0.16, hl: 0.25}).g, lon: -45 + S.giro * 1.5, lat: 0, rol: eixo()},
        b = {...palcoGrande({r: 0.36, y: 0.36, lr: 0.3}), lon: -45, lat: 8, rol: eixo()};
      const g = mistG(a, b, k);
      g.abre = 0.42 * suave(0.12, 0.3, p) * (1 - u);
      if (u > 0) {
        const pl = carta(suave(0.56, 0.68, p));
        Object.assign(g, {x: mist(g.x, pl.x, u), y: mist(g.y, pl.y, u), r: mist(g.r, pl.r, u), rol: mist(g.rol, pl.rol, u), lat: g.lat * (1 - u), lon: mist(g.lon, 0, u), kap: Math.max(1 - u, 0.001), gomo: 1});
      } else g.gomo = 1;
      return g;
    },
    letras: p => {
      const {c, b} = compoe(['CON'], ['FU', 'SO'], {base: P.eb, hm: 0.16, hl: 0.25}),
        s = compoe(['FU'], ['SO'], {base: P.eb}),
        q = suave(0.03, 0.14, p),
        o = [],
        de = [...s.c, ...s.b];
      c.forEach((l, i) => o.push(ilha({...l}, q * 1.8 - i * 0.35)));
      b.forEach((l, i) => o.push({...l, x: mist(de[i].x, l.x, q), y: mist(de[i].y, l.y, q), h: mist(de[i].h, l.h, q)}));
      deriva(o, 1, 9);
      return afasta(o, linha(0.16, 0.32, p));
    },
  },
  {
    id: 'mercator',
    t: 2.7,
    vel: ['14 vezes', ''],
    globo: p => {
      const a = carta(1 - suave(0, 0.12, p)),
        b = P.pe ? {x: P.w * 0.5, y: P.h * 0.56, r: P.w * 0.33, rol: 0} : {x: P.w * 0.5, y: P.h * 0.62, r: P.h * 0.235, rol: 0},
        u = suave(0.3, 0.5, p),
        g = {x: mist(a.x, b.x, u), y: mist(a.y, b.y, u), r: mist(a.r, b.r, u), rol: mist(a.rol, b.rol, u), lon: mist(0, P.pe ? -15 : 0, u), lat: 0, kap: 0.001, gomo: 1 - suave(0.12, 0.28, p), merc: suave(0.34, 0.54, p)};
      return g;
    },
    gro: p => suave(0.68, 0.93, p),
    letras: p => {
      const q = suave(0.05, 0.14, p),
        cima = P.pe ? ['MER', 'CA'] : ['MERCA'],
        {c, b} = compoe(cima, ['DOR'], {base: P.eb, hm: 0.15, hl: 0.26}),
        t = compoe(cima, ['TOR'], {base: P.eb, hm: 0.15, hl: 0.26}).b,
        o = [...c, ilha({...t[0]}, 1 - q * 2), ilha({...b[0]}, q * 2 - 1)];
      b.slice(1).forEach((l, i) => o.push({...l, x: mist(t[i + 1].x, l.x, q), y: mist(t[i + 1].y, l.y, q), h: mist(t[i + 1].h, l.h, q)}));
      o.forEach(l => (l.frente = true));
      deriva(o, 1, 6);
      return afasta(o, linha(0.17, 0.33, p));
    },
  },
  {
    id: 'norte',
    t: 1.8,
    vel: ['180°', ''],
    globo: p => {
      const q = suave(0.1, 0.34, p),
        g = compoe(['SOR'], ['TE'], {base: P.eb}).g,
        b = palcoGrande({r: 0.47, y: 0.34, lr: 0.42, lx: 0.6}),
        k = suave(0.36, 0.52, p);
      return mistG({...g, lon: -52, lat: -12, rol: eixo() + 180 * q}, {...b, lon: -48, lat: -16, rol: eixo() + 180}, k);
    },
    letras: p => {
      const {c, b} = compoe(['SOR'], ['TE'], {base: P.eb}),
        n = compoe(['NOR'], ['TE'], {base: P.eb}).c,
        q = suave(0.1, 0.34, p),
        o = [{...n[0], r: q * Math.PI}, {...c[0], r: (q - 1) * Math.PI}];
      ilha(o[0], 1 - q * 2.2);
      ilha(o[1], q * 2.2 - 1.2);
      c.slice(1).forEach((l, i) => o.push({...l, x: mist(n[i + 1].x, l.x, q), y: mist(n[i + 1].y, l.y, q), h: mist(n[i + 1].h, l.h, q)}));
      o.push(...b);
      deriva(o, 1, 8);
      return afasta(o, linha(0.35, 0.54, p));
    },
  },
  {
    id: 'indice',
    t: 1.3,
    vel: ['Índice', ''],
    globo: p => ({...(P.pe ? indicePe() : {x: P.w / 2, y: P.h * 0.42, r: P.h * 0.345}), lon: S.livre.lon, lat: S.livre.lat, rol: 0}),
    letras: () => {
      const f = P.pe ? fileira('GIRE', P.x0, P.topo - 2, P.lar, P.h * 0.1) : [...fileira('GI', P.x0 * 2, P.h * 0.3, P.w * 0.5 - P.h * 0.38 - P.x0 * 2, P.h * 0.25, {al: 0.6}), ...fileira('RE', P.w * 0.5 + P.h * 0.38, P.h * 0.3, P.w * 0.5 - P.h * 0.38 - P.x0 * 2, P.h * 0.25, {al: 0.4})];
      deriva(f, 1, 3);
      f.forEach((l, i) => (l.r += Math.sin(S.livre.lon * RAD * 2 + i * 0.7) * 0.13 * S.solto));
      return f;
    },
  },
  {
    id: 'voce',
    t: 1.5,
    vel: ['107 mil km/h', ''],
    globo: p => {
      const c = S.casa || {lon: -47.9, lat: -15.8},
        e = suave(0.26, 0.44, p),
        livre = (S.ficha ?? P.h * 0.6) - P.topo - 24, // do topo até a ficha, que cresce quando a pessoa escolhe a cidade
        r = Math.max(Math.min(P.w * 0.41, livre / 2), 24),
        g = P.pe ? {x: P.w * 0.5, y: mist(P.h * 0.6, P.topo + livre * 0.5, e), r: mist(Math.min(P.w * 0.4, P.h * 0.2), r, e)} : {x: P.w * 0.64, y: P.h * 0.5, r: P.h * 0.33};
      return {...g, lon: (S.vista?.lon ?? c.lon) + Math.sin(S.tempo * 0.12) * 4, lat: (S.vista?.lat ?? c.lat) * 0.92, rol: 0};
    },
    letras: p => {
      const q = suave(0.08, 0.24, p),
        L = P.pe ? [P.x0, P.lar] : [P.x0 * 2, P.w * 0.36],
        o = [];
      let y = P.pe ? P.topo + 14 : P.topo + 22;
      const li = (t, hm) => {
        const f = fileira(t, L[0], y, L[1], hm, {al: P.pe ? 0.5 : 0});
        return f;
      };
      const hm = P.h * (P.pe ? 0.092 : 0.112);
      const v = li('VOCÊ', hm);
      y += hm + (P.pe ? 5 : 10);
      const a = li('ESTÁ', hm),
        b = li('ESTAVA', hm);
      y += hm + (P.pe ? 5 : 10);
      const c = li('AQUI', hm);
      // ES·T·A·VA: o acento cai, o VA entra
      b.forEach((l, i) => {
        if (i < 3) o.push({...l, x: mist(a[i].x, l.x, q), y: mist(a[i].y, l.y, q), h: mist(a[i].h, l.h, q)});
        else if (i == 3) o.push(ilha({...a[3]}, 1 - q * 2), ilha({...l}, q * 2 - 1));
        else o.push(ilha({...l}, q * 2 - 0.7 - (i - 4) * 0.3));
      });
      const r = [...v, ...o, ...c];
      if (P.pe) {
        const e = suave(0.24, 0.42, p);
        r.forEach(l => {
          l.y -= e * P.h * 0.5;
          l.r += e * 0.5 * Math.sin(l.x);
          l.peso *= 1 - suave(0.7, 1, e);
        });
      }
      return deriva(r, 0.8, 2);
    },
  },
];
function indicePe() {
  const h = Math.min(P.lar / 4.666, P.h * 0.1),
    f = CENAS[10].cx?.[0].r?.y || P.h * 0.7,
    y0 = P.topo + h - 2,
    r = Math.min(P.w * 0.42, (f - 18 - y0) / 2);
  return {x: P.w / 2, y: y0 + r + (f - 18 - y0 - r * 2) * 0.35, r};
}
/* a carta de gomos: em pé no celular (cada gomo vira uma linha de hora), deitada no computador */
function carta(q) {
  if (!P.pe) {
    const b = CENAS[7].cx?.at(-1).r || {x: 0, w: 0},
      x0 = mist(P.w * 0.07, b.x + b.w + 30, q),
      x1 = P.w * mist(0.93, 1, q) - P.x0 * q;
    return {x: (x0 + x1) / 2, y: P.h * mist(0.44, 0.47, q), r: Math.min((x1 - x0) / TAU, (P.h * 0.76) / Math.PI), rol: 0};
  }
  const cx = CENAS[7].cx?.at(-1).r?.h || 240,
    alt = mist(P.h * 0.84, P.h - cx - 96, q),
    r = Math.min(alt / TAU, (P.w * 0.8) / Math.PI);
  return {x: P.w * 0.56, y: 48 + mist(P.h * 0.45, r * Math.PI + 4, q), r, rol: 90};
}
function degeloG(q) {
  const l = compoe(['DE', 'GELO'], [], {base: P.eb, hm: 0.17});
  if (!P.pe) return {...l.g, x: P.w * 0.715, r: P.h * 0.34};
  const y = Math.max(...l.c.map(c => c.y + c.h / 2)) + 4,
    r = Math.min(P.w * 0.44, (P.h - 74 - y) / 2);
  return {x: P.w / 2, y: y + (P.h - 74 - y) / 2, r};
}
const voo = p => suave(0, 1, linha(0.3, 0.95, p));
/* mistura dois estados do globo; a longitude vai pelo caminho mais curto */
function mistG(a, b, t) {
  if (t <= 0) return {...a};
  if (t >= 1) return {...b};
  let d = b.lon - a.lon;
  d = ((((d + 180) % 360) + 360) % 360) - 180;
  const r = Math.exp(mist(Math.log(a.r + 1), Math.log(b.r + 1), t)) - 1,
    // horizonte grande: o que anda em linha reta é o topo do planeta, não o centro
    y = Math.max(a.r, b.r) > P.w * 1.4 ? mist(a.y - a.r, b.y - b.r, t) + r : mist(a.y, b.y, t);
  const o = {x: mist(a.x, b.x, t), y, r, lon: a.lon + d * t, lat: mist(a.lat, b.lat, t), rol: mist(a.rol, b.rol, t)};
  for (const [k, pad] of [
    ['kap', 1],
    ['gomo', 0],
    ['abre', 0],
    ['merc', 0],
  ])
    o[k] = mist(a[k] ?? pad, b[k] ?? pad, t);
  return o;
}

/* ---------------------------------------------------------------- linha do tempo */
const VIRA = 0.72; // telas de rolagem para virar uma folha
let fim = 0;
function mede() {
  P.w = V.w;
  P.h = V.h;
  P.pe = V.w < V.h * 0.95;
  P.x0 = P.pe ? 19 : 34;
  P.lar = P.w - P.x0 * 2;
  P.topo = P.pe ? 66 : 74;
  P.base = P.pe ? 150 : 0;
  let y = 0;
  CENAS.forEach((c, i) => {
    c.el ||= document.getElementById(c.id);
    c.folha ||= c.el.querySelector('.folha');
    c.cx ||= [...c.el.querySelectorAll('.cx')].map(el => ({el, de: +el.dataset.de, ate: +el.dataset.ate, q: 0}));
    // a última folha guarda uma tela a mais, para o colofão subir depois dela
    const t = c.t + (i < CENAS.length - 1 ? VIRA : 1);
    c.el.style.setProperty('--t', t);
    c.y0 = c.el.offsetTop;
    c.y1 = c.y0 + c.t * V.h;
    c.cx.forEach(b => {
      const e = b.el;
      if (e.classList.contains('errata')) {
        e.style.width = '';
        const f = document.createRange();
        f.selectNodeContents(e);
        const r = [...f.getClientRects()],
          s = getComputedStyle(e);
        e.style.width = Math.ceil(Math.max(...r.map(a => a.right)) - Math.min(...r.map(a => a.left)) + parseFloat(s.paddingLeft) * 2 + parseFloat(s.borderLeftWidth) * 2 + 1) + 'px';
      }
      const w = e.offsetWidth,
        h = e.offsetHeight;
      let x = e.offsetLeft,
        yy = e.offsetTop;
      if (!P.pe && e.classList.contains('errata')) x -= w / 2;
      b.r = {x, y: yy, w, h};
    });
    y += t;
  });
  P.eb = P.pe ? Math.max(...CENAS.map(c => c.cx[0].el.classList.contains('errata') ? c.cx[0].r.h : 0)) + 26 : 0;
  P.capa = P.pe ? CENAS[0].cx[0].r.h + 30 : 0;
  fim = CENAS.at(-1).el.offsetTop + CENAS.at(-1).el.offsetHeight;
}
/* qual folha, quanto dela, e quanto a próxima já virou */
function onde(y) {
  for (let i = 0; i < CENAS.length; i++) {
    const c = CENAS[i],
      d = CENAS[i + 1];
    if (!d || y < d.y0) {
      const p = (y - c.y0) / (c.y1 - c.y0),
        t = d ? lim((y - c.y1) / (d.y0 - c.y1)) : 0;
      return {i, p: lim(p), t};
    }
  }
}
const cruza = (borda, F, lado) => {
  const R = [
      [0, 0],
      [V.w, 0],
      [V.w, V.h],
      [0, V.h],
    ],
    f = ([x, y]) => ((x - F.cx) * F.pe[0] + (F.cy - y) * F.pe[1] - borda) * (lado ? 1 : -1),
    o = [];
  R.forEach((a, i) => {
    const b = R[(i + 1) % 4],
      p = f(a),
      q = f(b);
    if (p >= 0) o.push(a);
    if (p >= 0 != q >= 0) {
      const t = p / (p - q);
      o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return o.length > 2 ? `polygon(${o.map(v => v.map(n => n.toFixed(1) + 'px').join(' ')).join(',')})` : 'polygon(0 0,0 0,0 0)';
};

/* ---------------------------------------------------------------- monta o quadro */
export function monta(y) {
  const {i, p, t} = onde(y),
    A = CENAS[i],
    B = t > 0 ? CENAS[i + 1] : null,
    et = suave(0, 1, t);
  let g = A.globo(p);
  if (B) g = mistG(g, B.globo(0), suave(0.05, 0.95, t));
  if ((g.kap ?? 1) > 0.99) g.lon += S.agulha.d;
  // enquanto a carta está aberta, a esfera só aparece quando fecha
  const L = (c, q, lado) => (c.letras ? c.letras(q).map(l => ({...l, lado})) : []);
  const letras = [...L(A, p, 0), ...(B ? L(B, 0, 1) : [])].filter(l => l.peso > 0.004 && l.h > 2);
  const cb = (c, q, lado) => c.cx.filter(b => b.q > 0.003).map(b => ({...b.r, p: b.q, lado}));
  const q = {
    A: CORES[A.id],
    B: B ? CORES[B.id] : null,
    folha: t,
    eixo: 23.44 * S.solto,
    globo: g,
    letras,
    caixas: [...cb(A, p, 0), ...(B ? cb(B, 0, 1) : [])],
    tempo: S.tempo,
    reg: [S.solto * 0.95 + S.vel * 5 + S.rec, S.solto * 0.3],
    sol: S.sol,
    fluxos: [],
    rotas: [],
    objetos: [],
    cena: A,
    prox: B,
    p,
    t,
  };
  extras(A, p, 0, q, g);
  if (B) extras(B, 0, 1, q, g);
  if (S.furo.r > 0.002) {
    const m = M.gira(g.lon, g.lat, g.rol);
    q.furo = {r: S.furo.r, n: M.aplica(m.G, S.furo.v)};
  }
  q.et = et;
  return q;
}
/* o que só existe em uma folha */
function extras(c, p, lado, q, g) {
  const id = c.id,
    um = v => (lado ? [q.mar?.[0] || 0, v] : [v, q.mar?.[1] || 0]);
  if (c.serra) {
    q.serra = c.serra(p);
    q.serraL = lado;
  }
  if (c.idade) {
    const d = c.deriva(p);
    q.deriva = lado ? [0, d] : [d, 0];
    if (d > 0.001) {
      q.placas = c.idade(p);
      q.placasL = lado;
    }
  }
  if (c.mar) q.mar = um(c.mar(p));
  if (id == 'corrente') {
    const e = V.ec;
    q.fluxos.push({nome: 'corrente', canal: 1, lado, raio: 1.003, larg: [0.6, 6], freq: 1.5, vel: 0.17, alfa: 1, cauda: 0.7});
    const pt = linha(0.68, 0.98, p);
    if (Rota.boia && p > 0.56) {
      q.rotas.push({c: Rota.boia, ate: pt, cor: '#ffd23f', larg: 2.4, traco: 46, lado});
      const v = Rota.boia.em(pt),
        v2 = Rota.boia.em(Math.min(pt + 0.02, 1.02)),
        m = M.gira(g.lon, g.lat, g.rol),
        a = projeta(m, v, g, 1.0),
        bb = projeta(m, v2, g, 1.0),
        k = suave(0.56, 0.68, p);
      const bal = Math.sin(S.tempo * 2.1) * 0.1 * S.solto;
      q.objetos.push({nome: 'pato', x: a.x, y: a.y - 8 * e, esc: 46 * e * k, rot: euler(0.28, -0.5 + Math.sin(S.tempo * 0.7) * 0.2 * S.solto, bal), pal: ['#ffd23f', '#ff7a1f', '#0c1f57', '#ffffff'], lado});
    }
  }
  if (id == 'ave' && Rota.ave) {
    const v = voo(p),
      k = Rota.ave.em(v),
      k2 = Rota.ave.em(Math.min(v + 0.015, 1.03)),
      m = M.gira(g.lon, g.lat, g.rol),
      a = projeta(m, k, g, 1.0),
      b = projeta(m, k2, g, 1.0),
      dir = v > 0.995 ? S.dirA || 0 : (S.dirA = Math.atan2(b.x - a.x, a.y - b.y));
    q.rotas.push({c: Rota.ave, ate: v, cor: '#e8391d', larg: 2.6, traco: 90, lado});
    const e = V.ec * mist(P.pe ? 74 : 84, P.pe ? 104 : 118, suave(0.16, 0.34, p)),
      bate = Math.sin(S.tempo * 7.5) * 0.3 * S.solto + 0.1;
    q.objetos.push({nome: 'fuselo', x: a.x, y: a.y, esc: e, rot: euler(-0.2, 0, -dir), bate, dobra: 0.52, pal: ['#f7efe0', '#ffffff', '#0c1f57', '#c8744a'], lado, tom: 1});
  }
  if (id == 'vento') q.fluxos.push({nome: 'vento', canal: 0, lado, raio: 1.035, larg: [0.35, 4.6], freq: 1.2, vel: 0.42, alfa: 1, cauda: 0.7});
  if (id == 'fuso') q.cidades = {tam: 2.1, cor: '#ffd23f', lado};
  if (id == 'mercator' && c.gro(p) > 0) {
    // a Groenlândia desce pelo próprio meridiano até o Equador
    const f = c.gro(p),
      ex = [-Math.sin(-42 * RAD), Math.cos(-42 * RAD), 0],
      q1 = quat(ex, 68 * f * RAD),
      q2 = quat([0, 0, 1], 62 * f * f * RAD);
    q.placas = 0;
    q.placasL = lado;
    q.gro = vezes(q2, q1);
  }
  if (id == 'voce') {
    const c = S.casa;
    q.cidades = {tam: 1.7, cor: '#ffe9a6', lado};
    q.rastro = [-0.9, -0.42, V.ec * 34, S.solto];
    q.rastroL = lado;
    const n = Math.hypot(q.rastro[0], q.rastro[1]);
    q.rastro[0] /= n;
    q.rastro[1] /= n;
    if (c) {
      const a = naTela(g, c.lon, c.lat, 1);
      q.objetos.push({nome: 'alfinete', x: a.x, y: a.y, esc: 40 * V.ec * suave(0, 1, S.pino || 0), rot: euler(0.12, 0.3, 0.12), pal: ['#e8391d', '#ffffff', '#0c1f57', '#e8391d'], lado});
    }
  }
}
const projeta = (m, v, g, r) => {
  const p = M.aplica(m.G, v).map(x => x * r),
    s = (M.DC / (M.DC - p[2])) * g.r * Math.sqrt(1 - 1 / M.DC / M.DC);
  return {x: g.x + p[0] * s, y: g.y - p[1] * s, z: p[2]};
};
const quat = (e, a) => [Math.cos(a / 2), ...e.map(x => x * Math.sin(a / 2))];
const vezes = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
/* gira em x, depois y, depois z (matriz por colunas) */
const euler = (x, y, z) => {
  const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)],
    m = (p, q) => {
      const o = [];
      for (let k = 0; k < 3; k++) for (let l = 0; l < 3; l++) o.push(p[l] * q[k * 3] + p[l + 3] * q[k * 3 + 1] + p[l + 6] * q[k * 3 + 2]);
      return o;
    };
  return m([e, f, 0, -f, e, 0, 0, 0, 1], m([1, 0, 0, 0, a, b, 0, -b, a], [c, 0, -d, 0, 1, 0, d, 0, c]));
};

/* ---------------------------------------------------------------- página */
const el = {saida: $('#saida'), vel: $('#vel'), faixa: $('#abre-legenda i'), freio: $('#freio'), dica: $('.dica'), mc: $('.m-c b'), mb: $('.m-b b'), me: $('.m-e b'), md: $('.m-d b')};
const txt = (e, v) => {
  if (e && e.textContent !== v) e.textContent = v;
};
const nf = (v, d = 0) => v.toLocaleString('pt-BR', {minimumFractionDigits: d, maximumFractionDigits: d});
let ativas = new Set(),
  cenaAnt = null;
const EPOCAS = [
  [3, 'Cada coisa no seu lugar, por enquanto.'],
  [30, 'Quase igual, só que o Himalaia ainda está no meio da subida.'],
  [55, 'A Índia acabou de bater na Ásia. É essa batida que levanta o Everest.'],
  [64, 'A Índia é uma ilha correndo para o norte.'],
  [70, 'Cai o asteroide que acaba com os dinossauros.'],
  [98, 'O Atlântico encolhe. A Índia ainda está perto de Madagascar.'],
  [112, 'Nordeste e África acabaram de se desgrudar.'],
  [160, 'Brasil e África são um lugar só. Dá para ver o encaixe.'],
  [188, 'O Atlântico é uma rachadura lá em cima, entre a África e a América do Norte.'],
  [999, 'Pangeia. Dava para ir a pé do Recife a Camarões, se já existisse gente, Recife ou Camarões.'],
];
function pagina(q, dt) {
  const agora = new Set([q.cena, q.prox].filter(Boolean));
  for (const c of ativas)
    if (!agora.has(c)) {
      c.folha.classList.remove('viva');
      c.folha.style.clipPath = '';
      c.cx.forEach(b => mostraCx(b, 0));
    }
  for (const c of agora) if (!ativas.has(c)) c.folha.classList.add('viva');
  ativas = agora;
  const F = q.F;
  [
    [q.cena, q.p, 0],
    [q.prox, 0, 1],
  ].forEach(([c, p, lado]) => {
    if (!c) return;
    c.folha.style.clipPath = q.prox && F ? cruza(F.borda, F, lado) : '';
    c.cx.forEach(b => {
      let v = b.de <= p && p < b.ate ? 1 : 0;
      if (c.id == 'capa') v *= S.nasce > 0.75 && S.globo > 0.3 ? 1 : 0;
      b.q = calmo ? v : mola(b.q, v, dt, 9);
      if (Math.abs(b.q - v) < 0.004) b.q = v;
      mostraCx(b, b.q);
    });
  });
  // moldura anda com a vista
  const g = q.globo,
    px = 80 / 30;
  el.mc.style.transform = el.mb.style.transform = `translateX(${(-(((g.lon * px) % 80) + 80) % 80).toFixed(1)}px)`;
  el.me.style.transform = `translateY(${((((g.lat * px) % 80) + 80) % 80).toFixed(1)}px)`;
  // escala de cores: o ponteiro sobe com a rolagem
  el.md.style.transform = `translateY(${(-lim(S.y / Math.max(fim - V.h * 2, 1)) * (V.h - 3)).toFixed(1)}px)`;
  // etiqueta de velocidade
  const c = q.t > 0.5 ? q.prox : q.cena;
  if (c != cenaAnt) {
    cenaAnt = c;
    txt(el.vel, c.vel.join(' ').trim());
    document.documentElement.style.setProperty('--faixa', CORES[c.id].faixa);
  }
  el.dica.classList.toggle('some', c.id != 'capa' || S.nasce < 0.98 || S.globo < 0.98);
  // números que andam com a rolagem
  if (agora.has(CENAS[2]) && q.cena.id == 'filme') {
    const i = q.cena.idade(q.p);
    txt($('#idade'), i < 1 ? 'Hoje' : 'Há ' + nf(Math.round(i)));
    txt($('#idade-u'), i < 1 ? '' : Math.round(i) == 1 ? 'milhão de anos' : 'milhões de anos');
    txt($('#epoca'), EPOCAS.find(e => i < e[0])[1]);
  }
  if (q.cena.id == 'gelo') txt($('#nivel'), '+' + nf(Math.round(q.cena.mar(q.p) * 1000)) + ' m');
  if (q.cena.id == 'ave') {
    const v = voo(q.p);
    txt($('#voo'), nf(Math.round((13560 * v) / 10) * 10) + ' km');
    txt($('#voo-d'), v <= 0 ? 'sem pousar' : v >= 1 ? 'em 11 dias e uma hora' : 'no ' + Math.min(11, Math.floor(v * 11.04) + 1) + 'º dia');
  }
  if (q.cena.id == 'voce' || q.prox?.id == 'voce') txt($('#km'), nf(S.km));
  const fr = S.furo;
  if (fr.v) {
    const on = fr.r > 0.17 && fr.alvo;
    el.saida.style.opacity = on ? 1 : 0;
    if (on) {
      const w = (el.saida.offsetWidth || 100) / 2 + 14;
      el.saida.style.transform = `translate(${lim(fr.x, w, P.w - w).toFixed(1)}px,${Math.max(fr.y - g.r * fr.r - 26, 70).toFixed(1)}px) translate(-50%,-100%)`;
    }
  }
  pinos(q);
  nomes(q.cena, q.p, q);
  if (q.prox) nomes(q.prox, 0, q);
}
function mostraCx(b, v) {
  const e = b.el;
  if (b.ult === v) return;
  b.ult = v;
  e.style.opacity = v > 0.02 ? 1 : 0;
  e.style.pointerEvents = v > 0.5 ? 'auto' : 'none';
  e.style.clipPath = v > 0.995 ? '' : `inset(-6px ${((1 - v) * 100).toFixed(1)}% -6px -6px)`;
}

/* ---------------------------------------------------------------- nomes no mapa */
/* regra de cartógrafo: água em itálico, terra em pé */
const NOMES = {
  everest: [
    ['Everest', 86.93, 27.99, 'ponto', 0.2, 0.9, 0, 0, 1 + (7.6 / 6371) * EXAG],
    ['Índia', 78.5, 21, 'terra', 0.05, 1],
    ['golfo de Bengala', 88.5, 14.5, 'agua', 0.05, 0.42],
  ],
  filme: [
    ['América do Sul', -59, -13, 'terra', 0.26, 2, 1],
    ['África', 14, 17, 'terra', 0.26, 2, 1],
    ['Recife', -34.9, -8.05, 'ponto', 0.26, 2, 1],
    ['Camarões', 9.7, 4.05, 'ponto', 0.8, 2, 1],
    ['América do Norte', -98, 44, 'terra', 0.5, 2, 1],
    ['Índia', 78, 20, 'terra', 0.3, 0.8, 1],
  ],
  gelo: [
    ['Antártida', 70, -83, 'terra', 0, 0.58],
    ['Manaus', -60, -3.1, 'ponto volta', 0.7, 2],
    ['Belém', -48.5, -1.45, 'ponto', 0.7, 2],
    ['Recife', -34.9, -8.05, 'ponto', 0.7, 2],
    ['Porto Alegre', -51.2, -30, 'ponto', 0.7, 2],
    ['Buenos Aires', -58.4, -34.6, 'ponto volta', 0.7, 2],
  ],
  corrente: [
    ['Corrente do Golfo', -58, 36.4, 'agua', 0.36, 0.6, 0, -14],
    ['Corrente das Guianas', -45, 8.2, 'agua', 0.36, 0.6, 0, 24],
    ['10 de janeiro de 1992', -170, 41, 'agua', 0.7, 2],
    ['Sitka, Alasca', -135.3, 57.05, 'ponto', 0.84, 2],
  ],
  ave: [
    ['Alasca', -153, 65, 'terra', 0.2, 0.75],
    ['Havaí', -156.6, 20.4, 'ponto', 0.3, 2],
    ['Kiribati', 173, 1.4, 'ponto', 0.4, 2],
    ['Vanuatu', 167.2, -15.8, 'ponto', 0.5, 2],
    ['Austrália', 144, -25, 'terra', 0.5, 2],
    ['Nova Zelândia', 172.4, -42.6, 'terra', 0.6, 2],
    ['Tasmânia', 146.6, -42.4, 'ponto', 0.8, 2],
  ],
  vento: [['399 km/h', 174, 42, 'ponto placa', 0.4, 2]],
  mercator: [
    ['Groenlândia', -41, 74, 'terra', 0.5, 0.7],
    ['África', 19, 9, 'terra', 0.5, 0.8],
    ['Brasil', -52, -10, 'terra', 0.5, 2],
  ],
  norte: [
    ['Brasil', -52, -11, 'terra', 0.36, 2],
    ['Antártida', 0, -80, 'terra', 0.5, 2],
    ['África', 14, 4, 'terra', 0.5, 2],
  ],
};
const rots = {};
function montaNomes() {
  for (const id in NOMES) {
    const f = document.getElementById(id).querySelector('.folha'),
      c = document.createElement('div');
    c.className = 'nomes';
    c.setAttribute('aria-hidden', 'true');
    f.prepend(c);
    rots[id] = NOMES[id].map(([t, lon, lat, tipo, de, ate, placa, gira, raio]) => {
      const e = document.createElement('span');
      e.className = tipo;
      e.textContent = t;
      c.append(e);
      return {e, lon, lat, de, ate, placa, gira, raio: raio || 1, tipo};
    });
  }
  // horas nos gomos
  const f = document.querySelector('#fuso .folha'),
    c = document.createElement('div');
  c.className = 'horas';
  c.setAttribute('aria-hidden', 'true');
  f.prepend(c);
  rots.horas = Array.from({length: 24}, (_, i) => {
    const e = document.createElement('span');
    c.append(e);
    return {e, lon: -172.5 + i * 15, fuso: i - 11.5};
  });
}
function nomes(c, p, q) {
  const g = q.globo;
  for (const r of rots[c.id] || []) {
    let lo = r.lon,
      la = r.lat;
    if (r.placa && q.placas != null) {
      const v0 = M.vet(lo, la);
      r.i ??= Placas.qual(v0);
      if (r.i >= 0) {
        const v = Placas.leva(v0, r.i);
        lo = Math.atan2(v[1], v[0]) / RAD;
        la = Math.asin(lim(v[2], -1, 1)) / RAD;
      }
    }
    const a = naTela(g, lo, la, r.raio),
      w = (r.w ||= r.e.offsetWidth),
      esq = r.tipo.startsWith('ponto') && !r.tipo.endsWith('volta') ? 8 : r.tipo == 'ponto volta' ? w : w / 2,
      dir = r.tipo.startsWith('ponto') && !r.tipo.endsWith('volta') ? w + 6 : r.tipo == 'ponto volta' ? 8 : w / 2,
      on = p >= r.de && p < r.ate && a.z > 0.16 && !q.prox && a.x - esq > 14 && a.x + dir < P.w - 8 && a.y > 30;
    r.e.style.opacity = on ? 1 : 0;
    if (on) r.e.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px) translate(var(--ax,-50%),-50%) rotate(${r.gira || 0}deg)`;
  }
  if (c.id == 'fuso') {
    const on = !q.prox && (g.kap ?? 1) < 0.02 ? 1 : 0,
      h = S.hora ?? 0;
    c.folha.querySelector('.horas').style.opacity = on;
    // sem espaço para as 24 horas, mostra uma sim, uma não
    const pula = Math.ceil((P.pe ? 15 : 31) / ((g.r * TAU) / 24));
    if (on)
      rots.horas.forEach((r, i) => {
        r.e.style.opacity = i % pula ? 0 : 1;
        const a = naTela(g, r.lon, -90);
        r.e.style.transform = P.pe ? `translate(${(a.x - 6).toFixed(1)}px,${a.y.toFixed(1)}px) translate(-100%,-50%)` : `translate(${a.x.toFixed(1)}px,${(a.y + 6).toFixed(1)}px) translate(-50%,0)`;
        txt(r.e, (((Math.floor(h + r.lon / 15 + 0.5) % 24) + 24) % 24) + 'h');
      });
  }
}

/* ---------------------------------------------------------------- relógios */
const RELOGIOS = [
  ['Brasília', 'a hora da maior parte do Brasil', 'America/Sao_Paulo'],
  ['Pequim', 'cinco fusos de largura, um relógio só', 'Asia/Shanghai'],
  ['Katmandu', 'o Nepal vive com 45 minutos quebrados', 'Asia/Kathmandu'],
  ['Kiritimati', 'o primeiro lugar a virar o dia', 'Pacific/Kiritimati'],
];
function relogios() {
  const d = $('#relogios'),
    t = new Date();
  if (!d.children.length) d.innerHTML = RELOGIOS.map(r => `<dt>${r[0]}<small>${r[1]}</small></dt><dd></dd>`).join('');
  const hoje = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Sao_Paulo'}).format(t);
  d.querySelectorAll('dd').forEach((e, i) => {
    const z = RELOGIOS[i][2],
      h = new Intl.DateTimeFormat('pt-BR', {timeZone: z, hour: '2-digit', minute: '2-digit'}).format(t),
      dia = new Intl.DateTimeFormat('en-CA', {timeZone: z}).format(t);
    const v = h + (dia > hoje ? ' amanhã' : dia < hoje ? ' ontem' : '');
    if (e.dataset.v !== v) {
      e.dataset.v = v;
      e.textContent = h;
      if (v != h) {
        const s = document.createElement('small');
        s.textContent = v.slice(h.length + 1);
        e.append(s);
      }
    }
  });
}

/* ---------------------------------------------------------------- índice de lugares */
const pin = [];
function montaIndice() {
  const f = $('.fichas'),
    n = $('#pinos');
  LUGARES.forEach((l, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = l.nome;
    b.setAttribute('aria-pressed', 'false');
    b.onclick = () => vaiLugar(i);
    f.append(b);
    const m = document.createElement('button');
    m.type = 'button';
    m.tabIndex = -1;
    m.setAttribute('aria-label', l.nome);
    m.innerHTML = '<i></i>';
    m.onclick = () => performance.now() - semClique > 350 && vaiLugar(i);
    n.append(m);
    pin.push({l, b, m});
  });
}
function vaiLugar(i) {
  const L = S.livre,
    l = LUGARES[i];
  L.lugar = i;
  L.alvo = {lon: l.lon, lat: lim(l.lat, -72, 72)};
  pin.forEach((x, k) => {
    x.b.setAttribute('aria-pressed', k == i);
    x.m.setAttribute('aria-pressed', k == i);
  });
  txt($('#f-num'), l.num);
  txt($('#f-txt'), l.txt);
  const f = $('.fichas'),
    b = pin[i].b;
  f.scrollTo({left: b.offsetLeft - f.clientWidth / 2 + b.offsetWidth / 2, behavior: calmo ? 'auto' : 'smooth'});
}
let pinosOn = false;
function pinos(q) {
  const on = q.cena.id == 'indice' || q.prox?.id == 'indice';
  if (!on) {
    if (pinosOn) pin.forEach(x => (x.m.style.visibility = 'hidden'));
    pinosOn = false;
    return;
  }
  pinosOn = true;
  $('#pinos').style.opacity = S.furo.r > 0.02 ? 0 : 1;
  const vis = q.cena.id == 'indice' ? (q.prox ? 1 - suave(0, 0.3, q.t) : 1) : suave(0.75, 1, q.t);
  for (const x of pin) {
    const a = naTela(q.globo, x.l.lon, x.l.lat, 1.01),
      v = a.z > 0.2 && vis > 0.5;
    x.m.style.visibility = v ? 'visible' : 'hidden';
    if (v) x.m.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px)`;
  }
}
/* arrastar gira o globo, sem roubar a rolagem */
let semClique = 0;
{
  let pega = null;
  document.addEventListener('pointerdown', e => {
    const q = ultimo,
      t = e.target;
    if (!V.w || !q || e.button || pega || (!t.closest('#pinos') && t.closest('button,a,input,.cx,.fichas,#legenda,#colofao,dialog'))) return;
    const g = q.globo;
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > g.r || (g.kap ?? 1) < 0.99) return;
    const indice = q.cena.id == 'indice' && !q.prox;
    pega = {id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, v: 0, indice, mouse: e.pointerType == 'mouse'};
    if (indice) {
      S.livre.alvo = null;
      S.livre.vlon = 0;
      S.livre.preso = true;
    } else {
      S.agulha.preso = true;
      S.agulha.v = 0;
    }
    // segurar o dedo fura o planeta
    clearTimeout(S.furo.id);
    if (!q.prox && q.cena.id != 'everest') S.furo.id = setTimeout(() => pega && Math.hypot(pega.x - pega.x0, pega.y - pega.y0) < 9 && cava(pega.x0, pega.y0), 480);
  });
  document.addEventListener('pointermove', e => {
    if (!pega || e.pointerId != pega.id || !ultimo) return;
    const dx = e.clientX - pega.x,
      dy = e.clientY - pega.y,
      k = 57.3 / ultimo.globo.r,
      dt = Math.max((e.timeStamp - pega.t) / 1000, 0.004);
    pega.x = e.clientX;
    pega.y = e.clientY;
    if (S.furo.alvo) return;
    pega.t = e.timeStamp;
    pega.v = mist(pega.v, -(dx * k) / dt, 0.4);
    if (pega.indice) {
      S.livre.lon -= dx * k;
      if (pega.mouse) S.livre.lat = lim(S.livre.lat + dy * k, -80, 80);
    } else S.agulha.d = lim(S.agulha.d - dx * k, -170, 170);
  });
  const larga = e => {
    if (!pega || e.pointerId != pega.id) return;
    const v = e.timeStamp - pega.t < 90 ? lim(pega.v, -240, 240) * S.solto : 0;
    if (pega.indice) S.livre.vlon = v;
    else S.agulha.v = v;
    if (S.furo.alvo || Math.hypot(e.clientX - pega.x0, e.clientY - pega.y0) > 8) semClique = performance.now();
    S.livre.preso = S.agulha.preso = false;
    pega = null;
    clearTimeout(S.furo.id);
    S.furo.alvo = 0;
  };
  for (const v of ['pointerup', 'pointercancel']) document.addEventListener(v, larga);
}
/* o segredo */
function cava(x, y) {
  const q = ultimo,
    g = q.globo,
    k = g.r,
    a = (x - g.x) / k,
    b = (g.y - y) / k,
    z = Math.sqrt(Math.max(1 - a * a - b * b, 0.02)),
    G = M.gira(g.lon, g.lat, g.rol).G;
  // volta da tela para o globo: a matriz é ortogonal
  S.furo.v = [0, 1, 2].map(i => G[i * 3] * a + G[i * 3 + 1] * b + G[i * 3 + 2] * z);
  S.furo.alvo = 0.3;
  S.furo.x = x;
  S.furo.y = y;
  const la = Math.asin(lim(S.furo.v[2], -1, 1)) / RAD,
    lo = Math.atan2(S.furo.v[1], S.furo.v[0]) / RAD;
  if (navigator.vibrate) navigator.vibrate(12);
  const lo2 = lo > 0 ? lo - 180 : lo + 180;
  txt(el.saida, 'Sai ' + infoLugar.mar(lo2, -la));
  if (q.cena.id == 'indice') {
    txt($('#f-num'), 'Furou!');
    txt($('#f-txt'), `Entrou em ${rotulo(lo, la)} e saiu em ${rotulo(lo2, -la)}, ${infoLugar.mar(lo2, -la)}. No caminho: manto, núcleo de ferro, manto. Cair por aí levaria 38 minutos.`);
  }
}

/* ---------------------------------------------------------------- você */
const nome = c => c.n + (c.u ? ', ' + c.u : '');
function escolhe(c) {
  S.casa = c;
  S.pino = 0;
  const d = $('#dados'),
    ant = infoLugar.mar(c.lon + 180, -c.lat),
    v = infoLugar.antes(c.lon, c.lat, 200),
    s = sol(Date.now()),
    g = M.vet(c.lon, c.lat),
    alt = Math.asin(lim(s[0] * g[0] + s[1] * g[1] + s[2] * g[2], -1, 1)) / RAD;
  const L = [
    ['O chão aí gira a', nf(chao(c.lat)) + ' km/h'],
    ['Cavando reto, você sai', ant],
    v !== undefined && ['Há 200 milhões de anos', v ? `${Math.round(Math.abs(v.lat))}° ${v.lat < 0 ? 'S' : 'N'}, na Pangeia` : 'esse chão não existia'],
    ['O Sol agora está', alt > 1 ? `${Math.round(alt)}° acima do horizonte` : alt < -1 ? 'do outro lado' : 'no horizonte'],
  ].filter(Boolean);
  d.replaceChildren(
    ...L.map(([a, b]) => {
      const q = document.createElement('div'),
        t = document.createElement('dt'),
        e = document.createElement('dd');
      t.textContent = a;
      e.textContent = b;
      q.append(t, e);
      return q;
    }),
  );
  d.hidden = false;
  $('#poster').hidden = false;
  $('#cidade').value = nome(c);
  $('.cx.voce').classList.add('achou');
  fechaSug();
  mede();
}
const sug = $('#sugestoes'),
  cid = $('#cidade');
let foco = -1;
function fechaSug() {
  sug.hidden = true;
  foco = -1;
  cid.setAttribute('aria-expanded', 'false');
}
cid.setAttribute('role', 'combobox');
cid.setAttribute('aria-expanded', 'false');
sug.setAttribute('role', 'listbox');
cid.addEventListener('input', () => {
  const r = infoLugar.busca(cid.value);
  sug.replaceChildren(
    ...r.map((c, i) => {
      const l = document.createElement('li'),
        b = document.createElement('button');
      l.setAttribute('role', 'option');
      l.id = 'sug' + i;
      b.type = 'button';
      b.tabIndex = -1;
      b.textContent = nome(c);
      b.onclick = () => (escolhe(c), cid.blur());
      l.append(b);
      l.c = c;
      return l;
    }),
  );
  foco = r.length ? 0 : -1;
  marcaSug();
  sug.hidden = !r.length;
  cid.setAttribute('aria-expanded', String(!!r.length));
});
function marcaSug() {
  [...sug.children].forEach((l, i) => l.setAttribute('aria-selected', i == foco));
  foco >= 0 ? cid.setAttribute('aria-activedescendant', 'sug' + foco) : cid.removeAttribute('aria-activedescendant');
}
cid.addEventListener('keydown', e => {
  const n = sug.children.length;
  if (sug.hidden || !n) return;
  if (e.key == 'ArrowDown' || e.key == 'ArrowUp') {
    e.preventDefault();
    foco = (foco + (e.key == 'ArrowDown' ? 1 : n - 1)) % n;
    marcaSug();
  } else if (e.key == 'Escape') fechaSug();
});
cid.addEventListener('focus', () => cid.select());
$('#busca').addEventListener('submit', e => {
  e.preventDefault();
  const c = sug.children[Math.max(foco, 0)]?.c || infoLugar.busca(cid.value)[0];
  if (c) {
    escolhe(c);
    cid.blur();
  }
});

/* pôster 1080 x 1920: o lugar da pessoa, na hora em que ela pediu */
const Poster = {url: null, blob: null};
async function fazPoster() {
  const c = S.casa;
  if (!c) return;
  const b = $('#poster');
  b.disabled = true;
  b.textContent = 'Imprimindo…';
  await new Promise(r => setTimeout(r, 60));
  const W = 1080,
    H = 1920,
    t = new Date();
  const PP = {...P};
  const im = M.fotografa(
    () => {
      P.w = W;
      P.h = H;
      const x0 = 74,
        lar = W - x0 * 2,
        g = {x: W / 2, y: 1060, r: 372, lon: c.lon, lat: c.lat * 0.92, rol: 0},
        ls = [];
      let y = 96;
      for (const [w, h] of [
        ['VOCÊ', 190],
        ['ESTAVA', 190],
        ['AQUI', 230],
      ]) {
        const f = fileira(w, x0, y, lar, h);
        ls.push(...f);
        y += f.h + 16;
      }
      ls.forEach((l, i) => {
        l.lado = 0;
        l.r += Math.sin(i * 4.1 + 0.6) * 0.05;
        l.h *= 0.95;
        l.y += w0(i);
      });
      function w0(i) {
        return Math.sin(i * 2.3) * 5;
      }
      const q = {A: CORES.voce, B: null, folha: 0, globo: g, letras: ls, caixas: [{x: 74, y: 1520, w: 932, h: 326, p: 1, lado: 0}], tempo: S.tempo, reg: [1.5, 0.5], sol: sol(t.getTime()), cidades: {tam: 1.5, cor: '#ffe9a6', lado: 0}, rastro: [-0.906, -0.423, V.ec * 34, 1], fluxos: [], rotas: []};
      const a = naTela(g, c.lon, c.lat);
      q.objetos = [{nome: 'alfinete', x: a.x, y: a.y, esc: 86, rot: euler(0.12, 0.3, 0.12), pal: ['#e8391d', '#ffffff', '#0c1f57', '#e8391d']}];
      return q;
    },
    W,
    H,
  );
  Object.assign(P, PP);
  arruma(true);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const x = cv.getContext('2d');
  x.putImageData(im, 0, 0);
  const papel = '#fffdf4',
    tinta = '#0c1f57';
  x.fillStyle = papel;
  x.fillRect(74, 1520, 932, 326);
  x.strokeStyle = tinta;
  x.lineWidth = 4;
  x.strokeRect(74, 1520, 932, 326);
  x.globalAlpha = 0.3;
  x.lineWidth = 2;
  x.strokeRect(84, 1530, 912, 306);
  x.globalAlpha = 1;
  x.fillStyle = tinta;
  x.textBaseline = 'alphabetic';
  const cabe = (s, f, larg, tam) => {
    do x.font = f(tam--);
    while (x.measureText(s).width > larg && tam > 18);
  };
  cabe(nome(c), k => `400 ${k}px "Climate Crisis"`, 860, 58);
  x.fillText(nome(c), 110, 1600);
  const F = (k, p = 600, i = '') => `${i} ${p} ${k}px "Sofia Semi"`;
  x.font = F(35);
  const gr = (v, a, b) => {
    const n = Math.abs(v),
      d = Math.floor(n),
      m = Math.floor((n - d) * 60);
    return `${d}°${String(m).padStart(2, '0')}′ ${v < 0 ? b : a}`;
  };
  x.fillText(`${gr(c.lat, 'N', 'S')}   ${gr(c.lon, 'L', 'O')}`, 110, 1652);
  x.fillText(t.toLocaleDateString('pt-BR', {day: 'numeric', month: 'long', year: 'numeric'}) + ', ' + t.toLocaleTimeString('pt-BR'), 110, 1698);
  x.font = F(33, 500);
  x.fillText(`O chão girava a ${nf(chao(c.lat))} km/h. A Terra corria a ${nf(orbita(t) * 3600)} km/h.`, 110, 1762);
  x.fillText('Quando você leu isto, já era outro lugar.', 110, 1804);
  x.font = '400 25px "Climate Crisis"';
  x.textAlign = 'right';
  x.fillText('Terra erra', 974, 1804);
  x.textAlign = 'left';
  // moldura graduada
  x.fillStyle = papel;
  x.fillRect(0, 0, W, 26);
  x.fillRect(0, H - 26, W, 26);
  x.fillRect(0, 0, 26, H);
  x.fillRect(W - 26, 0, 26, H);
  x.fillStyle = tinta;
  for (let i = 0; i < W; i += 180) {
    x.fillRect(i, 5, 90, 14);
    x.fillRect(i, H - 19, 90, 14);
  }
  for (let i = 0; i < H; i += 180) {
    x.fillRect(5, i, 14, 90);
    x.fillRect(W - 19, i, 14, 90);
  }
  x.lineWidth = 3;
  x.strokeStyle = tinta;
  x.strokeRect(26, 26, W - 52, H - 52);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  Poster.blob = blob;
  if (Poster.url) URL.revokeObjectURL(Poster.url);
  Poster.url = URL.createObjectURL(blob);
  $('#ver img').src = Poster.url;
  $('#ver img').alt = `Pôster Você estava aqui: ${nome(c)}`;
  $('#ver').showModal();
  b.disabled = false;
  b.textContent = 'Refazer meu pôster';
}
$('#poster').onclick = () =>
  fazPoster().catch(e => {
    console.error(e);
    $('#poster').disabled = false;
    $('#poster').textContent = 'Não deu. Tentar de novo';
  });
$('#ver-fecha').onclick = () => $('#ver').close();
(async () => {
  // dentro do Claude o arquivo passa pela ferramenta de download dele; num site comum, basta um link
  const comum = {
    save({filename, data}) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(data);
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 9000);
    },
  };
  const d = window.claude?.use ? await window.claude.use('downloads') : comum,
    b = $('#ver-baixa');
  const mao = dedo ? 'Segure a imagem para guardar.' : 'Clique na imagem com o botão direito para guardar.';
  if (!d) {
    b.hidden = true;
    txt($('#ver-aviso'), mao);
    return;
  }
  b.onclick = async () => {
    const f = 'terra-erra-' + semAcento(S.casa.n).replace(/ /g, '-') + '.png';
    try {
      await d.save({filename: f, data: Poster.blob});
      txt($('#ver-aviso'), 'Pôster salvo.');
    } catch {
      txt($('#ver-aviso'), 'Não salvou. ' + mao);
    }
  };
})().catch(() => {});

/* ---------------------------------------------------------------- freio, legenda, passeio */
function poeFreio(v) {
  S.freio = v;
  el.freio.setAttribute('aria-pressed', v);
  el.freio.setAttribute('aria-label', v ? 'Tirar o T e soltar o movimento' : 'Devolver o T e parar o movimento');
  txt(el.dica, v ? 'Tire o T e tudo solta' : 'Devolva o T e tudo para');
}
el.freio.onclick = () => poeFreio(!S.freio);
function montaLegenda() {
  const md = $('.m-d');
  CENAS.forEach(c => {
    const u = document.createElement('u');
    u.style.background = CORES[c.id].faixa;
    md.append(u);
  });
  const o = $('#legenda ol');
  const NOMES = {capa: 'Terra erra', everest: 'Neverest', filme: 'Terra filme', gelo: 'Degelo', corrente: 'Corre, gente', ave: 'Nave', vento: 'Fera', fuso: 'Confuso', mercator: 'Mercador', norte: 'Sorte', indice: 'Gire', voce: 'Estava'};
  const VEL = {capa: 'começo', indice: 'índice de lugares', voce: '107 mil km/h'};
  o.innerHTML = CENAS.map((c, i) => `<li><a href="#${c.id}" style="--c:${CORES[c.id].mar[c.id == 'voce' ? 5 : c.id == 'everest' ? 4 : 3]};--t:${CORES[c.id].texto};--i:${i}"><span>${VEL[c.id] || c.vel.join(' ').trim()}</span><b>${NOMES[c.id]}</b></a></li>`).join('');
}
const leg = $('#legenda'),
  abreLeg = v => {
    $('#abre-legenda').setAttribute('aria-expanded', v);
    if (v) {
      leg.hidden = false;
      leg.offsetWidth;
      leg.classList.add('aberta');
      $('#fecha-legenda').focus({preventScroll: true});
    } else {
      leg.classList.remove('aberta');
      setTimeout(() => leg.classList.contains('aberta') || (leg.hidden = true), calmo ? 0 : 620);
      $('#abre-legenda').focus({preventScroll: true});
    }
  };
$('#abre-legenda').onclick = () => abreLeg(true);
$('#fecha-legenda').onclick = () => abreLeg(false);
addEventListener('keydown', e => {
  if (e.key == 'Escape' && !leg.hidden) abreLeg(false);
  if (e.key == 'Tab' && !leg.hidden) {
    const f = [...leg.querySelectorAll('a,button')],
      a = document.activeElement;
    if (e.shiftKey ? a == f[0] : a == f.at(-1)) {
      e.preventDefault();
      (e.shiftKey ? f.at(-1) : f[0]).focus();
    }
  }
});
let anda = 0;
for (const v of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(v, () => anda++, {passive: true});
function passeia(y, seg, linear) {
  const id = ++anda,
    de = scrollY,
    y1 = lim(y, 0, document.documentElement.scrollHeight - innerHeight);
  if (calmo || !seg) return scrollTo(0, y1);
  let t0 = 0;
  const f = ms => {
    if (id != anda) return;
    t0 ||= ms;
    const q = lim((ms - t0) / 1000 / seg),
      e = linear ? q : q < 0.5 ? 2 * q * q : 1 - (-2 * q + 2) ** 2 / 2;
    scrollTo(0, mist(de, y1, e));
    if (q < 1) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const c = CENAS.find(c => '#' + c.id == a.getAttribute('href'));
  if (!c) return;
  e.preventDefault();
  if (!leg.hidden) abreLeg(false);
  if (a.hasAttribute('data-filme')) return filme();
  const y = c.id == 'capa' ? 0 : plano ? c.el.offsetTop : c.y0 + 2;
  passeia(y, a.closest('#legenda') ? 0 : lim(Math.abs(y - scrollY) / 9000, 0.6, 2.2));
});
/* o filme inteiro: rola sozinho e segura o passo enquanto tem texto para ler. Qualquer gesto para */
function filme() {
  const id = ++anda;
  if (calmo) return scrollTo(0, CENAS[1].y0 + 2);
  let y = scrollY,
    v = 0,
    t0 = 0;
  const f = ms => {
    if (id != anda) return;
    const dt = t0 ? Math.min((ms - t0) / 1000, 0.05) : 0;
    t0 = ms;
    const {i, p, t} = onde(y),
      c = CENAS[i];
    let alvo = V.h * 0.52;
    if (!t)
      for (const b of c.cx)
        if (p >= b.de && p < b.ate) {
          b.seg ??= Math.max(1.6, b.el.innerText.split(/\s+/).length / 3.5);
          alvo = Math.min(alvo, ((Math.min(b.ate, 1) - Math.max(b.de, 0)) * (c.y1 - c.y0)) / b.seg);
        }
    if (c.id == 'capa') alvo = V.h * 0.45;
    v = mola(v, alvo, dt, 2.5);
    y += v * dt;
    scrollTo(0, y);
    if (y < CENAS.at(-2).y0 + 4) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}
/* quem navega por teclado chega na folha certa */
document.addEventListener('focusin', e => {
  const c = e.target.closest?.('.cena');
  if (!c || plano) return;
  const k = CENAS.find(x => x.el == c),
    b = k.cx.find(x => x.el.contains(e.target)),
    y = k.y0 + (b ? Math.max(b.de + 0.03, 0.02) * (k.y1 - k.y0) : 2);
  const o = onde(scrollY);
  if (CENAS[o.i] != k || (b && (o.p < b.de || o.p > b.ate))) scrollTo(0, y);
});

/* ---------------------------------------------------------------- laço */
let ultimo = null,
  ult = 0,
  yAnt = 0,
  parado = 0;
const Ritmo = {s: 0, n: 0, antes: 0, fim: false};
export function passo(ms, fixo) {
  const dt = fixo ?? (ult ? (ms - ult) / 1000 : 0),
    dl = Math.min(dt, 0.1);
  ult = ms;
  if (document.hidden) return;
  const alvo = S.freio ? 0 : 1;
  S.solto = calmo ? alvo : mola(S.solto, alvo, dl, 3.4);
  if (Math.abs(S.solto - alvo) < 0.001) S.solto = alvo;
  S.tempo += dl * S.solto;
  S.giro += dl * S.solto * 3.2;
  const ny = scrollY;
  S.y = calmo ? ny : mola(S.y, ny, dl, dedo ? 16 : 9);
  if (Math.abs(S.y - ny) < 0.4) S.y = ny;
  const v = Math.abs(S.y - yAnt) / Math.max(dl, 0.004) / V.h;
  yAnt = S.y;
  S.vel = calmo ? 0 : mola(S.vel, lim(v / 9) * S.solto, dl, 5);
  S.rec = mola(S.rec, 0, dl, 4);
  S.furo.r = mola(S.furo.r, S.furo.alvo, dl, S.furo.alvo ? 3.2 : 5);
  if (S.casa) {
    S.pino = calmo ? 1 : mola(S.pino || 0, 1, dl, 5);
    S.vista ||= {lon: -47.9, lat: -15.8};
    let d = S.casa.lon - S.vista.lon;
    d = ((((d + 180) % 360) + 360) % 360) - 180;
    const k = calmo ? 1 : 1 - Math.exp(-dl * 3);
    S.vista.lon += d * k;
    S.vista.lat = mist(S.vista.lat, S.casa.lat, k);
    if (S.pino < 0.995 || Math.abs(d) > 0.05) S.suja = 2;
  }
  const fy = CENAS.at(-1).cx?.at(-1).r?.y;
  if (fy) {
    S.ficha = calmo ? fy : mola(S.ficha ?? fy, fy, dl, 5);
    if (Math.abs(S.ficha - fy) > 0.5) S.suja = 2;
  }
  // globo livre
  const L = S.livre;
  if (L.alvo) {
    let d = L.alvo.lon - L.lon;
    d = ((((d + 180) % 360) + 360) % 360) - 180;
    const k = calmo ? 1 : 1 - Math.exp(-dl * 3.4);
    L.lon += d * k;
    L.lat = mist(L.lat, L.alvo.lat, k);
    L.vlon = 0;
    if (Math.abs(d) < 0.02 && Math.abs(L.alvo.lat - L.lat) < 0.02) {
      L.alvo = null;
      S.suja = 2;
    }
  } else if (!L.preso) {
    L.lon += L.vlon * dl;
    L.vlon = mola(L.vlon, L.lugar == null ? 5 * S.solto : 0, dl, 1.6);
  }
  const A = S.agulha;
  if (!A.preso && (A.d || A.v)) {
    if (S.solto > 0.5 && !calmo)
      for (let i = 0; i < 4; i++) {
        A.v += (-A.d * 13 - A.v * 1.9) * (dl / 4);
        A.d += A.v * (dl / 4);
      }
    else {
      A.d = calmo ? 0 : mola(A.d, 0, dl, 9);
      A.v = 0;
    }
    if (Math.abs(A.d) < 0.05 && Math.abs(A.v) < 0.1) A.d = A.v = 0;
  }
  const t = Date.now();
  S.sol = sol(t);
  S.hora = (t / 36e5) % 24;
  S.km = Math.floor(orbita(t) * ((t - INI) / 1000));
  Letras.passo(1);
  // no colofão não tem nada para desenhar
  $('.topo').classList.toggle('fora', scrollY > fim - V.h * 0.55);
  if (S.y > fim + 4) return;
  const mudou = S.solto > 0 || S.solto != alvo || S.y != ny || S.y != S.yd || S.nasce < 1 || S.globo < 1 || S.vel > 0.001 || S.furo.r > 0.002 || A.preso || A.d || L.preso || L.alvo || ultimo == null || S.suja > 0;
  if (!mudou && parado > 40) return;
  parado = mudou ? 0 : parado + 1;
  S.suja = Math.max(0, (S.suja || 0) - 1);
  const q = monta(S.y);
  S.yd = S.y;
  if (!window.__mudo) M.desenha(q);
  ultimo = q;
  pagina(q, dl);
  if (!fixo) ritmo(dt);
}
/* se o aparelho não acompanha, a tela perde densidade; se não ajudar, volta */
function ritmo(dt) {
  if (dt <= 0 || dt > 0.4 || Ritmo.fim || Ritmo.meio || S.nasce < 1) return;
  Ritmo.s += dt;
  if (++Ritmo.n < 60) return;
  const m = Ritmo.s / Ritmo.n;
  Ritmo.s = Ritmo.n = 0;
  if (Ritmo.antes && m > Ritmo.antes * 0.92) {
    M.poeEscala(M.escalaQ / 0.82);
    Ritmo.fim = true;
    arruma(true);
  } else if (m > 0.0235 && M.escalaQ > 0.55) {
    Ritmo.antes = m;
    M.poeEscala(M.escalaQ * 0.82);
    arruma(true);
  } else Ritmo.antes = 0;
}
const INI = Date.now() - performance.now();

/* ---------------------------------------------------------------- começo */
let larg = 0,
  altu = 0;
const tela = $('#tela');
export function arruma(forca) {
  const w = document.documentElement.clientWidth,
    h = innerHeight;
  if (!forca && w == larg && dedo && Math.abs(h - altu) < 160) return;
  larg = w;
  altu = h;
  const f = CENAS[0].folha || $('.folha'),
    hs = f.clientHeight || h;
  if (M.gl) M.dimensiona(tela, w, hs, Math.max(hs, tela.clientHeight || h));
  else {
    V.w = w;
    V.h = hs;
  }
  mede();
  S.suja = 3;
}
const json = u => fetch(u).then(r => (r.ok ? r.json() : Promise.reject(Error(u))));
/* sem 3D: cada folha vira uma prancha impressa, com os números já no fim da conta */
let plano = false;
function semGL() {
  if (plano) return;
  plano = window.__para = true;
  document.documentElement.classList.add('sem-gl');
  for (const [s, v] of [
    ['#idade', 'Há 200'],
    ['#idade-u', 'milhões de anos'],
    ['#epoca', EPOCAS.at(-1)[1]],
    ['#nivel', '+65 m'],
    ['#voo', '13.560 km'],
    ['#voo-d', 'em 11 dias e uma hora'],
    ['#f-num', 'Extremos'],
    ['#f-txt', 'Escolha um lugar no índice.'],
    ['#vel', 'Legenda'],
  ])
    txt($(s), v);
  mede();
  setInterval(() => txt($('#km'), nf(Math.floor((orbita(Date.now()) * (Date.now() - INI)) / 1000))), 200);
  if (!infoLugar.L.length) infoLugar.abre().catch(console.error);
}
export async function comeca() {
  montaLegenda();
  montaIndice();
  montaNomes();
  relogios();
  setInterval(relogios, 5000);
  let ok = false;
  try {
    ok = M.abreGL(tela);
  } catch (e) {
    console.error(e);
  }
  arruma();
  // a medida das fichas depende da letra certa
  document.fonts?.ready.then(() => (plano ? mede() : arruma(true)));
  if (!ok) return semGL();
  // mar enquanto a letra não chega
  M.gl.bindFramebuffer(M.gl.FRAMEBUFFER, null);
  M.gl.clearColor(15 / 255, 44 / 255, 112 / 255, 1);
  M.gl.clear(M.gl.COLOR_BUFFER_BIT);
  addEventListener('resize', () => arruma());
  tela.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    let ja = 1;
    try {
      ja = sessionStorage.terra;
      sessionStorage.terra = 1;
    } catch {}
    ja ? semGL() : location.reload();
  });
  Letras.abre(await json('dados/letras.json'));
  Letras.passo(5);
  poeFreio(true);
  S.y = yAnt = scrollY;
  let rel = 0,
    mexeu = 0,
    par = false;
  const roda = ms => {
    requestAnimationFrame(roda);
    if (S.nasce < 1 || S.globo < 1) {
      // o carregamento é a abertura: a palavra emerge no passo dos dados e o planeta só nasce com o relevo na mão
      const d = Math.min((ms - ult) / 1000 || 0, 0.05),
        alvo = Terra.pronta ? 1 : 0.08 + rel * 0.62;
      S.nasce = calmo ? alvo : Math.min(Math.max(alvo, S.nasce), S.nasce + d * 0.62);
      S.globo = !Terra.pronta ? 0 : calmo ? 1 : Math.min(1, S.globo + d * 0.85);
      if (S.nasce >= 1 && S.globo >= 1) S.lido = ms;
    } else if (S.lido && !calmo && S.freio && !S.mexeu && (ms - S.lido > 1150 || scrollY > 30)) {
      // deu tempo de ler TERRA: agora o T cai
      S.lido = 0;
      S.rec = 7;
      poeFreio(false);
    }
    if (window.__para) return;
    // no celular, sem dedo na tela nem rolagem, metade dos quadros basta: esquenta menos
    if (S.y != scrollY || S.agulha.preso || S.livre.preso || S.furo.r > 0.01 || S.nasce < 1 || S.globo < 1) mexeu = ms;
    Ritmo.meio = dedo && ms - mexeu > 1600;
    if (Ritmo.meio && (par = !par)) return;
    passo(ms);
  };
  if (!window.__manual) requestAnimationFrame(roda);
  await M.abreRelevo(v => {
    rel = v;
    if (v < 1) txt(el.vel, `Imprimindo ${Math.round(v * 100)}%`);
  });
  txt(el.vel, 'Legenda');
  S.suja = 3;
  Rota.ave = M.caminho(MIGRA);
  Rota.boia = M.caminho(BOIA, 90);
  fazPato();
  fazFuselo();
  fazAlfinete();
  const espera = f => new Promise(r => setTimeout(r, 30)).then(f);
  await M.abreSerra().catch(console.error);
  await json('dados/placas.json').then(j => Placas.abre(j)).catch(console.error);
  const c = await json('dados/campos.json').catch(console.error);
  if (c) {
    c.corrente.curva = 0.62;
    await espera(() => M.fazFluxo('vento', c.vento, {n: 1000, passos: 34, dt: 0.026, min: 9, sem: 3, vmax: 100}));
    await espera(() => M.fazFluxo('corrente', c.corrente, {n: dedo ? 1500 : 2100, passos: 28, dt: 1.5, min: 0.1, sem: 4, vmax: 1.3, lat: 78}));
  }
  await infoLugar.abre().catch(console.error);
  S.suja = 3;
  retoma();
  window.__pronto = true;
}
/* dentro do Claude, uma versão nova recarrega a página: guarda a folha e a cidade de quem estava lendo */
function retoma() {
  const h = window.claude?.hot;
  h?.snapshot?.(() => ({y: scrollY, freio: S.freio, casa: S.casa && [S.casa.n, S.casa.u]}));
  h?.ready?.(d => {
    if (!d?.y) return;
    S.lido = 0;
    poeFreio(!!d.freio || calmo);
    scrollTo(0, d.y);
    const c = d.casa && infoLugar.L.find(c => c.n == d.casa[0] && c.u == d.casa[1]);
    if (c) escolhe(c);
  });
}
el.freio.addEventListener('click', () => (S.mexeu = true));
window.__cava = cava;
Object.assign(window, {S, CENAS, V, P, passo, monta, M, poeFreio}); // para espiar no console
comeca().catch(e => {
  console.error(e);
  semGL();
});
