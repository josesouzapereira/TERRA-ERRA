/* A legenda do atlas escolar, do azul da fossa ao branco do cume. Aqui a cor mede velocidade.
   mar: 8 degraus, do raso (perto da terra) ao fundo.   let: 3 degraus da letra.
   glo: 6 degraus de mar + 8 de terra.   k: tinta escura.   w: tinta clara.
   fun: [sombra dos degraus, curva de nível (+ clara, - escura), sombra do globo, relevo do fundo]
   letL: [traço escuro, traço claro, 1, 1] dentro da letra
   est: [linha d'água, malha, sombra do degrau, retícula da esfera]   est2: [quina clara, noite, costa, gelo] */
const FIS = ['#1b55ad', '#2c73c5', '#4796d7', '#76bde5', '#a3d9ee', '#d3eff2', '#46a866', '#86c268', '#cbd96f', '#f7dd6b', '#f4ad46', '#dc7434', '#a34a2a', '#fff6ea'];
export const CORES = {
  capa: {
    faixa: '#1b55ad', texto: '#ffffff',
    mar: ['#d3eff2', '#a3d9ee', '#76bde5', '#4796d7', '#2c73c5', '#1b55ad', '#143f92', '#0f2c70'],
    fun: [0.2, 0.36, 1, 1], let: ['#ffd23f', '#ffc52e', '#ffb01f'], letL: [0.62, 0, 1, 1],
    glo: FIS, gelo: '#ffffff', est: [0.85, -0.42, 0.42, 1], est2: [0.62, 0, 0.45, 1], k: '#0c1f57', w: '#ffffff',
  },
  everest: {
    faixa: '#1a3170', texto: '#ffffff',
    mar: ['#4a72c4', '#3559a8', '#264488', '#1b3470', '#13275a', '#0d1c46', '#091536', '#060e26'],
    fun: [0.28, 0.2, 1, 1], let: ['#ff5b35', '#ff7246', '#ff8d5e'], letL: [0.6, 0, 1, 1],
    glo: ['#0b1840', '#0f2050', '#142a66', '#1b377e', '#254798', '#335bb2', '#2f55b0', '#4470cc', '#6592e2', '#8fb4f0', '#b8d2f8', '#dbe8fc', '#f3f8ff', '#ffffff'],
    gelo: '#ffffff', est: [0.4, 0.22, 0.42, 0.8], est2: [0.7, 0, 0.3, 1], k: '#040a20', w: '#ffffff',
  },
  filme: {
    faixa: '#2aa5d6', texto: '#0c1f57',
    mar: ['#dcf6f3', '#aee8ea', '#7bd5e4', '#48bcdb', '#219fcf', '#1180b6', '#0b6499', '#084c7a'],
    fun: [0.2, 0.42, 1, 1], let: ['#0c1f57', '#12296e', '#183486'], letL: [0, 0.62, 1, 1],
    glo: ['#1180b6', '#1d93c6', '#33a9d6', '#5cc0e2', '#8ad5eb', '#bdeaf0', '#ffdf5c', '#ffcb3d', '#ffb12d', '#ff9226', '#f3711f', '#d9531c', '#a93a17', '#fff3d6'],
    gelo: '#fffaf0', est: [0.7, 0.4, 0.42, 1], est2: [0.62, 0, 0.75, 1], k: '#0c1f57', w: '#ffffff',
  },
  gelo: {
    faixa: '#bfe6f5', texto: '#0c1f57',
    mar: ['#ffffff', '#eaf7fc', '#d2edf8', '#b6e0f3', '#97d0ec', '#78bde2', '#5aa8d5', '#3f91c6'],
    fun: [0.14, -0.16, 1, 1], let: ['#0c1f57', '#142e74', '#1c3d92'], letL: [0, 0.55, 1, 1],
    glo: ['#2a70b4', '#3a88c8', '#549fd8', '#7ab8e5', '#a5d2ef', '#cde9f7', '#e3eef0', '#e9f2f4', '#eff6f7', '#f4f9fa', '#f8fbfc', '#fbfdfd', '#fdfefe', '#ffffff'],
    gelo: '#ffffff', alaga: '#ff4a2b', est: [0.8, -0.3, 0.36, 1], est2: [0.7, 0, 0.6, 1], k: '#0c1f57', w: '#ffffff',
  },
  corrente: {
    faixa: '#1fa873', texto: '#ffffff',
    mar: ['#d6f6dc', '#a8eac3', '#74d8a6', '#43c28a', '#22a873', '#12905f', '#0a754d', '#065a3c'],
    fun: [0.2, 0.32, 1, 1], let: ['#fffbe4', '#fff3bd', '#ffe98f'], letL: [0.5, 0, 1, 1],
    glo: ['#0b8f64', '#0f9a6d', '#15a577', '#1fb082', '#33bb8f', '#55c8a0', '#fbf7c4', '#f3efa2', '#e6e484', '#d3d566', '#bcc34d', '#a2ac38', '#838d28', '#ffffff'],
    gelo: '#ffffff', est: [0, 0.2, 0.3, 0.8], est2: [0.4, 0, 0.8, 1], k: '#05403a', w: '#ffffff',
  },
  ave: {
    faixa: '#cfe04a', texto: '#0c1f57',
    mar: ['#fbffd8', '#f2faa9', '#e6f27c', '#d7e655', '#c4d838', '#adc426', '#93ab1a', '#778e11'],
    fun: [0.16, -0.24, 1, 1], let: ['#0c1f57', '#142e74', '#1c3d92'], letL: [0, 0.55, 1, 1],
    glo: ['#93ab1a', '#a6bd25', '#b9cf34', '#ccdf4b', '#deeb6c', '#eef59a', '#0f6b4a', '#1a7d57', '#2a8f63', '#3fa170', '#58b27e', '#75c28f', '#97d2a5', '#ffffff'],
    gelo: '#ffffff', est: [-0.4, -0.3, 0.3, 1], est2: [0.5, 0, 0.6, 1], k: '#1c3a12', w: '#ffffff',
  },
  vento: {
    faixa: '#ffc91f', texto: '#0c1f57',
    mar: ['#fff8cf', '#fff09c', '#ffe567', '#ffd739', '#ffc51a', '#f9b004', '#e99a00', '#d38400'],
    fun: [0.14, -0.2, 1, 1], let: ['#15102b', '#1a1331', '#1f1739'], letL: [0, 1, 4.4, 1.9],
    glo: ['#ffb300', '#ffbd12', '#ffc727', '#ffd141', '#ffdc62', '#ffe88c', '#e8501f', '#ec5f28', '#f06f34', '#f48142', '#f79453', '#faa867', '#fcbd80', '#fff6e0'],
    gelo: '#fff6e0', est: [0, -0.2, 0.32, 0.9], est2: [0.4, 0, 0.6, 1], k: '#2a1240', w: '#ffb21f',
  },
  fuso: {
    faixa: '#fb8a2c', texto: '#0c1f57',
    mar: ['#f7842a', '#f2761b', '#ea680f', '#df5b08', '#d24f05', '#c34403', '#b33a02', '#a23202'],
    fun: [0.18, 0.3, 1, 1], let: ['#fffaf0', '#fff0d6', '#ffe4b8'], letL: [0.6, 0, 1, 1],
    glo: ['#f9d9a8', '#fbdfb4', '#fce6c2', '#fdecd0', '#fef2de', '#fff8ec', '#c8380f', '#cf4517', '#d65321', '#dd622d', '#e4733c', '#ea854e', '#f09963', '#ffffff'],
    gelo: '#ffffff', est: [0, -0.55, 0.32, 0.9], est2: [0.3, 1, 0.55, 1], k: '#1a1247', w: '#ffffff',
  },
  mercator: {
    faixa: '#cf4a2c', texto: '#ffffff',
    mar: ['#ffdccd', '#ffbba4', '#fb967b', '#ef7257', '#dd523a', '#c53a25', '#a72917', '#871c0e'],
    fun: [0.2, 0.28, 1, 1], let: ['#3d0a1c', '#4b0f24', '#5a152d'], letL: [0, 0.6, 1, 1],
    glo: ['#a72917', '#b5331f', '#c33f29', '#d04d35', '#dc5e45', '#e87259', '#ffe7bf', '#ffdca4', '#ffcf88', '#ffc16c', '#ffb152', '#f79d3c', '#e88729', '#fffaf0'],
    gelo: '#fffaf0', est: [0.3, 0.42, 0.34, 1], est2: [0.4, 0, 0.7, 1], k: '#3d0a1c', w: '#ffffff',
  },
  norte: {
    faixa: '#7a2350', texto: '#ffffff',
    mar: ['#f8d9e6', '#edb1cb', '#dc84ab', '#c45a88', '#a53b69', '#83264f', '#631739', '#450c26'],
    fun: [0.22, 0.26, 1, 1], let: ['#ffd23f', '#ffc52e', '#ffb01f'], letL: [0.6, 0, 1, 1],
    glo: ['#631739', '#742046', '#862b54', '#993963', '#ad4a74', '#c26088', '#ffd9e6', '#ffc7d9', '#ffb3ca', '#ff9dba', '#ff86a8', '#f56e95', '#e05680', '#ffffff'],
    gelo: '#ffffff', est: [0.4, 0.3, 0.36, 1], est2: [0.5, 0, 0.7, 1], k: '#2a0618', w: '#ffffff',
  },
  indice: {
    faixa: '#f4f5ef', texto: '#0c1f57',
    mar: ['#ffffff', '#fafaf4', '#f1f3ec', '#e6eae3', '#d9e0da', '#cad4cf', '#b8c6c2', '#a4b5b2'],
    fun: [0.12, -0.15, 1, 1], let: ['#e8391d', '#ee4a2a', '#f45e3a'], letL: [0.5, 0, 1, 1],
    glo: FIS, gelo: '#ffffff', est: [0.85, -0.42, 0.42, 1], est2: [0.62, 0, 0.45, 1], k: '#0c1f57', w: '#ffffff',
  },
  voce: {
    faixa: '#0b0f1f', texto: '#ffffff',
    mar: ['#3a4a86', '#2a3768', '#1e2950', '#161e3e', '#10162f', '#0b1023', '#080b19', '#050712'],
    fun: [0.3, 0.2, 0, 1], let: ['#ffd23f', '#ffc52e', '#ffb01f'], letL: [0.62, 0, 1, 1],
    glo: FIS, gelo: '#ffffff', est: [0.85, -0.42, 0.42, 1], est2: [0.62, 1, 0.45, 1], k: '#050712', w: '#ffffff',
  },
};
for (const id in CORES) CORES[id].id = id;
