// 三个机位共用米制坐标。只有发球员特写、持球手和引臂使用前景图层。
function serveReturn() {
  return phase === 'serveFlight' ? smoothServe((t - 0.055) / Math.min(0.48, flight.d * 0.82)) : 0;
}
function serveProjection() {
  const side = smoothServe(serve.camera),
    wide = serveReturn();
  // 头部沿助跑方向前移，蹬地前先屈膝。抬眼追球在起跳时逐渐回正。
  const flying = phase === 'serveFlight';
  const age =
    (flying ? serve.contact : phase === 'serveToss' ? t : 0) * (serveBeat / serveTiming());
  const run = smoothServe((age - 0.12) / 0.78);
  const dip = smoothServe((age - 0.39) / 0.22) * (1 - smoothServe((age - 0.61) / 0.16));
  const rise = smoothServe((age - 0.62) / 0.43);
  const land = flying ? smoothServe((t - 0.055) / 0.31) : 0;
  const height =
    (serve.float ? 0.55 : 0.79) * rise * (1 - land) - 0.23 * dip - 0.09 * Math.sin(PI * land);
  const track = 48 * smoothServe(age / 0.48) * (1 - rise) - 20 * rise;
  const stride = 5 * Math.sin(age * 22) * Math.sin(run * PI);
  return (x, y, z = 0) => {
    const low = 1290 / (12.5 - run * 1.75 - y),
      high = 1390 / (14.6 - run * 1.2 - y);
    const k = lerp(low, high, side);
    const v = lerp(
      251 + track + (1.68 + height - z) * low,
      189 + track * 0.35 + (2.56 + height * 0.48 - z) * high,
      side,
    );
    const [a, b, scale] = proj(x, y, z);
    return [lerp(720 + k * x, a, wide), lerp(v + stride, b, wide), lerp(k * 0.93, scale, wide)];
  };
}

function serveFloor(project, wide) {
  const horizon = lerp(project(0, -12)[1], 124, wide);
  box(0, 0, W, H, gradient(0, H, '#10192e', '#395675'));
  for (let i = 0; i < 8; i++) {
    box(182 * i, 0, 9, horizon, '#122039');
    for (let j = 0; j < 6; j++) box(182 * i + 20 + j * 26, 40, 19, 115, '#95bef121');
  }
  c.drawImage(arena, 0, 0, arena.width, 186, 0, horizon - 124, W, 124);
  box(0, horizon - 1, W, H, gradient(horizon, H - horizon, '#17617a', '#208999', '#10506a'));
  function panelAt(x, y, a, b, fill, edge, width) {
    shape([project(x, y), project(a, y), project(a, b), project(x, b)], fill, edge, width);
  }
  panelAt(-4.5, -9, 4.5, 9, gradient(horizon, H - horizon, '#ef905b', '#ffc27b', '#f8a05e'));
  for (let i = 0; i < 50; i++) {
    const x = -4.5 + i * 0.18;
    panelAt(
      x,
      -9,
      x + 0.18,
      9,
      'rgba(123,54,31,' + ((i * 17) % 11) * 0.007 + ')',
      '#af623219',
      0.6,
    );
  }
  panelAt(-4.5, -3, 4.5, 3, '#f466373a');
  for (const y of [-3, 0, 3]) shape([project(-4.5, y), project(4.5, y)], null, '#fff9de', 3, false);
  panelAt(-4.5, -9, 4.5, 9, null, '#fffbe3', 4);
  if (wide) {
    c.save();
    c.globalAlpha = wide ** 6;
    c.drawImage(arena, 0, 0, W, H);
    c.restore();
  }
}
function serveNet(project) {
  function cord(x, z, a, h, col, w) {
    shape([project(x, 0, z), project(a, 0, h)], null, col, w, false);
  }
  for (let i = -45; i <= 45; i++) cord(i / 10, 1.43, i / 10, 2.43, '#0b193c4a', 1);
  for (let i = 0; i <= 10; i++) cord(-4.5, 1.43 + i / 10, 4.5, 1.43 + i / 10, '#0b193c4a', 1);
  cord(-4.7, 2.43, 4.7, 2.43, '#fff', 6);
  for (const d of [-1, 1]) {
    cord(d * 4.75, 0, d * 4.75, 2.55, '#132846', 22);
    cord(d * 4.75, 0.12, d * 4.75, 2.33, '#33587f', 6);
    for (let i = 0; i < 9; i++)
      cord(d * 4.5, 2.43 + i / 10, d * 4.5, 2.53 + i / 10, i % 2 ? 'white' : '#fb5b47', 5);
  }
}
function serveAimMarker(x, y, w, h) {
  oval(x, y, w, h, '#14324455', '#0b203a', 7);
  ring(x, y, w, h, mint, 3);
  oval(x, y, 4, 4, 'white', ink, 1.5);
}
function serveRadar() {
  const { x, y, side } = serveMap,
    k = side / 9;
  const [a, b] = serve.target;
  box(x - 16, y - 62, side + 32, side + 121, '#07182def', 16);
  txt('发球落点', x, y - 31, 18, mint, 'left');
  txt((-b).toFixed(1) + ' m', x + side, y - 31, 19, 'white', 'right');
  box(x, y, side, side, '#234961');
  box(x, y + (side * 2) / 3, side, side / 3, '#162f46');
  for (let i = 0; i < 4; i++)
    line(x, y + (i * side) / 3, x + side, y + (i * side) / 3, '#c8faff99', i === 3 ? 4 : 2);
  for (let i = 0; i < 4; i++)
    line(x + (i * side) / 3, y, x + (i * side) / 3, y + side, '#c8faff66', 1.5);
  if (serve.practice) markServiceTarget(x, y, k);
  for (let i = 0; i < 6; i++) {
    const p = opp[i],
      u = x + side / 2 + p.x * k,
      v = y + side + p.y * k;
    oval(u, v, 13, 14, p.lib ? yellow : '#ec695c', ink, 2);
    txt(String(p.n), u, v, 14, ink);
  }
  serveAimMarker(
    x + side / 2 + a * k,
    y + side + b * k,
    serve.power ? 14 : 10,
    serve.power ? 14 : 10,
  );
  txt('距网 2.8 至 9 米', x + side / 2, y + side + 29, 15, '#c3d9eb');
}

