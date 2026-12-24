(function () {
'use strict';
const F = window.Flowers, $ = s => document.querySelector(s);
const canvas = $('#flower'), id = document.body.dataset.scene;

/* Where the flower may sit: whatever the text leaves free. */
function area(W, H) {
  const wide = W > 820 && W > H * 0.95;
  if (id) return wide ? { x: W * 0.36, y: 20, w: W * 0.62, h: H - 40 } : { x: 0, y: 60, w: W, h: H * 0.6 - 40 };
  return wide ? { x: W * 0.42, y: 20, w: W * 0.56, h: H - 40 } : { x: 0, y: 64, w: W, h: H * 0.5 - 56 };
}

let view;
try { view = new F.View(canvas, area); }
catch (err) {
  console.error(err);
  const p = document.createElement('p');
  p.className = 'nogl';
  p.textContent = 'These flowers need WebGL 2. Turn on hardware acceleration in your browser settings, or open this page in a current Chrome, Edge, Firefox or Safari.';
  document.body.append(p);
}
const accent = s => document.documentElement.style.setProperty('--accent', s.accent);

/* ---------- home ---------- */
if (!id) {
  const list = $('#index'), note = $('#note');
  let at = 0, timer;
  const links = F.ORDER.map((key, i) => {
    const s = F.SCENES[key], li = document.createElement('li'), a = document.createElement('a');
    a.href = s.file; a.textContent = s.name;
    a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') pick(i); });
    a.addEventListener('focus', () => pick(i));
    li.append(a); list.append(li); return a;
  });
  const pick = (i, force) => {
    clearTimeout(timer);
    if (!view || !view.still) timer = setTimeout(() => pick((at + 1) % links.length), 13000);
    if (i === at && !force) return;
    at = i; const s = F.SCENES[F.ORDER[i]];
    links.forEach((a, k) => a.classList.toggle('on', k === i));
    note.textContent = s.note; accent(s); if (view) view.show(s);
  };
  pick(0, true);
  return;
}

/* ---------- a flower page ---------- */
const s = F.SCENES[id], k = F.ORDER.indexOf(id), n = F.ORDER.length;
accent(s);
$('#name').textContent = s.name; $('#note').textContent = s.note;
for (const [sel, i] of [['#prev', (k + n - 1) % n], ['#next', (k + 1) % n]]) {
  const t = F.SCENES[F.ORDER[i]]; $(sel).href = t.file; $(sel).querySelector('span').textContent = t.name;
}
if (view) view.show(s);

/* The listing is the code that is drawing the flower, not a prop. */
const dedent = src => {
  const l = src.split('\n'), pad = Math.min(...l.slice(1).filter(x => x.trim()).map(x => x.match(/^ */)[0].length));
  return l.map((x, i) => i ? x.slice(pad) : x).join('\n');
};
const shapes = F.SURFACE.trim().split(/\n\n/);
const pickShapes = { bouquet: [0, 1, 2], terminal: [1] }[id] || [0];
const parts = [...pickShapes.map(i => shapes[i]), (id === 'terminal' ? F.PARTS.rose : F.PARTS.lily).toString(), s.build.toString()];
const lines = parts.map(dedent).join('\n\n').split('\n');

const box = $('#code');
const paint = (el, text) => {
  el.textContent = '';
  const re = /(\/\/.*$)|('[^']*')|\b(\d+\.?\d*)\b|\b(vec[234]|float|int|const|for|return|function|if|let|of)\b/g;
  let i = 0, m;
  while ((m = re.exec(text))) {
    el.append(text.slice(i, m.index));
    const sp = document.createElement('span'); sp.className = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : 'k';
    sp.textContent = m[0]; el.append(sp); i = m.index + m[0].length;
  }
  el.append(text.slice(i));
};
let run = 0;
function type() {
  const me = ++run; box.textContent = '';
  const row = i => {
    const d = document.createElement('div'), c = document.createElement('code');
    d.dataset.n = i + 1; d.append(c); box.append(d);
    while (box.childElementCount > 60) box.firstChild.remove();
    return c;
  };
  if (view && view.still) { lines.slice(0, 60).forEach((t, i) => paint(row(i), t)); return; }
  let i = 0, ch = 0, el = row(0), last = performance.now(), due = 0;
  (function step(now) {
    if (me !== run) return;
    due += Math.min(80, Math.max(0, now - last)) * 0.075; last = now;
    while (due >= 1) {
      due--;
      if (ch >= lines[i].length) {
        paint(el, lines[i]); i = (i + 1) % lines.length; ch = 0; el = row(i);
        ch = lines[i].match(/^ */)[0].length; el.textContent = lines[i].slice(0, ch);
      } else el.textContent = lines[i].slice(0, ++ch);
    }
    requestAnimationFrame(step);
  })(last);
}
type();
$('#replay').addEventListener('click', () => { if (view) view.replay(); type(); });
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowLeft') location.href = $('#prev').href;
  if (e.key === 'ArrowRight') location.href = $('#next').href;
});
})();
