// 音驹发球是独立的一分开局。接发后交给原有的一传、二传和攻防状态。
let incomingServe = null;
const receivingServe = () => phase === 'oppToss' || phase === 'oppFlight';
const serveZones = [
  // 预计落地位置。实际接球点在落地前，三列权重对应控制、强力和跳飘。
  ['左前短球', -3.26, 4.64, [25, 5, 18]],
  ['身前短球', -1.22, 4.72, [18, 6, 17]],
  ['边线深球', -3.92, 8.43, [13, 30, 12]],
  ['后场追身', -2.06, 8.52, [10, 24, 9]],
  ['中路接缝', 0.18, 7.98, [19, 20, 29]],
  ['右侧短球', 2.68, 5.15, [8, 4, 6]],
  ['右后深球', 2.48, 8.35, [7, 11, 9]],
];
const incomingRound = (away, random) => away || (random() < 0.53 ? 1 : 6);
function incomingOpening(random) {
  const server = awaySix.server;
  const strong = [6, 4, 11].includes(awaySix.slots[server].n);
  const style = strong ? (random() < 0.71 ? 1 : 0) : random() < 0.65 ? 2 : 0;
  const power = style === 1;
  const x = server === 3 ? -2.07 : -0.96;
  return {
    server,
    style,
    x,
    wind: power ? 1.8 : style === 2 ? 1.47 : 1.63,
    launch: power ? -10.94 : -10.25,
    contact: power ? -8.45 : -9.04,
    height: power ? 3.06 : style === 2 ? 2.84 : 2.62,
  };
}
function placeReception(team, opp, s) {
  const { server, x } = s;
  Object.assign(opp[server], { x, y: s.launch });
  const others = [3, 4, 5].filter((i) => i !== server);
  Object.assign(opp[others[0]], { x: -2.65, y: -5.94 });
  Object.assign(opp[others[1]], { x: 2.85, y: -6.42 });
  for (let i = 0; i < 3; i++) Object.assign(opp[i], { x: (i - 1) * 3.18, y: -1.15 });
  // 按接发时的轮转位置排两行。西谷靠左，其他后排随轮次错开。
  const guardPos = team[3].pos;
  const xs =
    guardPos === 5
      ? [-1.94, 1.76, 3.34]
      : guardPos === 6
        ? [-3.61, -1.94, 2.45]
        : [-3.82, -2.63, -1.12];
  for (const q of team) {
    if (q.front) {
      q.x = (3 - q.pos) * 3.22;
      q.y = q.pos === 2 ? 3.49 : q.role === '副攻' ? 1.55 : 2.36;
    } else {
      q.x = xs[[5, 6, 1].indexOf(q.pos)];
      q.y = q.lib ? 5.68 : q.role === '二传' ? 4.25 : 6.62;
    }
  }
}
function beginIncomingServe() {
  selection.mode = 'receive';
  const roundAway = incomingRound(selection.away, rand);
  newGame(0, 'receive', selection.home, roundAway);
  round = chain = 1;
  const opening = incomingOpening(rand);
  const { server } = opening;
  const s = (incomingServe = {
    ...opening,
    name: rivalsShort[server],
    owner: 3,
    marker: null,
  });
  placeReception(team, opp, s);
  pre = team[3].x;
  phaseTo('oppToss');
  updateServeFormation(0, 0);
  sound(1460, 0.22, 'sine', 1780, 0.065);
}
function incomingServeUI() {
  const s = incomingServe;
  const title = s.name + ' · ' + serveStyles[s.style];
  if (phase === 'oppToss') guardUI(title + '准备发球', '看对面抛球。你控制西谷，守左侧和中路。');
  else if (s.fault === '出界' && s.called)
    info('RECEIVE   /   乌野接发', '影山喊出界，放掉这球！', '等球落地。', '');
  else if (s.fault) guardUI(title + ' · 看球路', '留意过网高度和球场边线。');
  else if (s.owner !== 3)
    guardUI(homeShort[s.owner] + '主接 · 保护左侧', '蓝圈由队友接发，观察一传，准备传球。');
  else
    guardUI(
      title + ' · 西谷主接',
      s.drift ? '过网后跟着变线微调，见金色对勾松手。' : '点击菱形或用 WASD 移动，站稳后自动垫球。',
    );
}
function launchIncomingServe() {
  const s = incomingServe,
    power = s.style === 1,
    floating = s.style === 2;
  // 只在触球时读取接发队员的位置。选择后不跟随鼠标或西谷移动改线。
  const [zone, x, y] = weighted(serveZones, ([, a, b, weights]) => {
    const gap = Math.hypot(a - team[3].x, b - 1.15 - team[3].y);
    return weights[s.style] * (a > 1 ? 1 : 1 + prefs.ai * 0.36 * clamp((gap - 1.75) / 2.5));
  });
  const error = rand();
  const badNet = error < (power ? 0.022 : 0.009);
  const long = !badNet && error < (power ? 0.055 : 0.027);
  const depth = long ? 9.25 + 0.34 * rand() : y + (rand() - 0.5) * 0.62;
  const straightX = x + (rand() - 0.5) * (power ? 0.74 : 0.45);
  s.drift = floating ? (rand() < 0.5 ? -1 : 1) * (0.32 + rand() * 0.47) : 0;
  s.cross = -ball[1] / (depth - ball[1]);
  s.end = [straightX + s.drift, depth, 0];
  s.zone = zone;
  s.start = [...ball];
  s.straightX = straightX;
  const u = s.cross;
  const clearance = badNet ? -0.27 : power ? 0.22 : floating ? 0.32 : 0.46;
  s.arc = (2.54 + clearance - ball[2] * (1 - u)) / (4 * u * (1 - u));
  s.duration = (power ? 0.79 : floating ? 0.97 : 1.03) + (depth - 7) * 0.022 + (s.arc - 1) * 0.07;
  const out = depth > 9 || Math.abs(s.end[0]) > 4.5;
  s.fault = badNet ? '下网' : out ? '出界' : '';
  const { fraction } = interceptPoint(s.end, s.arc);
  s.fraction = badNet ? u : out ? 1 : fraction;
  const f = s.fraction;
  const px = lerp(ball[0], straightX, f);
  land = [
    px + floatOffset(f, s),
    lerp(ball[1], depth, f),
    ball[2] * (1 - f) + 4 * s.arc * f * (1 - f),
  ];
  // 右路优先让能赶上的非二传队员接，避免由已经转到前排的二传固定主接。
  const cost = (i) =>
    Math.hypot(team[i].x - px, team[i].y - land[1]) / team[i].speed +
    (i === homeSix.setter ? 0.24 : 0) +
    (team[i].role === '副攻' ? 0.09 : 0);
  s.owner = x > 1 ? [0, 1, 2, 4, 5].sort((a, b) => cost(a) - cost(b))[0] : 3;
  s.before = [px, land[1]];
  s.marker = s.fault ? null : [...s.before];
  s.read = false;
  s.partnerStart = [team[s.owner].x, team[s.owner].y];
  rallyLog.push({
    kind: 'opening',
    text:
      '音驹 ' +
      opp[s.server].n +
      ' 号' +
      s.name +
      '发出' +
      serveStyles[s.style] +
      (s.fault ? '，发球' + s.fault + '。' : '，' + zone + '由' + homeShort[s.owner] + '主接。'),
  });
  fly(land, s.duration * f, s.arc * f * f);
  phaseTo('oppFlight');
  pop(power ? 1.04 : 0.69);
}
function tickIncomingServe() {
  const s = incomingServe;
  if (phase === 'oppToss') {
    if (t >= s.wind) launchIncomingServe();
    return;
  }
  const u = clamp(t / flight.d),
    f = s.fraction * u;
  moveBall(u);
  ball[0] = lerp(s.start[0], s.straightX, f) + floatOffset(f, s);
  trail[trail.length - 1] = proj(...ball);
  if (s.fault === '出界' && f >= s.cross && !s.called) {
    s.called = true;
    sound(690, 0.08, 'triangle', 870, 0.07);
    ui();
  }
  if (!s.fault && f >= s.cross) {
    const shift = smoothServe((f - s.cross) / 0.095);
    s.read = !s.drift || shift === 1;
    s.marker = [lerp(s.before[0], land[0], shift), land[1]];
  }
  if (u < 1) return;
  if (s.fault) {
    if (s.fault === '下网') netPulse = 1;
    finish(true, s.name + '发球' + s.fault + '，乌野直接得分。');
    return;
  }
  const who = s.owner,
    p = team[who];
  const gap = Math.hypot(p.x - land[0], p.y - land[1]);
  const grade =
    who === 3
      ? passQuality(land)
      : gradePass({ distance: gap, radius: p.reach, speed: s.speed || 0, limits: tuningNow() });
  s.grade = who === 3 && guard.dive?.extended && grade ? 1 : grade;
  if (!grade) return missDig(s.name + '发球得分', who);
  receiveBall(who, grade, '发球');
}
function updateServeFormation(dt, inputDt) {
  const s = incomingServe,
    p = opp[s.server];
  const windup = phase === 'oppToss',
    u = windup ? clamp(t / s.wind) : 1;
  const power = s.style === 1;
  // 最后一步从底线外蹬地，再在空中向前。抛球从左手移向击球手。
  if (windup) {
    const takeoff = smoothServe((u - 0.73) / 0.27);
    const lift = smoothServe((u - 0.22) / 0.25);
    const run = smoothServe((u - 0.26) / 0.48);
    p.y = lerp(s.launch, -9.27, run) + (s.contact + 9.27) * takeoff;
    p.jump = takeoff * (s.height - 2.31);
    Object.assign(p, {
      pose: 'serve',
      lift,
      load: smoothServe((u - 0.34) / 0.47),
      swing: smoothServe((u - 0.88) / 0.12),
      follow: 0,
      step: Math.sin(run * PI * 3) * Math.sin(run * PI),
      crouch: 0.08 + 0.45 * Math.sin(run * PI),
    });
    const toss = clamp((u - 0.34) / 0.66);
    ball = [
      s.x + lerp(-0.36, 0.13, toss),
      lerp(s.launch, s.contact, toss),
      lerp(1.24, s.height, toss) + (power ? 1.88 : 1.29) * 4 * toss * (1 - toss),
    ];
  } else {
    const follow = clamp(t / 0.32);
    p.jump = (s.height - 2.31) * (1 - follow ** 2);
    if (t < 0.32) {
      Object.assign(p, { pose: 'serve', lift: 1, load: 1, swing: 1, follow });
      p.y = s.contact + 0.58 * follow;
    } else {
      runTo(p, far[s.server][0], far[s.server][1], 4.85, dt);
      p.step = Math.sin(t * 21);
    }
    for (let i = 0; i < 6; i++) if (i !== s.server) runTo(opp[i], far[i][0], far[i][1], 3.8, dt);
  }
  stepGuard(inputDt);
  if (windup) {
    // 发球触球前保持接发次序，触球后解除预站位限制。
    const line = [5, 6, 1].map((pos) => team.find((q) => q.pos === pos));
    const col = line.indexOf(team[3]);
    team[3].x = clamp(
      team[3].x,
      col ? line[col - 1].x + 0.48 : -4.28,
      col < 2 ? line[col + 1].x - 0.48 : 4.28,
    );
    team[3].y = clamp(team[3].y, team.find((q) => q.pos === 4 - col).y + 0.55, 8.8);
  }
  for (const i of [0, 1, 2, 4, 5]) {
    const q = team[i];
    q.crouch = i === 2 || i === 5 ? 0.65 : 0.39;
    if (windup) continue;
    const [x, y] = [q.x, q.y];
    if (i === s.owner && !s.fault) {
      const wait = 0.15 + (s.style === 1 ? 0.05 : 0);
      if (t >= wait) {
        const aim = s.marker;
        const dist = Math.hypot(aim[0] - s.partnerStart[0], aim[1] - s.partnerStart[1]);
        const reach = 0.26 + 0.09 * dist + Math.abs(s.drift) * 0.24 + (s.style === 1 ? 0.24 : 0);
        const ratio = clamp(reach / (dist || 1));
        runTo(
          q,
          lerp(aim[0], s.partnerStart[0], ratio),
          lerp(aim[1], s.partnerStart[1], ratio),
          q.speed,
          dt,
        );
      }
      s.speed = Math.hypot(q.x - x, q.y - y) / Math.max(dt, 0.001);
      if (t > flight.d * 0.63) {
        q.pose = 'dig';
        q.crouch = 0.94;
        q.lean = clamp((land[0] - q.x) * 1.3, -1, 1);
      }
    } else {
      // 短球让出通道，接缝球让出中路。影山提前向网口插上。
      const shortLeft = s.owner === 3 && land[1] < 4.8 && land[0] < -2;
      const dest =
        i === homeSix.setter
          ? [1.18, 1.2]
          : [
              shortLeft ? [-4.33, 1.68] : [-3.8, 3.2],
              [-0.55, 1.23],
              [3.63, 2.64],
              null,
              [2.72, 4.63],
              [2.03, 6.65],
            ][i];
      runTo(q, ...dest, i === homeSix.setter ? 5.7 : 4.8, dt);
    }
    if (Math.hypot(q.x - x, q.y - y) > 0.003) q.step = Math.sin(time * 21);
  }
}