// 画布在网页上从 672 压到 594，近景球和时机圈需要补偿。回全场时逐渐恢复原比例。
function closeBall(x, y, r, rotation, wide, halo = 0, color = '') {
  c.save();
  c.translate(x, y);
  c.scale(1, lerp(TEXT_Y_FIX, 1, wide));
  drawBall(0, 0, r, rotation);
  if (halo) ring(0, 0, halo, halo, color, 5);
  c.restore();
}
function serveHand(x, y, swing) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.25 * swing);
  // 保持拇指与四指分开。手指根部与掌心连接，涂色后再补指节。
  const fingers = [
    [-33, 2, -66, -33, -83, -58, 23],
    [-32, -33, -45, -93, -50, -130, 21],
    [-10, -34, -14, -102, -17, -144, 22],
    [12, -31, 16, -95, 18, -132, 21],
    [32, -21, 43, -79, 49, -104, 18],
  ];
  for (const border of [true, false]) {
    const skin = border ? ink : '#ffbd89';
    for (const [a, b, d, e, g, h, w] of fingers)
      shape(
        [
          [a, b],
          [d, e],
          [g, h],
        ],
        null,
        skin,
        w + (border ? 7 : 0),
        false,
      );
    oval(0, 0, border ? 51 : 47, border ? 64 : 60, skin);
  }
  for (const [, , d, e, g, h] of fingers) {
    line(d - 3, e, g - 3, h + 4, '#ffe2ac', 4);
    line(d - 5, e + 3, d + 5, e + 4, '#dc8961', 2);
  }
  shape(
    [
      [-42, -4],
      [-19, 2],
      [-7, 21],
    ],
    null,
    '#d98561',
    3,
    false,
  );
  shape(
    [
      [-25, 47],
      [12, 51],
      [34, 31],
    ],
    null,
    '#e18a61',
    5,
    false,
  );
  c.restore();
}

