/* The five arrangements. Change colours, positions and timings here. */
(function () {
'use strict';
const { KIND } = window.Flowers;
const TAU = Math.PI * 2, GOLDEN = 2.39996;
const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);

/* A lily is six petals, six stamens and a pistil. */
function lily(b, at, facing, size, o) {
  const inner = hex(o.inner), edge = hex(o.edge), open = o.open ?? 1;
  const roll = b.rnd(0, TAU);
  for (let k = 0; k < 6; k++) {
    const front = k % 2;
    b.add([...at, size], [...facing, 0],
      [KIND.LILY, roll + k * TAU / 6 + b.rnd(-0.06, 0.06), front ? 0.25 : 0.18, 0],
      [o.start + b.rnd(0, 0.5), 2.6, b.rnd(), front ? 1 : 1.04],
      [(front ? 0.36 : 0.5) + b.rnd(-0.05, 0.05), (o.curl ?? 1.5) + b.rnd(-0.15, 0.25), open, 0],
      [...inner, o.spots ?? 0], [...edge, o.glass ?? 0]);
  }
  return () => {                       // stamens go after every petal
    if (open < 0.5) return;
    const anther = hex(o.anther || '#c4541a'), thread = hex(o.thread || '#d9e2a0');
    for (let k = 0; k < 7; k++) {
      const pistil = k === 6, a = roll + (k + 0.5) * TAU / 6;
      const bend = pistil ? [0.05, 0.12] : [0.16, 0.62], len = pistil ? 0.84 : 0.7;
      const time = [o.start + 1.1, 1.8, b.rnd(), len];
      b.add([...at, size], [...facing, 0], [KIND.FILAMENT, a, pistil ? 0.02 : 0.013, 0], time, [...bend, 0, 0], [...thread, 0], [...thread, 0]);
      b.add([...at, size], [...facing, 0], [KIND.ANTHER, a, pistil ? 0.045 : 0.085, 0], time, [...bend, 0, 0], [...(pistil ? thread : anther), 0], [...anther, 0]);
    }
  };
}

/* A rose is one petal repeated around the golden angle. */
function rose(b, at, facing, size, o) {
  const dark = hex(o.dark), light = hex(o.light), n = o.petals || 17;
  for (let k = 0; k < n; k++) {
    const q = k / (n - 1);
    b.add([...at, size], [...facing, 0], [KIND.ROSE, k * GOLDEN, 0, q],
      [o.start + (1 - q) * (o.stagger ?? 0.6), o.time ?? 2.4, b.rnd(), (o.heart ?? 0.62) * (1 - q) + q],
      [o.lean ?? 1.25, o.span ?? 1, 1, 0], [...dark, 0], [...light, o.heart ? 1 : 0]);
  }
}

function stem(b, from, to, r, start, c1, c2, sag = 0.25) {
  const mid = [from[0] + (to[0] - from[0]) * sag, (from[1] + to[1]) / 2 + 0.1, (from[2] + to[2]) / 2 - 0.1];
  b.add([...from, r], [...to, 0], [KIND.STEM, 0, 0, 0], [start, 1.8, b.rnd(), 0], [...mid, 0], [...hex(c1), 0], [...hex(c2), 0]);
}
function leaf(b, from, to, w, start, c1, c2, glow = 0, lift = 0.35) {
  const mid = [(from[0] + to[0]) / 2 - (to[0] - from[0]) * 0.2, (from[1] + to[1]) / 2 + lift, (from[2] + to[2]) / 2];
  b.add([...from, 0], [...to, 0], [KIND.LEAF, b.rnd(-0.7, 0.7), w, 0], [start, 1.9, b.rnd(), 0], [...mid, 0], [...hex(c1), 0], [...hex(c2), glow]);
}

const SCENES = {
  lilies: {
    name: 'Glass lilies', file: 'lilies.html', accent: '#ff9fce', seed: 11,
    note: 'Two pink lilies and a bud, lit from the edges, standing in smoke.',
    mode: 0, cell: [4, 5], size: [3.1, 3.5], pitch: 0.05, turn: 0.22, glow: 0.62,
    smoke: 1, smokeTint: [0.62, 0.24, 0.40], stars: 46, starSize: 9, starColor: [1, 0.86, 0.93],
    build(b) {
      const pink = { inner: '#cf2468', edge: '#ff9cc6', glass: 0.85, spots: 0.35, thread: '#fff2dc', anther: '#e08a4a' };
      const base = [0.12, -1.75, 0];
      const blooms = [
        { at: [0.2, 0.62, 0], face: [0.16, 0.62, 0.8], size: 0.98, start: 1.9 },
        { at: [-0.52, -0.34, 0.35], face: [-0.32, 0.5, 0.85], size: 0.95, start: 2.5 },
        { at: [0.72, -0.62, 0.1], face: [0.3, 1, 0.12], size: 1.02, start: 2.2, open: 0.09 },
      ];
      const after = blooms.map(f => lily(b, f.at, f.face, f.size, { ...pink, ...f }));
      after.forEach(f => f());
      blooms.forEach((f, i) => stem(b, [base[0] + i * 0.05 - 0.05, base[1], base[2]], f.at, 0.045, i * 0.2, '#48703a', '#d9f0a8'));
      for (let i = 0; i < 15; i++) {
        const side = i % 2 ? 1 : -1, reach = b.rnd(0.35, 1.05);
        leaf(b, [base[0] + side * 0.03, base[1] + b.rnd(0, 0.45), 0.1], [base[0] + side * reach, b.rnd(-1.25, -0.25), b.rnd(-0.4, 0.5)], b.rnd(0.05, 0.1), 0.3 + i * 0.08, '#2f5a30', '#a9d98a', 0.8);
      }
    },
  },

  bouquet: {
    name: 'Wrapped bouquet', file: 'bouquet.html', accent: '#e58a9f', seed: 23,
    note: 'Stargazer lilies and roses in tissue paper, with two butterflies circling.',
    mode: 0, cell: [4, 4], size: [3.5, 4.15], pitch: 0.16, turn: 0.5, glow: 0.14, butterflies: true,
    build(b) {
      const middle = [0, 0.62, 0], tie = [0, -1.22, 0], after = [];
      const place = (x, y, r) => {
        const z = Math.sqrt(Math.max(0.05, 1 - x * x - y * y));
        return { dir: [x, y + 0.12, z], at: [middle[0] + x * r, middle[1] + y * r * 0.85, middle[2] + z * r * 0.8] };
      };
      const star = { inner: '#d81b6a', edge: '#ffe9f1', spots: 1, curl: 1.35, anther: '#c8500f', thread: '#dfe8a4' };
      [[-0.5, 0.62], [0.52, 0.6], [-0.42, -0.3], [0.52, -0.26], [-0.97, 0.12], [0.98, 0.16], [0.02, 0.97]].forEach(([x, y], i) => {
        const p = place(x, y, 0.92);
        after.push(lily(b, p.at, p.dir, 0.66, { ...star, start: 1.4 + i * 0.22 }));
      });
      for (let i = 0; i < 6; i++) {    // the far side, for when you turn it
        const a = Math.PI + (i + 0.5) / 6 * Math.PI, y = i % 2 ? 0.45 : 0;
        const d = [Math.cos(a) * 0.9, y, Math.sin(a) * 0.9];
        after.push(lily(b, [d[0] * 0.85, middle[1] + y * 0.8, d[2] * 0.85], [d[0], y + 0.3, d[2]], 0.62, { ...star, start: 1.6 + i * 0.1 }));
      }
      after.forEach(f => f());
      [[0.02, 0.36, '#6d1f35', '#cf7480'], [0.02, -0.12, '#7a2c38', '#d98a86'], [0.03, -0.62, '#6d1f35', '#c96a78'], [0.38, 0.16, '#8c6a45', '#e2bf92'], [-0.36, 0.17, '#8c6a45', '#dcb58a'], [-0.82, -0.42, '#7a2c38', '#cf7480'], [0.86, -0.4, '#7a2c38', '#cf7480'], [0, 0.98, '#6d1f35', '#c96a78']].forEach(([x, y, dark, light], i) => {
        const p = place(x, y, 0.8);
        rose(b, p.at, p.dir, 0.46, { dark, light, start: 1.1 + i * 0.12 });
      });
      for (let i = 0; i < 26; i++) {
        const a = i * GOLDEN, y = b.rnd(-0.5, 0.85), r = Math.sqrt(1 - y * y * 0.8);
        const d = [Math.cos(a) * r, y, Math.sin(a) * r];
        leaf(b, d.map((v, k) => middle[k] + v * 0.35), d.map((v, k) => middle[k] + v * 1.1), 0.13, 0.5 + i * 0.03, '#12351f', '#3f7d47', 0, 0.12);
      }
      for (const [r, h, turn, c1, c2] of [[1.22, 1.72, 0.2, '#c77588', '#eab0bb'], [1.12, 1.5, 0.9, '#b9667a', '#dd98a7']])
        b.add([...tie, 1], [0, 1, 0, 0], [KIND.PAPER, 0, r, 0], [0.1, 2.2, turn, h], [0, 0, 0, 0], [...hex(c1), 0], [...hex(c2), 0]);
      const silk = [...hex('#d8c6c8'), 0], knot = [0.0, tie[1], 0.2];
      for (const side of [-1, 1]) {
        b.add([...knot, 0.09], [0, 0, 0, 0], [KIND.BOW, 0, side, 0], [2.4, 1.4, 0.5, 0.5], [0, 0, 0, 0], silk, silk);
        b.add([...knot, 0], [side * 0.28, tie[1] - 0.52, 0.42, 0], [KIND.LEAF, 0.1, 0.05, 1], [2.6, 1.4, 0.5, 0], [side * 0.22, tie[1] - 0.1, 0.42, 0], silk, silk);
      }
      const blue = [...hex('#1f6dff'), 0], sky = [...hex('#7fd0ff'), 0], ink = [...hex('#0a1430'), 0];
      for (const fly of [0, 1]) for (const side of [-1, 1]) for (const hind of [1, 0])
        b.add([0, 0, 0, 1], [0, 1, 0, 0], [KIND.WING, fly, side, hind], [0, 0.4, 0, 0], [0, 0, 0, 0], blue, hind ? ink : sky);
    },
  },

  medley: {
    name: 'Lily medley', file: 'medley.html', accent: '#ffd35c', seed: 37,
    note: 'Eleven lilies in seven colours, spelled out in keyboard characters.',
    mode: 1, cell: [5, 7], size: [3.0, 4.2], pitch: 0.06, turn: 0.35, glow: 0.2,
    stars: 90, starSize: 1, starColor: [0.6, 0.62, 0.7],
    build(b) {
      const colours = {
        red: ['#e0141f', '#ff5a4d'], white: ['#e9dfd0', '#ffffff'], gold: ['#f0b400', '#ffe873'], orchid: ['#b52fc0', '#f3a4f4'],
        peach: ['#ef7f5e', '#ffe2cc'], wine: ['#8c1238', '#e0527e'], coral: ['#e8503a', '#ffb39b'],
      };
      const list = [
        ['red', 0.0, 0.72, 0.42, 0.72], ['orchid', -0.42, 0.1, 0.6, 0.7], ['white', 0.42, 0.14, 0.5, 0.74], ['peach', 0.06, -0.48, 0.66, 0.76],
        ['gold', -0.78, 0.48, 0.05, 0.6], ['wine', 0.8, 0.52, 0.02, 0.6], ['gold', -0.74, -0.42, 0.2, 0.58], ['red', 0.8, -0.44, 0.15, 0.56],
        ['white', -0.5, 1.08, -0.1, 0.56], ['gold', 0.52, 1.1, -0.1, 0.56], ['coral', 0.0, 1.4, -0.2, 0.54],
      ];
      const after = list.map(([c, x, y, z, size], i) => lily(b, [x, y, z], [x * 0.55, y * 0.3 + 0.12, 1], size,
        { inner: colours[c][0], edge: colours[c][1], spots: 0.6, curl: 1.3, anther: '#8f3a12', start: 1.7 + (list.length - i) * 0.16 }));
      after.forEach(f => f());
      list.forEach(([, x, y, z], i) => stem(b, [x * 0.16, -1.75, z * 0.2], [x, y, z], 0.022, i * 0.06, '#2c7a35', '#a6f08c', 0.4));
      for (let i = 0; i < 34; i++) {
        const a = i * GOLDEN, r = b.rnd(0.35, 0.95);
        leaf(b, [Math.cos(a) * 0.08, -1.75 + b.rnd(0, 0.35), Math.sin(a) * 0.08], [Math.cos(a) * r, b.rnd(-1.6, -0.6), Math.sin(a) * r], b.rnd(0.035, 0.07), 0.2 + i * 0.03, '#1f6b2c', '#93e87d', 0.3);
      }
    },
  },

  electric: {
    name: 'Electric lily', file: 'electric.html', accent: '#a98bff', seed: 41,
    note: 'Red lilies with a live violet current running off every petal.',
    mode: 3, cell: [1.5, 1.5], size: [3.2, 3.8], pitch: 0.04, turn: 0.3, glow: 0.42, grain: 0.75, hair: 24,
    build(b) {
      const red = { inner: '#c4081f', edge: '#ff2c4c', spots: 1, curl: 1.7, thread: '#c9a93a', anther: '#d8481c' };
      const list = [
        { at: [-0.62, 0.78, 0.1], face: [-0.45, 0.35, 0.85], size: 0.88, start: 1.5 },
        { at: [0.52, 0.2, 0.3], face: [0.6, 0.3, 0.75], size: 0.98, start: 1.9 },
        { at: [-0.48, -0.55, 0.35], face: [-0.5, -0.28, 0.85], size: 0.95, start: 2.3 },
        { at: [0.62, -0.62, 0.05], face: [0.25, -1, 0.3], size: 0.72, start: 2.1, open: 0.42, inner: '#d6a02a', edge: '#ffb3c4' },
      ];
      const after = list.map(f => lily(b, f.at, f.face, f.size, { ...red, ...f }));
      const bud = lily(b, [0.32, 0.98, -0.1], [0.22, 1, 0.05], 0.72, { inner: '#7d8a2c', edge: '#d0c060', open: 0.03, start: 1.4 });
      after.forEach(f => f()); bud();
      const root = [0.02, -1.85, 0];
      [...list.map(f => f.at), [0.32, 0.98, -0.1]].forEach((p, i) => stem(b, root, [p[0], p[1], p[2] - 0.08], 0.04, i * 0.15, '#0d4a26', '#3fae5c', 0.1));
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1;
        leaf(b, [0, -1.5 + i * 0.12, 0], [side * b.rnd(0.4, 0.8), -1.25 + i * 0.12, b.rnd(-0.3, 0.2)], 0.09, 0.5 + i * 0.1, '#08351b', '#2f9c50', 0.2, 0.2);
      }
    },
  },

  terminal: {
    name: 'Terminal peony', file: 'terminal.html', accent: '#f4a3b8', seed: 53,
    note: 'One peony that opens, holds, folds itself shut and starts again.',
    mode: 2, cell: [8, 13], size: [4.0, 3.7], pitch: 1.12, turn: 0.55, glow: 0.4,
    age(t) { const p = t % 14; return p < 9 ? p : Math.max(0, 5.2 - (p - 9) * 1.15); },
    build(b) {
      rose(b, [0, -0.2, 0], [0, 1, 0.001], 1.32, { dark: '#4a0f27', light: '#f59ab4', petals: 30, heart: 0.62, span: 0.66, lean: 1.45, start: 0.7, time: 3.2, stagger: 1.2 });
    },
  },
};

window.Flowers.SCENES = SCENES;
window.Flowers.ORDER = Object.keys(SCENES);
window.Flowers.PARTS = { lily, rose };
})();