// 发球阶段多留出底线和抛球的空间。接球时机位固定，第一触后平滑回正常机位。
function receivingCamera() {
  if (phase === 'ready') {
    const scale = 0.824;
    return { scale, x: W * (1 - scale) / 2, y: lerp(10, H * (1 - scale), preview.camera) };
  }
  const opening = incomingServe && chain === 1 && !counter && !lastAttack;
  const k =
    receivingServe() || (opening && phase === 'miss')
      ? 1
      : opening && phase === 'result'
        ? 1 - smoothServe(t / 0.38)
        : opening && phase === 'receive'
          ? 1 - smoothServe(t / 0.58)
          : 0;
  const scale = 1 - k * 0.176;
  return { scale, x: W * (1 - scale) * 0.5, y: H * (1 - scale) };
}
function frameReceivingCourt() {
  const { scale, x, y } = receivingCamera();
  if (scale === 1) return;
  box(0, 0, W, H, gradient(0, H, '#091626', '#14475b', '#0a2236'));
  const k = y / 118;
  c.save();
  c.globalAlpha = clamp(k);
  for (let j = 0; j < 3; j++) {
    const h = y * (0.15 + 0.32 * j);
    line(0, h, W, h, '#142b42', 8);
    for (let i = 0; i < 12; i++) line(i * 120, h, (i + 0.5) * 120, h + y * 0.32, '#203c52', 3);
  }
  for (let i = 0; i < 7; i++) box(40 + i * 204, y * 0.5, 123, 4, '#cffaff88', 2);
  c.restore();
  // 拉远后补齐两侧的看台和边线外地板。只对无人区作镜像，场内比例不变。
  const sourceWidth = ((x / scale) * arena.width) / W;
  const seats = (124 * arena.height) / H;
  for (let side = 0; side < 2; side++) {
    c.drawImage(
      arena,
      side ? 0 : arena.width - sourceWidth,
      0,
      sourceWidth,
      seats,
      side ? W - x : 0,
      y,
      x + 0.75,
      124 * scale + 0.5,
    );
    c.save();
    c.translate(side ? W - x : x, y + 124 * scale);
    c.scale(-1, 1);
    const span = Math.min(sourceWidth, 110);
    c.drawImage(
      arena,
      side ? arena.width - span : 0,
      seats,
      span,
      arena.height - seats,
      side ? -x : -0.5,
      0,
      x + 0.5,
      (H - 124) * scale,
    );
    c.restore();
  }
  // 首页往近端平移时补足发球区地板。
  const bottom = y + H * scale;
  if (bottom < H - 0.01) {
    c.drawImage(arena, 0, arena.height - 12, arena.width, 12, x, bottom - 1, W * scale, H - bottom + 1);
    for (const right of [false, true]) {
      c.save();
      c.translate(right ? W - x : x, bottom - 1);
      c.scale(-1, 1);
      c.drawImage(arena, right ? arena.width - 110 : 0, arena.height - 12, 110, 12,
        right ? -x : -0.5, 0, x + 0.5, H - bottom + 1);
      c.restore();
    }
  }
  c.translate(x, y);
  c.scale(scale, scale);
}
function receivingHud() {
  const s = incomingServe,
    ready = phase === 'oppToss';
  const title = opp[s.server].n + ' 号  ' + s.name;
  box(28, 24, 254, 112, '#09182af2', 14);
  txt('音驹发球   /   ' + title, 47, 53, 18, mint, 'left');
  txt(serveStyles[s.style], 47, 91, 25, 'white', 'left');
  box(47, 116, 211, 5, '#38536c', 3);
  box(47, 116, 211 * (ready ? clamp(t / s.wind) : 1), 5, yellow, 3);
  box(1157, 24, 255, 112, '#09182af2', 14);
  txt('乌野接发   /   04 西谷', 1177, 53, 18, mint, 'left');
  if (s.called) {
    const [a, b] = proj(team[homeSix.setter].x, team[homeSix.setter].y);
    const camera = receivingCamera();
    tag(
      camera.x + camera.scale * a + 89,
      camera.y + camera.scale * b - 52,
      '影山 · 出界！',
      yellow,
    );
  }
  const q = cue();
  const state = ready
    ? t / s.wind < 0.34
      ? '准备接发'
      : '观察挥臂'
    : s.called
      ? '界外 · 让球'
      : s.fault
        ? '观察球路'
        : q.partner
          ? homeShort[s.owner] + '主接'
          : !s.read
            ? '预判 · 西谷主接'
            : q.label;
  txt(state, 1177, 91, 20, q?.col || yellow, 'left');
  if (q) {
    box(1177, 116, 212, 5, '#38536c', 3);
    box(1177, 116, 212 * clamp(q.left / 1.35), 5, q.col, 3);
  }
  for (const key of 'WASD')
    $('key' + key)?.classList.toggle(
      'suggest',
      !!(q && !q.partner && !q.ready && q.keys.includes(key)),
    );
}