// 抛球结束后，球、手和镜头在触球点连续交接，旋转和球速都由比赛时钟驱动。
function serveCloseup(project, wide) {
  const s = serve,
    side = smoothServe(s.camera),
    flying = phase === 'serveFlight';
  const age = (flying ? s.contact : phase === 'serveToss' ? t : 0) * (serveBeat / serveTiming());
  const jump = smoothServe((age - 0.5) / 0.42);
  const swing =
    s.release === null
      ? 0
      : smoothServe((age - s.contact * (serveBeat / serveTiming()) + 0.15) / 0.15);
  const load = smoothServe((age - 0.18) / 0.46);
  const follow = flying ? smoothServe((t - 0.055) / 0.23) : 0;
  const rise = smoothServe(age / 0.35);
  const wind = smoothServe(age / 0.87);
  const x = 196 + jump * 123,
    y = 872 - jump * 102 + 14 * Math.sin(age * 17) * load * (1 - jump);
  const f = 3.66 - wind * 0.43;
  const entry = project(team[homeSix.server].x, team[homeSix.server].y, team[homeSix.server].jump);
  if (side > 0 || wide > 0) {
    c.save();
    c.globalAlpha = lerp(side, 1, wide);
    const srv = {
      ...team[homeSix.server],
      pose: 'serve',
      lift: rise,
      load,
      swing,
      follow,
      crouch: 0.13 + 0.31 * Math.sin(load * PI),
      step: Math.sin(age * 17) * load * (1 - jump),
    };
    const blend = wide > 0.82 ? team[homeSix.server] : srv;
    sprite(blend, () => [
      lerp(x - (1 - side) * 300, entry[0], wide),
      lerp(y, entry[1], wide),
      lerp(f * 86, entry[2], wide),
    ]);
    c.restore();
  }
  const highX = lerp(91, x + 11 * f, wind),
    highY = lerp(482, y - 190 * f, wind) - (s.float ? 75 : 124) * Math.sin(wind * PI);
  const lowX = lerp(490, 845, wind),
    lowY = lerp(490, 151, wind) - (s.float ? 75 : 124) * Math.sin(PI * wind);
  const bx = lerp(lowX, highX, side),
    by =
      lerp(lowY, highY, side) +
      (age
        ? Math.min(58, 360 * (age - 1.04) ** 2) * clamp((age - 1.04) * 10)
        : 5 * Math.sin(time * 3));
  const r = lerp(108 - 45 * wind, 45 - 7 * wind, side);
  if (side < 1 && wide < 1) {
    c.save();
    c.globalAlpha = (1 - side) * (1 - wide);
    const palmX = 480 - 285 * load,
      palmY = 590 - 265 * rise + 480 * load;
    line(235, 747, palmX, palmY, ink, 100);
    line(235, 747, palmX, palmY, '#e99366', 90);
    oval(palmX, palmY, 91, 44, '#f3ae7e', ink, 5);
    for (let i = 0; i < 4; i++) {
      line(palmX + 14 * i, palmY + 14, palmX + 44 + i * 13, palmY - 39 - i * 6, ink, 24);
      line(palmX + 14 * i, palmY + 14, palmX + 44 + i * 13, palmY - 39 - i * 6, '#ffc092', 18);
    }
    const handX = 1380 - 507 * swing - 298 * follow,
      handY = 884 - 438 * load - 245 * swing + 565 * follow;
    line(1220, 780, handX, handY, ink, 94);
    line(1220, 780, handX, handY, '#f2a474', 84);
    line(1207, 769, handX - 22, handY + 35, '#ffcb92', 13);
    serveHand(handX, handY, swing);
    c.restore();
  }
  if (flying) {
    const k = smoothServe((t - 0.055) / Math.min(0.23, flight.d * 0.73));
    const [a, b, scale] = project(...ball);
    const u = lerp(bx, a, k),
      v = lerp(by, b, k);
    const points = s.history.map((p) => project(...p));
    if (k === 1)
      for (let i = 1; i < points.length; i++)
        shape([points[i - 1], points[i]], null, s.float ? '#67ffefaa' : '#fff4b685', i * 2, false);
    if (t < 0.22) {
      speedLines(clamp(1 - t * 4));
    }
    closeBall(
      u,
      v,
      lerp(r, Math.max(14, scale * 0.177), k),
      0.55 + s.contact * (serveBeat / serveTiming()) * 3 + t * (s.float ? 0.45 : 14),
      wide,
      t < 0.22 ? r + 15 + t * 160 : 0,
      '#fffed996',
    );
  } else {
    const error = age ? Math.abs(t - serveTiming()) : Infinity;
    closeBall(
      bx,
      by,
      r,
      age ? 0.55 + age * 3 : 0.55 + 0.06 * Math.sin(time * 3),
      wide,
      age ? r + 8 + Math.min(56, error * 92) : 0,
      error <= serveWindow() ? yellow : '#ffffffba',
    );
    if (side < 1 && age < 0.15) {
      c.save();
      c.globalAlpha = (1 - side) * clamp(1 - age / 0.15);
      line(405, 607, 467, 559, ink, 34);
      line(405, 607, 467, 559, '#ffbf90', 25);
      for (let i = 0; i < 3; i++) {
        line(506 + i * 20, 614 - i * 8, 557 + i * 13, 583 - i * 15, ink, 22);
        line(506 + i * 20, 614 - i * 8, 557 + i * 13, 583 - i * 15, '#f9b788', 16);
      }
      c.restore();
    }
  }
}

