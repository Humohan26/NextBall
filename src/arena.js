const $ = (id) => document.getElementById(id),
  canvas = $('court'),
  W = 1440,
  H = 672;
let c = canvas.getContext('2d');
function resize() {
  const s = Math.min(innerWidth / W, innerHeight / 810);
  $('wrap').style.cssText = 'width:' + W * s + 'px;height:' + 810 * s + 'px';
  $('game').style.transform = 'scale(' + s + ')';
  const res = Math.max(1, Math.min(2, s * devicePixelRatio));
  canvas.width = Math.round(W * res);
  canvas.height = Math.round(H * res);
  c.setTransform(res, 0, 0, res, 0, 0);
}
window.addEventListener('resize', resize);
resize();
const PI = Math.PI,
  clamp = (x, l = 0, h = 1) => Math.min(h, Math.max(l, x)),
  lerp = (a, b, t) => a + (b - a) * t;
function shape(pts, fill, stroke, w = 1, close = true) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (close) c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.stroke();
  }
}
function line(x, y, u, v, col, w = 1) {
  shape(
    [
      [x, y],
      [u, v],
    ],
    null,
    col,
    w,
    false,
  );
}
function box(x, y, w, h, col, r = 0) {
  c.fillStyle = col;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function oval(x, y, a, b, col, stroke, w = 1) {
  c.beginPath();
  c.ellipse(x, y, Math.abs(a), Math.abs(b), 0, 0, PI * 2);
  c.fillStyle = col;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.stroke();
  }
}
// 画布逻辑高度是 672，而页面可视高度是 594。浏览器会把整个 canvas
// 压缩到 594px，直接 fillText 会让字面被纵向压扁。只对文字补回这一段
// 缩放，球场和角色仍沿用现有的 16:9 布局。
const TEXT_Y_FIX = 672 / 594;
function txt(t, x, y, size = 18, col = '#fff', align = 'center', weight = 800) {
  c.save();
  c.translate(x, y);
  c.scale(1, TEXT_Y_FIX);
  c.fillStyle = col;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.font = weight + ' ' + size + 'px "Microsoft YaHei UI",Arial,sans-serif';
  c.fillText(t, 0, 0);
  c.restore();
}
function gradient(y, h, ...cs) {
  let g = c.createLinearGradient(0, y, 0, y + h);
  cs.forEach((v, i) => g.addColorStop(i / (cs.length - 1), v));
  return g;
}
function tile(l, b, r, t, fill, edge, w) {
  shape(
    [
      [l, b],
      [r, b],
      [r, t],
      [l, t],
    ].map((p) => proj(...p)),
    fill,
    edge,
    w,
  );
}
let seed = 7;
const nextSeed = (value) => (1664525 * value + 1013904223) >>> 0;
// 首页用种子的副本预演站位。真正开球才推进比赛随机序列。
function previewRandom() {
  let value = seed;
  return () => (value = nextSeed(value)) / 4294967296;
}
function rand() {
  seed = nextSeed(seed);
  return seed / 4294967296;
}
function cache(draw) {
  const off = document.createElement('canvas');
  off.width = W * 1.5;
  off.height = H * 1.5;
  let save = c;
  c = off.getContext('2d');
  c.scale(1.5, 1.5);
  draw();
  c = save;
  return off;
}
const arena = cache(() => {
  box(0, 0, W, H, gradient(0, 160, '#10192e', '#395675'));
  for (let i = 0; i < 8; i++) {
    let x = i * 203 - 6;
    box(x, 0, 12, 118, '#101e37');
    box(x + 12, 0, 3, 118, '#446080');
    for (let j = 0; j < 5; j++) box(x + 23 + j * 34, 3, 30, 22, '#5883a344', 2);
    c.shadowBlur = 20;
    c.shadowColor = '#8fdfff';
    box(x + 21, 17, 166, 4, '#dff7ff', 4);
    c.shadowBlur = 0;
  }
  for (let r = 0; r < 4; r++) {
    let y = 36 + r * 16;
    box(0, y + 3, W, 13, '#1c304c');
    line(0, y + 3, W, y + 3, '#607b98', 1);
    for (let i = 0; i < 120; i++) {
      let x = i * 12 + rand() * 7,
        v = y + rand() * 6;
      if (x % 405 < 34) continue;
      oval(
        x,
        v + 7,
        6,
        7,
        ['#4773a1', '#243550', '#bfd5df', '#6fbabe', '#df855b', '#333d63'][Math.floor(rand() * 6)],
      );
      oval(x, v, 4.5, 5, '#c5947e');
      oval(x, v - 2, 5, 4, '#142339');
    }
  }
  box(0, 27, W, 82, gradient(27, 82, '#0c19385c', '#0b1a3488'));
  box(0, 96, W, 28, '#14243f');
  for (let i = 0; i < 9; i++) {
    const x = i * 168 - 35;
    box(x, 97, 165, 24, i % 2 ? '#215365' : '#263b5e', 1);
    txt(i % 2 ? '///   NEXT BALL' : '青  春  联  赛', x + 82, 110, 14, '#b1d9ec');
  }
  box(0, 124, W, H - 124, gradient(124, 560, '#17617a', '#208999', '#10506a'));
  for (let i = 0; i < 34; i++) {
    let x = rand() * W;
    shape(
      [
        [x, 124],
        [x + 24, 124],
        [x * 2 - 674, 672],
        [x * 2 - 757, 672],
      ],
      '#ffffff05',
    );
  }
  tile(-4.5, -9, 4.5, 9, gradient(136, 520, '#ef905b', '#ffc27b', '#f8a05e'));
  for (let i = 0; i < 50; i++)
    for (let j = -1; j < 7; j++) {
      let x = -4.5 + i * 0.18,
        y = -9 + j * 3 + ((i * 7) % 11) * 0.27;
      if (y >= 9) continue;
      tile(
        x,
        Math.max(y, -9),
        x + 0.18,
        Math.min(9, y + 3),
        'rgba(123,54,31,' + rand() * 0.078 + ')',
        '#af623215',
        0.6,
      );
    }
  tile(-4.5, -3, 4.5, 3, '#f466373a');
  for (let i of [-3, 0, 3]) {
    line(...proj(-4.5, i).slice(0, 2), ...proj(4.5, i).slice(0, 2), '#fff9de', 3);
    for (let s of [-1, 1])
      for (let j = 0; j < 5; j++)
        tile(s * (4.63 + j * 0.3), i - 0.045, s * (4.8 + j * 0.3), i + 0.045, '#fff9de');
  }
  tile(-4.5, -9, 4.5, 9, null, '#fffbe3', 4);
  for (let s of [-1, 1]) {
    c.save();
    c.translate(720 + s * 532, 454);
    c.rotate(s * 1.32);
    txt('NEXT  BALL', 0, 0, 55, '#e3fffe29', 'center', 'italic 1000');
    c.restore();
  }
  const v = c.createRadialGradient(720, 300, 290, 720, 300, 811);
  v.addColorStop(0, '#05253c00');
  v.addColorStop(1, '#0319338c');
  box(0, 0, W, H, v);
});
const net = cache(() => {
  let top = proj(0, 0, 2.43)[1],
    bt = top + 68;
  for (let i = -355; i <= 355; i += 10) line(720 + i, top, 720 + i, bt, '#18263859', 1);
  for (let j = 0; j <= 7; j++) line(365, top + j * 9.7, 1075, top + j * 9.7, '#101e3459', 1);
  line(348, bt, 1092, bt, '#effaff99', 2);
  line(348, top + 3, 1092, top + 3, '#12223b66', 6);
  line(348, top, 1092, top, '#ffffffed', 6);
  for (let s of [-1, 1]) {
    let x = 720 + s * 375;
    oval(x, 318, 19, 6, '#08153366');
    box(x - 6, 133, 12, 182, '#ceddea', 4);
    box(x - 13, 170, 26, 147, '#122747', 6);
    box(x - 11, 173, 6, 140, '#345781', 3);
    for (let i = 0; i < 3; i++) line(x - 5, 215 + i * 9, x + 5, 208 + i * 9, '#65ead8', 4);
    for (let i = 0; i < 14; i++)
      box(718 + s * 351, 86 + 9 * i, 4, 9, i % 2 ? '#fafafa' : '#ff4a39');
  }
});
const ink = '#111d31';
function sprite(p, project = proj) {
  const [x, y, s] = project(p.x, p.y, p.jump || 0),
    f = s / 86,
    front = p.away,
    lib = p.lib;
  const rival = front && !p.homeFace;
  const dark = lib ? '#cf8022' : rival ? ['#9e273c', '#492671', '#28344a'][ch] : '#103153',
    base = lib ? '#ffd862' : rival ? ['#f65348', '#9755d6', '#edf1fa'][ch] : '#164767',
    bright = lib ? '#ffed99' : rival ? ['#ffae7f', '#e1aeff', '#6786bc'][ch] : '#4be0cf';
  const skin = '#f7b685',
    shade = '#c37958',
    hair =
      !rival && p.n === 10
        ? '#e87121'
        : !rival && p.n === 11
          ? '#d2b467'
          : rival && p.n === 11
            ? '#aab4c3'
            : ['#17233a', '#452b30', '#252035', '#172437', '#693b31', '#203148'][p.n % 6];
  c.save();
  c.translate(x, y);
  c.scale(f, f);
  if (p.plunge != null && p === team[3] && p.dive && guard.dive) {
    // 以髋部为轴将躯干压向地板，手臂沿场地扑救方向伸直。
    const k = p.dive,
      v = p.lean,
      z = p.plunge;
    const dx = v * 86,
      dy = z * 44;
    const tilt =
      clamp(guard.dive.age / 0.18) * clamp((guard.dive.recovery - 0.02 - guard.dive.age) / 0.26);
    const form = guard.dive,
      fan = form.extended ? 1.31 : 1;
    const ax = dx * tilt * form.scale,
      ay = dy * tilt * form.scale;
    const a = targetNow(),
      reach = a && flight && passQuality(a) ? clamp((t / flight.d - 0.68) / 0.32) : 0;
    const [px, py] = platform();
    const stretchX = reach ? clamp((a[0] - px) * 86, -36, 36) * reach : 0;
    const stretchY = reach ? clamp((a[1] - py) * 40, -20, 20) * reach : 0;
    const h = -43 + 30 * k - 9 * Math.sin(k * PI) + (form.side ? 3 * k : 0);
    const bx = ax * 0.42,
      by = h - 46 * (1 - k) + ay * 0.45;
    const head = [ax * 0.64, by - 16 + ay * 0.13];
    const perp = [-z, v * 0.56];
    function stroke(a, b, w, col) {
      line(...a, ...b, ink, w + 4);
      line(...a, ...b, col, w);
    }
    for (const side of [-1, 1]) {
      const d = side * 20,
        ankle = [
          d * (1 - k) + d * perp[0] * k * 1.34 - ax * (0.72 + side * 0.13),
          -8 - ay * 0.78 + perp[1] * d * k - 9 * k,
        ];
      const knee = [
        d * 1.4 * (1 - k) - ax * 0.38 + d * perp[0] * k,
        -24 - ay * 0.38 + d * perp[1] * k,
      ];
      stroke(knee, ankle, 12, skin);
      stroke([side * 9, h], knee, 17, ink);
      oval(...ankle, 12, 6, '#fff', ink, 3);
      const elbow = [
        bx + ax * 0.31 + side * 16 * perp[0],
        by + ay * 0.31 + side * 13 * perp[1] + 10 * (1 - k),
      ];
      const trailing = side === (v > 0 ? -1 : 1);
      const arm = form.extended && trailing ? 0.36 : form.side && trailing ? 0.72 : fan;
      const hand = [
        ax * arm + stretchX + side * 8 * perp[0],
        -18 + stretchY + ay * arm * 0.95 + side * 6 * perp[1] - 42 * (1 - k),
      ];
      stroke([bx + side * 14, by], elbow, 12, skin);
      stroke(elbow, hand, 10, skin);
      oval(...hand, 7, 6, skin, ink, 2);
    }
    stroke([0, h], [bx, by], 41, base);
    line(0, h, bx, by, bright, 26);
    txt(String(p.n), bx * 0.46, lerp(h, by, 0.46), 20, ink);
    c.translate(...head);
    c.rotate(0.8 * v * k);
    oval(0, 0, 18, 17, skin, ink, 3);
    shape(
      [
        [-18, 6],
        [-22, -9],
        [-15, -7],
        [-13, -19],
        [-7, -14],
        [1, -25],
        [6, -15],
        [19, -19],
        [16, -8],
        [23, -9],
        [16, 10],
        [3, 17],
        [-12, 13],
      ],
      hair,
      ink,
      3,
    );
    line(-17, -5, -3, -11, base, 4);
    line(-3, -11, 17, -6, base, 4);
    c.restore();
    return;
  }
  if (p.dive) {
    c.translate(0, -15 * p.dive);
    c.rotate(p.dive * p.lean * 0.74);
  }
  const crouch = p.crouch || 0,
    swing = p.swing || 0,
    pose = p.pose,
    lean = p.lean || 0;
  const knee = p.kneel || 0,
    depth = p.depth || 0,
    retreat = p.backstep || 0;
  let hip = -70 + crouch * 26 + 14 * knee,
    neck = hip - 53 + crouch * 7 + depth * 8 + retreat * 11,
    dx = lean * 27 - 18 * knee + 10 * retreat;
  function limb(a, b, e, col, w) {
    shape([a, b, e], null, ink, w + 4, false);
    shape([a, b, e], null, col, w, false);
    shape(
      [
        [a[0] - 2, a[1]],
        [b[0] - 2, b[1]],
        [e[0] - 2, e[1]],
      ],
      null,
      '#ffffff35',
      w * 0.26,
      false,
    );
  }
  for (let d of [-1, 1]) {
    let k = [d * (20 + 13 * crouch) + dx * 0.24, hip + 30 - crouch * 15],
      foot = [d * (25 + crouch * 18) - dx * 0.35, -7 - (p.jump ? (d == 1 ? 13 : 5) : 0)];
    if (knee && d === -1) {
      k[0] = lerp(k[0], -23, knee);
      k[1] = lerp(k[1], -7, knee);
      foot[0] += 14 * knee;
      foot[1] += 14 * knee;
    }
    if (knee && d === 1) {
      k[1] -= 15 * knee;
      foot[1] -= 9 * knee;
    }
    if (retreat) foot[1] += d * 13 * retreat;
    if (depth) {
      foot[1] += d * depth * p.step * 12;
      k[1] += d * depth * p.step * 7;
    }
    if (p.lunge) {
      foot[0] += d * p.lunge * 18;
      k[0] += lean * 12 * p.lunge;
    }
    if (p.step) {
      k[0] += p.step * 12;
      k[1] -= Math.max(0, d * p.step) * 12;
      foot[0] += p.step * 15;
      foot[1] -= Math.max(0, d * p.step) * 22;
    }
    limb([d * 9, hip], k, foot, skin, 13);
    limb(
      [d * 8, hip - 4],
      [d * 13, hip + 8],
      [d * 17 + dx * 0.12, hip + 17 - crouch * 9],
      '#162339',
      20,
    );
    line(k[0], k[1] - 3, k[0], k[1] + 7, '#203149', 17);
    line(foot[0], foot[1], lerp(foot[0], k[0], 0.52), lerp(foot[1], k[1], 0.52), '#f8f6e5', 12);
    oval(foot[0] + d * 3, foot[1], 12, 6, '#f4f5ed', ink, 2.7);
    line(foot[0] - 5, foot[1], foot[0] + 4, foot[1] - 2, dark, 3);
  }
  const arms = (d) => {
    let a = [dx + d * 21, neck + 8],
      b = [dx + d * (32 + 9 * crouch), neck + 29],
      e = [dx + d * (35 + 15 * crouch), neck + 48 - crouch * 18];
    if (p.step) {
      b[0] -= p.step * 12;
      e[0] -= p.step * 23;
      e[1] -= Math.max(0, -d * p.step) * 20;
    }
    if (pose === 'block' || pose === 'set') {
      b = [dx + d * (pose === 'block' ? 27 : 32), neck - 15];
      e = [dx + d * (pose === 'block' ? 29 : 12), neck - 44];
    }
    if (pose === 'dig') {
      b = [dx + d * (21 + 9 * knee) + lean * 21 + 12 * knee, neck + 15 - knee * 13];
      e = [
        dx + d * 5 + lean * (40 + 20 * (p.lunge || 0)) + 25 * knee,
        neck + 22 - knee * 35 + retreat * 18,
      ];
      if (knee || retreat) {
        const a = targetNow();
        if (a) {
          const [tx, ty] = proj(...a),
            pull = Math.max(knee, retreat);
          e = [
            lerp(e[0], clamp((tx - x) / f, -77, 77) + d * 5, pull),
            lerp(e[1], (ty - y) / f + 8, pull),
          ];
        }
      }
    }
    if (pose === 'hit') {
      if (d === 1) {
        b = [dx + 44 - swing * 22, neck - 13];
        e = [dx + 21 - swing * 24, neck - 7 - swing * 45];
      } else {
        b = [dx - 34, neck - 7 + 32 * swing];
        e = [dx - 21, neck - 30 + 70 * swing];
      }
    }
    if (pose === 'serve') {
      const lift = p.lift,
        load = p.load,
        hit = p.swing;
      if (d < 0) {
        b = [-41, neck + 30 - lift * 46 + hit * 40];
        e = [-31, neck + 30 - lift * 73 + hit * 87];
      } else {
        b = [40 + load * 8 - hit * 27, neck + 29 - load * 40 - hit * 13];
        e = [28 - load * 2 - hit * 15, neck + 47 - load * 66 - hit * 35];
        e[1] += (p.follow || 0) * 84;
        e[0] -= (p.follow || 0) * 45;
        b[1] += (p.follow || 0) * 48;
      }
    }
    if (p.windup && d === 1) {
      b[0] += 16 * p.windup;
      b[1] -= 18 * p.windup;
      e[0] += 20 * p.windup;
      e[1] -= 22 * p.windup;
    }
    if (p.wrist) {
      const w = p.wrist;
      if (d === 1) {
        b = [dx + 26, neck + 4 - 27 * w];
        e = [dx + 17 - w * 23, neck - 14 - 35 * w];
      } else {
        b[1] += w * 29;
        e[1] += w * 46;
      }
    }
    limb(a, b, e, skin, 10);
    line(...a, lerp(a[0], b[0], 0.46), lerp(a[1], b[1], 0.46), base, 15);
    oval(...e, 6, 7, skin, ink, 1.6);
    if (e[1] < neck - 14)
      for (let j = -2; j <= 2; j++)
        line(e[0] + j * 2, e[1], e[0] + j * 3, e[1] - 10 + Math.abs(j) * 1.5, skin, 2.1);
  };
  if (!knee && !retreat) {
    arms(-1);
    arms(1);
  }
  shape(
    [
      [-18, hip + 3],
      [-21 + dx, neck + 19],
      [dx - 26, neck + 3],
      [dx, neck - 6],
      [dx + 25, neck + 3],
      [dx + 18, neck + 23],
      [18, hip + 3],
    ],
    base,
    ink,
    3,
  );
  shape(
    [
      [-17, hip + 2],
      [dx - 20, neck + 9],
      [dx - 10, neck + 24],
      [-7, hip - 6],
      [16, hip - 14],
      [18, hip + 2],
    ],
    dark,
  );
  for (let d of [-1, 1]) line(dx + d * 10, neck + 1, dx + d * 22, neck + 6, bright, 5);
  line(-15, hip, 15, hip, bright, 3);
  txt(
    String(p.n),
    dx * 0.66,
    (hip + neck) * 0.5 + 4,
    26,
    lib || (rival && ch === 2) ? ink : '#fff',
  );
  if (knee || retreat) {
    arms(-1);
    arms(1);
  }
  if (pose === 'dig' && !knee && !retreat && !p.lunge) {
    line(dx - 17 + lean * 23, neck + 16, dx + lean * 40, neck + 22, skin, 10);
    line(dx + 17 + lean * 23, neck + 16, dx + lean * 40, neck + 22, skin, 10);
  }
  c.translate(dx, neck - 19);
  c.rotate(lean * 0.24);
  oval(0, 3, 17, 20, shade, ink, 3);
  oval(0, 1, 17, 19, skin);
  oval(-16, 6, 4, 5, skin);
  oval(16, 6, 4, 5, skin);
  const locks = [
    [-17, 9],
    [-22, -5],
    [-18, -4],
    [-25, -14],
    [-15, -13],
    [-18, -24],
    [-10, -21],
    [-4, -29],
    [0, -23],
    [10, -28],
    [9, -22],
    [20, -21],
    [17, -14],
    [25, -9],
    [19, -5],
    [19, 5],
    [15, 9],
  ];
  shape(
    locks.concat(
      front
        ? [
            [11, -5],
            [5, 1],
            [6, -7],
            [-4, 0],
            [-5, -6],
            [-12, 0],
          ]
        : [
            [12, 16],
            [6, 14],
            [5, 20],
            [-2, 16],
            [-9, 19],
            [-12, 13],
          ],
    ),
    hair,
    ink,
    2,
  );
  shape(
    [
      [-17, -11],
      [-6, -19],
      [-5, -15],
      [8, -19],
      [15, -15],
      [1, -10],
      [3, -14],
      [-9, -9],
      [-7, -13],
    ],
    '#ffffff2d',
  );
  if (front) {
    for (let d of [-1, 1]) {
      line(d * 4, 4, d * 12, 1, ink, 2);
      oval(d * 8, 6, 2, 3, ink);
    }
    line(-3, 14, 3, 14, ink, 1.5);
  }
  if (!rival && p.n === 11) {
    line(-18, 2, -5, 3, ink, 3);
    line(5, 3, 18, 2, ink, 3);
    if (front) {
      oval(-8, 6, 7, 5, '#97c6e339', ink, 2);
      oval(8, 6, 7, 5, '#97c6e339', ink, 2);
      line(-2, 6, 2, 6, ink, 2);
    }
  }
  if (!rival && p.n === 4) line(-27, 41, -22, 43, '#ffdc68', 5);
  if (lib) {
    line(-18, -5, 0, -9, bright, 4);
    line(0, -9, 18, -6, bright, 4);
  }
  c.restore();
}
function drawBall(x, y, r, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r / 18, r / 18);
  oval(0, 0, 18, 18, '#ffda38', '#15213b', 2.5);
  c.clip();
  for (let i = 0; i < 3; i++) {
    c.rotate((2 * PI) / 3);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(14, -3, 18, -16);
    c.lineTo(24, -3);
    c.quadraticCurveTo(16, 6, 3, 7);
    c.fillStyle = i === 2 ? '#fffce1' : '#2267bc';
    c.fill();
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(14, -3, 18, -16);
    c.strokeStyle = ink;
    c.lineWidth = 1.6;
    c.stroke();
  }
  oval(-6, -9, 7, 4, '#ffffff6b');
  c.restore();
}
