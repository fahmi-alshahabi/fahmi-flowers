/* The five arrangements. Change colours, positions and timings here. */
(function () {
'use strict';
const { KIND } = window.Flowers;
const TAU = Math.PI * 2, GOLDEN = 2.39996;
const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);

/* A lily: three broad petals over three narrow ones, six stamens, one pistil. */
function lily(b, at, facing, size, o) {
  const inner = hex(o.inner), edge = hex(o.edge), open = o.open ?? 1;
  const roll = b.rnd(0, TAU);
  for (let k = 0; k < 6; k++) {
    const front = k % 2;
    b.add([...at, size], [...facing, 0],
      [KIND.LILY, roll + k * TAU / 6 + b.rnd(-0.09, 0.09), front ? 0.27 : 0.185, 0],
      [o.start + b.rnd(0, 0.7), 2.8, b.rnd(), (front ? 1.02 : 1.08) * b.rnd(0.95, 1.05)],
      [(front ? 0.44 : 0.58) + b.rnd(-0.06, 0.06), (o.curl ?? 1.5) + b.rnd(-0.2, 0.3), open, 0],
      [...inner, o.spots ?? 0], [...edge, o.glass ?? 0]);
  }
  return () => {                       // stamens go after every petal
    if (open < 0.4) return;
    const anther = hex(o.anther || '#a8431a'), thread = hex(o.thread || '#c9d68c'), tip = hex(o.tip || '#8a4a6a');
    for (let k = 0; k < 7; k++) {
      const pistil = k === 6, a = roll + (k + 0.5) * TAU / 6 + b.rnd(-0.12, 0.12);
      const bend = pistil ? [0.08, 0.25] : [0.17 + b.rnd(-0.04, 0.05), 0.6 + b.rnd(-0.1, 0.2)], len = pistil ? 0.92 : b.rnd(0.68, 0.78);
      const time = [o.start + 1.1, 1.8, b.rnd(), len];
      b.add([...at, size], [...facing, 0], [KIND.FILAMENT, a, pistil ? 0.021 : 0.013, 0], time, [...bend, 0, 0], [...thread, 0], [...(pistil ? tip : thread), 0]);
      b.add([...at, size], [...facing, 0], [KIND.ANTHER, a, pistil ? 0.05 : 0.10, pistil ? 1 : 0], time, [...bend, 0, 0], [...(pistil ? tip : anther), 0], [...anther, 0]);
    }
  };
}

/* A rose: petals set around the golden angle, tight at the heart, loose outside. */
function rose(b, at, facing, size, o) {
  const dark = hex(o.dark), light = hex(o.light), n = o.petals || 28;
  for (let k = 0; k < n; k++) {
    const q = Math.pow(k / (n - 1), o.crowd ?? 0.85);
    b.add([...at, size], [...facing, 0], [KIND.ROSE, k * GOLDEN + b.rnd(-0.1, 0.1), 0, q],
      [o.start + (1 - q) * (o.stagger ?? 0.7), o.time ?? 2.6, b.rnd(), (0.66 + 0.34 * q) * b.rnd(0.94, 1.05)],
      [(o.lean ?? 1.2) + b.rnd(-0.12, 0.12), o.span ?? 1, 1, o.frill ?? 0.25], [...dark, 0], [...light, o.lines ?? 0]);
  }
  for (let k = 0; k < 5; k++) {        // green sepals underneath
    const a = k * TAU / 5;
    b.add([...at, size], [...facing, 0], [KIND.LILY, a, 0.12, 0], [o.start - 0.5, 2.4, b.rnd(), 0.6], [1.35, 0.7, 1, 0], [...hex('#24502c'), 0], [...hex('#5e9a55'), 0]);
  }
}

function stem(b, from, to, r, start, c1, c2, sag = 0.25) {
  const mid = [from[0] + (to[0] - from[0]) * sag, (from[1] + to[1]) / 2 + 0.1, (from[2] + to[2]) / 2 - 0.1];
  b.add([...from, r], [...to, 0], [KIND.STEM, 0, 0, 0], [start, 1.8, b.rnd(), 0], [...mid, 0], [...hex(c1), 0], [...hex(c2), 0]);
}
function leaf(b, from, to, w, start, c1, c2, glow = 0, lift = 0.35, turn = 0.7) {
  const mid = [(from[0] + to[0]) / 2 - (to[0] - from[0]) * 0.2, (from[1] + to[1]) / 2 + lift, (from[2] + to[2]) / 2];
  b.add([...from, 0], [...to, 0], [KIND.LEAF, b.rnd(-turn, turn), w, 0], [start, 1.9, b.rnd(), 0], [...mid, 0], [...hex(c1), 0], [...hex(c2), glow]);
}
const bead = (b, p, r, start, c1, c2, lobes = 0) =>
  b.add([...p, r], [0, 1, 0, 0], [KIND.BEAD, 0, lobes, 0], [start, 1.1, b.rnd(), 0], [0, 0, 0, 0], [...hex(c1), 0], [...hex(c2), 0]);

/* A spray of baby's breath. */
function breath(b, from, dir, reach, start, n = 9) {
  const hub = from.map((v, i) => v + dir[i] * reach * 0.62);
  stem(b, from, hub, 0.008, start, '#2f5a34', '#7ea873', 0.5);
  for (let i = 0; i < n; i++) {
    const a = i * GOLDEN, r = b.rnd(0.05, 0.26);
    const p = [hub[0] + dir[0] * reach * 0.38 + Math.cos(a) * r, hub[1] + dir[1] * reach * 0.38 + b.rnd(-0.1, 0.14), hub[2] + dir[2] * reach * 0.38 + Math.sin(a) * r];
    stem(b, hub, p, 0.005, start + 0.5, '#4c7a4a', '#9dbd8a', 0.5);
    bead(b, p, b.rnd(0.020, 0.034), start + 1.2 + b.rnd(0, 0.6), '#a99fae', '#ffffff', 0.3);
  }
}

/* Leaves up a flowering stem, smaller towards the top, as on a real lily. */
function dress(b, from, to, n, size, start, c1, c2, glow) {
  for (let i = 0; i < n; i++) {
    const t = 0.10 + 0.74 * i / n, a = i * GOLDEN, l = size * (1.15 - 0.75 * t) * b.rnd(0.85, 1.15);
    const p = from.map((v, k) => v + (to[k] - v) * t);
    leaf(b, p, [p[0] + Math.cos(a) * l, p[1] + l * b.rnd(0.0, 0.45), p[2] + Math.sin(a) * l], size * 0.095, start + t * 1.4, c1, c2, glow, 0.24 * l + 0.05);
  }
}

const SCENES = {
  lilies: {
    name: 'Glass lilies', file: 'lilies.html', accent: '#ff9fce', seed: 11,
    note: 'Three pink lilies and two buds, lit from the edges, standing in smoke.',
    mode: 0, cell: [3, 4], size: [3.3, 3.75], pitch: 0.06, turn: 0.3, glow: 0.5, expose: 1.35,
    smoke: 1, smokeTint: [0.62, 0.24, 0.40], stars: 46, starSize: 11, starColor: [1, 0.86, 0.93],
    build(b) {
      const pink = { inner: '#d02a70', edge: '#ffb3d4', glass: 0.8, spots: 0.7, thread: '#f6ecc8', anther: '#c9702e', tip: '#d98ab4' };
      const base = [0.1, -1.85, 0];
      const blooms = [
        { at: [0.26, 0.66, 0.05], face: [0.22, 0.5, 0.85], size: 0.95, start: 1.9 },
        { at: [-0.56, -0.18, 0.42], face: [-0.4, 0.3, 0.88], size: 0.92, start: 2.5 },
        { at: [0.86, -0.36, 0.0], face: [0.75, 0.42, 0.62], size: 0.74, start: 2.9, open: 0.72 },
        { at: [-0.44, 0.98, -0.25], face: [-0.5, 1, 0.1], size: 0.74, start: 2.2, open: 0.05 },
        { at: [0.95, 0.72, -0.35], face: [0.55, 1, 0], size: 0.56, start: 2.4, open: 0.02, inner: '#a8456a', edge: '#c8d890' },
      ];
      const after = blooms.map(f => lily(b, f.at, f.face, f.size, { ...pink, ...f }));
      after.forEach(f => f());
      blooms.forEach((f, i) => stem(b, [base[0] + (i - 2) * 0.035, base[1], base[2] - 0.02 * i], f.at, i < 3 ? 0.04 : 0.028, i * 0.18, '#35602f', '#a9cf7c', 0.15));
      dress(b, base, blooms[0].at, 17, 0.82, 0.2, '#1e4a26', '#8cc777', 0.55);
      for (let i = 0; i < 16; i++) {
        const a = i * GOLDEN, r = b.rnd(0.5, 1.15);
        leaf(b, [base[0], base[1] + b.rnd(0, 0.35), 0], [base[0] + Math.cos(a) * r, b.rnd(-1.45, -0.75), Math.sin(a) * r * 0.7], b.rnd(0.055, 0.09), 0.2 + i * 0.06, '#1c4524', '#86c274', 0.6);
      }
    },
  },

  bouquet: {
    name: 'Wrapped bouquet', file: 'bouquet.html', accent: '#e58a9f', seed: 23,
    note: 'Stargazer lilies, garden roses and baby’s breath in tissue paper, with two butterflies circling.',
    mode: 0, cell: [3, 4], size: [3.6, 4.25], pitch: 0.18, turn: 0.55, glow: 0.14, expose: 1.6, fill: 0.42, butterflies: true,
    build(b) {
      const middle = [0, 0.62, 0], tie = [0, -1.22, 0], after = [];
      const place = (x, y, r) => {
        const z = Math.sqrt(Math.max(0.05, 1 - x * x - y * y));
        return { dir: [x, y + 0.12, z], at: [middle[0] + x * r, middle[1] + y * r * 0.85, middle[2] + z * r * 0.8] };
      };
      const star = { inner: '#cf1a62', edge: '#ffeaf1', spots: 1, curl: 1.45, anther: '#9c3d10', thread: '#cfdc94' };
      [[-0.52, 0.56], [0.56, 0.52], [-0.50, -0.34], [0.50, -0.36], [-0.98, 0.10], [0.99, 0.08], [0.02, 0.99]].forEach(([x, y], i) => {
        const p = place(x, y, 0.95);
        after.push(lily(b, p.at, p.dir, 0.60 + b.rnd(-0.03, 0.05), { ...star, start: 1.4 + i * 0.22 }));
      });
      for (let i = 0; i < 6; i++) {    // the far side, for when you turn it
        const a = Math.PI + (i + 0.5) / 6 * Math.PI, y = i % 2 ? 0.45 : 0;
        const d = [Math.cos(a) * 0.9, y, Math.sin(a) * 0.9];
        after.push(lily(b, [d[0] * 0.88, middle[1] + y * 0.8, d[2] * 0.88], [d[0], y + 0.3, d[2]], 0.6, { ...star, start: 1.6 + i * 0.1 }));
      }
      const bud = place(-0.24, 0.9, 1.02), bud2 = place(0.82, 0.62, 1.0);
      lily(b, bud.at, [-0.3, 1, 0.3], 0.5, { ...star, inner: '#b8486c', edge: '#dfe2b0', open: 0.04, start: 1.5 });
      lily(b, bud2.at, [0.7, 1, 0.3], 0.46, { ...star, inner: '#b8486c', edge: '#dfe2b0', open: 0.10, start: 1.7 });
      after.forEach(f => f());
      const blush = ['#8e2f47', '#eda0a8'], cream = ['#a8713a', '#f0cf9c'], dusk = ['#6e1d36', '#cf6f83'];
      [[0.04, 0.34, cream, 0.38], [0.0, -0.36, blush, 0.42], [0.44, 0.08, dusk, 0.38], [-0.42, 0.10, dusk, 0.38], [0.0, 0.0, blush, 0.30], [-0.86, -0.34, cream, 0.40], [0.88, -0.36, blush, 0.40], [0.05, 0.72, dusk, 0.42], [-0.80, 0.52, dusk, 0.36]].forEach(([x, y, [dark, light], size], i) => {
        const p = place(x, y, 0.93);
        rose(b, p.at, p.dir, size, { dark, light, start: 1.0 + i * 0.12 });
      });
      for (let i = 0; i < 9; i++) {
        const a = i * GOLDEN + 0.6, y = b.rnd(0.05, 0.75), r = Math.sqrt(1 - y * y * 0.7), d = [Math.cos(a) * r, y, Math.sin(a) * r];
        breath(b, d.map((v, k) => middle[k] + v * 0.55), d, b.rnd(0.68, 0.82), 1.0 + i * 0.05);
      }
      for (let i = 0; i < 30; i++) {
        const a = i * GOLDEN, y = b.rnd(-0.45, 0.9), r = Math.sqrt(1 - y * y * 0.8);
        const d = [Math.cos(a) * r, y, Math.sin(a) * r], pale = i % 3 === 0;
        leaf(b, d.map((v, k) => middle[k] + v * 0.4), d.map((v, k) => middle[k] + v * b.rnd(1.08, 1.26)), b.rnd(0.09, 0.15), 0.5 + i * 0.03, pale ? '#46665a' : '#123a20', pale ? '#a3c2ae' : '#4f8f4c', 0, 0.12, 1.2);
      }
      for (const [r, h, turn, c1, c2] of [[1.26, 1.74, 0.2, '#c05f7a', '#f2a9b8'], [1.15, 1.52, 0.9, '#b04c68', '#e88fa4'], [1.20, 1.62, 1.9, '#c97a8d', '#f7c4ce']])
        b.add([...tie, 1], [0, 1, 0, 0], [KIND.PAPER, 0, r, 0], [0.1, 2.2, turn, h], [0, 0, 0, 0], [...hex(c1), 0], [...hex(c2), 0]);
      const silk = [...hex('#e9d3d6'), 0], y = tie[1];
      for (const side of [-1, 1]) {
        b.add([0, y, 0.22, 0.09], [0, 0, 0, 0], [KIND.BOW, 0, side, 0], [2.4, 1.4, 0.5, 0.52], [0, 0, 0, 0], silk, silk);
        b.add([0, y - 0.02, 0.26, 0.07], [0, 0, 0, 0], [KIND.BOW, 0, side * 0.72, 0], [2.6, 1.4, 0.3, 0.46], [0, 0, 0, 0], silk, silk);
        b.add([0, y, 0.2, 0], [side * 0.34, y - 0.56, 0.42, 0], [KIND.LEAF, 0.1, 0.05, 1], [2.6, 1.4, side > 0 ? 0.9 : 0.1, 0], [side * 0.26, y - 0.08, 0.46, 0], silk, silk);
      }
      bead(b, [0, y, 0.36], 0.065, 2.2, '#c9a9ae', '#f7e6e8', 0.12);
      const blue = [...hex('#1767ff'), 0], sky = [...hex('#6fd0ff'), 0], deep = [...hex('#0c2f8a'), 0], black = [...hex('#141018'), 0];
      for (const fly of [0, 1]) {
        for (const side of [-1, 1]) for (const hind of [1, 0])
          b.add([0, 0, 0, 1], [0, 1, 0, 0], [KIND.WING, fly, side, hind], [0, 0.4, b.rnd(), 0], [0, 0, 0, 0], blue, hind ? deep : sky);
        b.add([0, 0, 0, 1], [0, 1, 0, 0], [KIND.BODY, fly, 0, 0], [0, 0.4, 0, 0], [0, 0, 0, 0], black, black);
      }
    },
  },

  medley: {
    name: 'Lily medley', file: 'medley.html', accent: '#ffd35c', seed: 37,
    note: 'Eleven lilies in seven colours, spelled out in keyboard characters.',
    mode: 1, cell: [4, 6], size: [3.0, 4.2], pitch: 0.06, turn: 0.4, glow: 0.2, expose: 1.7, fill: 0.3,
    stars: 90, starSize: 1, starColor: [0.6, 0.62, 0.7],
    build(b) {
      const colours = {
        red: ['#b80d18', '#f2473c'], white: ['#e6dcc4', '#ffffff'], gold: ['#e08a00', '#ffdf55'], orchid: ['#a01fae', '#f0a0f2'],
        peach: ['#e2603f', '#ffdcc0'], wine: ['#6a0c2c', '#c93a6a'], coral: ['#d63a26', '#ffa387'],
      };
      const list = [
        ['red', 0.0, 0.70, 0.40, 0.68], ['orchid', -0.46, 0.08, 0.62, 0.66], ['white', 0.46, 0.12, 0.52, 0.70], ['peach', 0.04, -0.50, 0.70, 0.72],
        ['gold', -0.84, 0.52, 0.05, 0.60], ['wine', 0.86, 0.56, 0.02, 0.60], ['gold', -0.80, -0.44, 0.22, 0.56], ['red', 0.84, -0.46, 0.15, 0.56],
        ['white', -0.52, 1.10, -0.10, 0.56], ['gold', 0.54, 1.12, -0.10, 0.56], ['coral', 0.0, 1.38, -0.20, 0.54],
      ];
      const after = list.map(([c, x, y, z, size], i) => lily(b, [x, y, z], [x * 0.7, y * 0.3 + 0.12, 0.95], size,
        { inner: colours[c][0], edge: colours[c][1], spots: 0.9, curl: 1.45, anther: '#7a2f0e', start: 1.7 + (list.length - i) * 0.16 }));
      const buds = [[-0.98, 1.12, -0.2, 'orchid'], [1.0, 1.16, -0.2, 'peach'], [-0.28, 1.66, -0.3, 'red'], [0.34, 1.62, -0.3, 'white']];
      buds.forEach(([x, y, z, c]) => lily(b, [x, y - 0.2, z], [x * 0.5, 1, 0.1], 0.42, { inner: colours[c][0], edge: '#c9d88a', open: 0.05, start: 1.6 }));
      after.forEach(f => f());
      [...list, ...buds.map(([x, y, z]) => ['', x, y - 0.2, z])].forEach(([, x, y, z], i) => stem(b, [x * 0.16, -1.8, z * 0.2], [x, y, z - 0.02], 0.022, i * 0.06, '#1f5e2a', '#8fd077', 0.4));
      for (let i = 0; i < 5; i++) dress(b, [list[i][1] * 0.16, -1.8, 0], [list[i][1], list[i][2], list[i][3] - 0.1], 7, 0.5, 0.3, '#185225', '#79c866', 0.25);
      for (let i = 0; i < 36; i++) {
        const a = i * GOLDEN, r = b.rnd(0.35, 1.0);
        leaf(b, [Math.cos(a) * 0.08, -1.8 + b.rnd(0, 0.4), Math.sin(a) * 0.08], [Math.cos(a) * r, b.rnd(-1.65, -0.65), Math.sin(a) * r], b.rnd(0.04, 0.075), 0.2 + i * 0.03, '#17521f', '#7fd06b', 0.3);
      }
    },
  },

  electric: {
    name: 'Electric lily', file: 'electric.html', accent: '#a98bff', seed: 41,
    note: 'Red lilies with a live violet current running off every petal.',
    mode: 3, cell: [1.5, 1.5], size: [3.3, 3.95], pitch: 0.04, turn: 0.35, glow: 0.4, grain: 0.5, expose: 1.45, hair: 24,
    build(b) {
      const red = { inner: '#a3041a', edge: '#ee1f3c', spots: 1, curl: 1.8, thread: '#b9a03c', anther: '#b8401a', tip: '#7a1f3a' };
      const list = [
        { at: [-0.62, 0.80, 0.1], face: [-0.45, 0.35, 0.85], size: 0.84, start: 1.5 },
        { at: [0.54, 0.22, 0.3], face: [0.6, 0.3, 0.75], size: 0.94, start: 1.9 },
        { at: [-0.50, -0.52, 0.38], face: [-0.5, -0.2, 0.85], size: 0.92, start: 2.3 },
        { at: [0.70, -0.62, 0.05], face: [0.6, -0.45, 0.7], size: 0.72, start: 2.1, open: 0.66, inner: '#d98a10', edge: '#ffd06a' },
      ];
      const after = list.map(f => lily(b, f.at, f.face, f.size, { ...red, ...f }));
      const buds = [[0.34, 1.02, -0.1, 0.70, 0.03], [0.98, 0.98, -0.25, 0.5, 0.02]];
      buds.forEach(([x, y, z, size, open], i) => lily(b, [x, y, z], [x * 0.5, 1, 0.05], size, { inner: i ? '#6d7a26' : '#a04a30', edge: '#c4c458', open, start: 1.4 }));
      after.forEach(f => f());
      const root = [0.02, -1.9, 0];
      [...list.map(f => f.at), ...buds].forEach((p, i) => stem(b, root, [p[0], p[1], p[2] - 0.05], i < 4 ? 0.036 : 0.024, i * 0.15, '#0d4a26', '#4fae5c', 0.1));
      dress(b, root, buds[0], 18, 0.62, 0.3, '#08351b', '#3da457', 0.15);
      for (let i = 0; i < 10; i++) {
        const a = i * GOLDEN, r = b.rnd(0.4, 0.8);
        leaf(b, [0, -1.85 + i * 0.03, 0], [Math.cos(a) * r, b.rnd(-1.6, -1.0), Math.sin(a) * r * 0.7], 0.07, 0.3 + i * 0.06, '#08351b', '#3da457', 0.15);
      }
    },
  },

  terminal: {
    name: 'Terminal peony', file: 'terminal.html', accent: '#f4a3b8', seed: 53,
    note: 'One peony that opens, holds, folds itself shut and starts again.',
    mode: 2, cell: [6, 10], size: [3.5, 3.3], pitch: 0.86, turn: 0.55, glow: 0.4, expose: 1.15, fill: 0.1,
    age(t) { const p = t % 15; return p < 10 ? p : Math.max(0, 5.6 - (p - 10) * 1.2); },
    build(b) {
      rose(b, [0, -0.45, 0], [0, 1, 0.001], 1.36, { dark: '#5e0f30', light: '#ff8fb2', petals: 64, crowd: 0.75, frill: 1, span: 0.72, lean: 1.3, lines: 0.75, start: 0.7, time: 3.4, stagger: 1.4 });
      for (let i = 0; i < 9; i++) {
        const a = i * TAU / 9 + 0.2;
        leaf(b, [Math.cos(a) * 0.2, -0.5, Math.sin(a) * 0.2], [Math.cos(a) * 1.75, -0.45, Math.sin(a) * 1.75], 0.24, 0.4 + i * 0.05, '#1d4a2b', '#5f9a62', 0.2, 0.05, 0.2);
      }
    },
  },
};

window.Flowers.SCENES = SCENES;
window.Flowers.ORDER = Object.keys(SCENES);
window.Flowers.PARTS = { lily, rose };
})();