function serveMeter() {
  const beat = serveTiming();
  const half = serveWindow(),
    now = serve.release ?? t;
  const onTime = Math.abs(now - beat) <= half;
  const label =
    serve.release !== null
      ? '挥臂'
      : onTime
        ? serve.input === 'tap'
          ? '再按一次！'
          : '松开！'
        : now > beat
          ? '偏晚'
          : now < 0.37
            ? '抛球'
            : now < 0.68
              ? '助跑'
              : '起跳';
  const col = onTime ? yellow : now > beat ? red : mint;
  box(493, 545, 454, 103, '#081831ef', 16);
  txt(label, 720, 577, 24, col);
  const scale = 390 / (beat + 0.46);
  box(525, 607, 390, 10, '#3b536c', 5);
  box(525 + (beat - half) * scale, 607, 2 * half * scale, 10, yellow, 4);
  box(525 + (beat - half * 0.46) * scale, 604, half * 0.92 * scale, 16, '#fff5b8', 4);
  oval(525 + now * scale, 612, 9, 10, '#fff', ink, 3);
}

function drawServe() {
  const project = serveProjection(),
    wide = serveReturn();
  c.save();
  if (phase === 'serveFlight' && t < 0.12) c.translate(0, Math.sin(132 * t) * 4);
  serveFloor(project, wide);
  function player(p) {
    const [a, b, k] = project(p.x, p.y);
    oval(a, b, k * 0.44, k * 0.1, '#4c2c3450');
    sprite({ ...p, crouch: p.crouch + 0.045 * Math.sin(time * 3 + p.n) }, project);
  }
  [...opp].sort((a, b) => a.y - b.y).forEach(player);
  if (wide === 1) c.drawImage(net, 0, 0, W, H);
  else serveNet(project);
  team
    .filter((p, i) => i !== homeSix.server)
    .sort((a, b) => a.y - b.y)
    .forEach(player);
  serveCloseup(project, wide);
  c.restore();
  if (phase === 'serveAim') {
    const [u, v, k] = project(...serve.target);
    serveAimMarker(u, v, k * (serve.power ? 0.61 : 0.45), Math.max(7, k * 0.14));
    serveRadar();
    if (serve.practice) serviceProgress();
    box(28, 24, 270, team[3].lib ? 87 : 121, '#081931ef', 14);
    txt(homeLabel(homeSix.server) + '发球', 48, 50, 18, mint, 'left');
    txt(serve.first ? '第一人称   ·   持球' : '低位肩后   ·   瞄准', 48, 82, 21, 'white', 'left');
    if (!team[3].lib)
      txt('西谷场下 · 主控 ' + team[3].n + ' 号' + team[3].short, 48, 118, 17, yellow, 'left');
    const edge = Math.min(4.5 - Math.abs(serve.target[0]), 9 + serve.target[1]);
    const msg = serve.float
      ? '跳飘球   /   低抛，过网后横向飘移'
      : serve.power
        ? edge < 0.5
          ? '强力跳发   /   压线有出界风险'
          : '强力跳发   /   球速快，落点偏差大'
        : '控制跳发   /   落点稳，留意接缝';
    const cx = lerp(830, 720, smoothServe(serve.camera));
    box(cx - 199, 584, 398, 56, '#07182de9', 12);
    txt(msg, cx, 612, 19, serve.power ? yellow : mint);
  } else if (phase === 'serveToss') serveMeter();
  else {
    box(510, 564, 420, 58, '#081931f5', 12);
    const floating = serve.float && ball[1] < -1;
    txt(
      floating ? serve.feedback + (serve.drift > 0 ? '  ↗ 右飘' : '  ↖ 左飘') : serve.feedback,
      720,
      593,
      22,
      floating ? mint : yellow,
    );
  }
}
