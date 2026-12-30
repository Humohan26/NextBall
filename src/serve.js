// 发球开局只占据这一分的第一触。球离开接发者后沿用 counterPass 和西谷防反。
let serve = null;
const serving = () => phase?.startsWith('serve');
const serveBeat = 1.06;
const serveTiming = () => (serve.float ? 0.88 : serveBeat);
const serveWindow = () =>
  [0.205, 0.165, 0.125][prefs.control] * (serve.power ? 0.84 : serve.float ? 0.93 : 1);
const serveStyles = ['控制跳发', '强力跳发', '跳飘球'];
const serveType = () => (serve.float ? 2 : serve.power ? 1 : 0);
const serveStyle = () => serveStyles[serveType()];
function selectServeType(type) {
  serve.float = type === 2;
  serve.power = type === 1;
}
// 过网后先轻微反向摆动，再向另一侧偏移。发球时一次采样，绘制与接发共用此曲线。
function floatOffset(f, path = serve) {
  if (!path.drift) return 0;
  const u = clamp((f - path.cross) / (1 - path.cross));
  return path.drift * (smoothServe((u - 0.26) / 0.68) - 0.23 * Math.sin(PI * u) ** 2);
}
const serveMap = { x: 1198, y: 177, side: 198 };
const smoothServe = (u) => clamp(u) ** 2 * (3 - 2 * clamp(u));

function placeService(team, opp, random) {
  opp[0].x = -2.08;
  opp[1].x = 0.52;
  opp[2].x = 2.18;
  // 接发三角在抛球前就确定，鼠标瞄准不会牵动对手。
  for (let i = 3; i < 6; i++) {
    opp[i].x = (i - 4) * 3.01 + (random() - 0.5) * 0.74;
    opp[i].y = -(i === 4 ? 6.03 : 4.82) - random() * 1.34;
    opp[i].crouch = 0.78;
    // 后排站得越深，同侧前排越往后帮接短球。
    opp[i - 3].y += 0.32 * (opp[i].y + (i === 4 ? 6.7 : 5.49));
  }
  // 接发方按轮转顺序站定。发球离手后才向战术位置移动。
  const bases = opp.map((p) => [p.x, p.y]);
  for (const p of opp) {
    const column = [0, 3, 0, 1, 2, 5, 4][p.pos];
    [p.x, p.y] = bases[column];
  }
  Object.assign(team[5], { x: 1.7, y: 6.65 });
  Object.assign(team[homeSix.server], { x: -0.65, y: 11.9 });
  team[1].x = -0.72;
}

function beginServe(retry = false, practice = null) {
  const old = retry && serve;
  if (!practice) selection.mode = 'serve';
  newGame(0, 'serve', practice ? 1 : selection.home, practice ? 1 : selection.away || 1);
  round = 1;
  serve = {
    target: old ? [...old.target] : [1.56, -6.35],
    first: old?.first ?? true,
    power: old?.power ?? false,
    float: old?.float ?? false,
    practice,
    camera: old && !old.first ? 1 : 0,
    input: null,
    release: null,
  };
  placeService(team, opp, rand);
  ball = [-0.9, 11.66, 1.12];
  if (practice) prepareServiceTask(practice, old);
  phaseTo('serveAim');
  sound(1590, 0.25, 'sine', 1730, 0.065);
}

function serveUI() {
  const label = 'SERVE   /   ' + homeLabel(homeSix.server) + '   ·   ' + serveStyle();
  if (phase === 'serveAim') {
    info(
      label,
      serve.practice ? serviceGoal() : '瞄准空当，按住左键抛球',
      serve.float
        ? '低抛快出手，金圈更早亮起。给边线留出飘移空间。'
        : '鼠标瞄准。金圈亮起时松开，越接近中心越准。',
      btn('V', serve.first ? '第一人称' : '低位肩后', '切换视角', 'training') +
        btn('W', serveStyle(), '切换发球方式', 'training') +
        (serve.practice
          ? btn('B', '本组数据', '发球统计', 'training')
          : btn('F', '发球专项', '3 组 · 战术统计', 'training')) +
        btn(' ', '按住抛球', '也可长按场内左键', 'gold single'),
    );
  } else if (phase === 'serveToss') {
    info(
      label,
      serve.release !== null
        ? '挥臂击球'
        : serve.input === 'tap'
          ? '金圈亮起，再按一次'
          : '等金圈亮起，松开击球',
      '偏早容易下网，偏晚容易出界。',
      serve.input === 'tap' && serve.release === null
        ? btn(' ', '再点一次击球', '等金圈亮起', 'gold single')
        : '<span class="aim-hint">抛球　 / 　助跑　 / 　起跳　 / 　击球</span>',
    );
  } else {
    info(
      label,
      serve.feedback,
      serve.practice ? '观察接发人和二传的选择。' : '观察音驹一传，准备接管' + homeShort[3] + '。',
      '',
    );
  }
}

// 鼠标指向透视球场时用同一机位反投影。小地图用俯视坐标，方便低机位精瞄。
function pointServe(e, down) {
  if (phase !== 'serveAim') return;
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) * W) / r.width,
    y = ((e.clientY - r.top) * H) / r.height;
  const m = serveMap,
    a = (x - m.x) / m.side,
    b = (y - m.y) / m.side;
  const map = a >= 0 && a <= 1 && b >= 0 && b <= 1;
  if (map && (down || serve.mapDrag === e.pointerId)) {
    serve.target = [(a - 0.5) * 9, clamp((b - 1) * 9, -9, -2.8)];
  } else if (!serve.mapDrag) {
    const project = serveProjection();
    if (y >= project(0, -9)[1] - 12 && y <= project(0, 0)[1] + 12) {
      let lo = -9,
        hi = -2.8;
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        if (project(0, mid)[1] < y) lo = mid;
        else hi = mid;
      }
      const width = project(4.5, lo)[0] - 720;
      if (Math.abs(x - 720) <= width + 12)
        serve.target = [clamp((x - 720) / width, -1, 1) * 4.5, lo];
    }
  }
  if (!down) return;
  canvas.setPointerCapture(e.pointerId);
  if (map) serve.mapDrag = e.pointerId;
  else tossServe(e.pointerId);
}
function tossServe(input) {
  if (stopped) return;
  if (phase === 'serveToss' && serve.input === 'tap') return releaseServe('tap');
  if (phase !== 'serveAim') return;
  serve.mapDrag = null;
  serve.input = input;
  serve.release = null;
  phaseTo('serveToss');
  sound(225, 0.1, 'triangle', 410, 0.1);
}
function releaseServe(input) {
  if (serve?.mapDrag === input) serve.mapDrag = null;
  if (stopped || phase !== 'serveToss' || serve.input !== input || serve.release !== null) return;
  if (t < 0.22 && input !== 'tap') {
    serve.input = 'tap';
    ui();
    return;
  }
  serve.release = t;
  serve.contact = Math.max(serve.float ? 0.69 : 0.83, t + 0.095);
  ui();
}
function resetToss() {
  if (!serving()) return;
  serve.mapDrag = null;
  if (phase !== 'serveToss' || serve.release !== null) return;
  serve.input = null;
  Object.assign(team[homeSix.server], { x: -0.65, y: 11.9, jump: 0 });
  phaseTo('serveAim');
}

// 触球后只采样一次偏差。用实际落点求网口高度和下降段截球时刻，绘制与判定共轨。
function strikeServe() {
  const s = serve,
    power = s.power,
    delta = s.release - serveTiming();
  const miss = Math.max(0, Math.abs(delta) - serveWindow());
  const precision = Math.abs(delta) / serveWindow();
  s.clean = clamp(1 - precision);
  // 大力斜发的飞行距离更长，越靠底角，瞄准时越要给边线留余量。
  const diagonal = (Math.abs(s.target[0]) / 4.5) ** 2 * (-s.target[1] / 9) ** 2;
  const spread =
    (power ? 0.4 : s.float ? 0.25 : 0.18) * (1 - 0.48 * s.clean) +
    (power ? 0.37 : 0.09) * diagonal +
    miss * 3.9;
  const x = s.target[0] + (rand() * 2 - 1) * spread;
  const y = s.target[1] + (rand() * 2 - 1) * spread - Math.sign(delta) * miss * 10;
  const depth = Math.max(1.6, -y);
  s.cross = 8.53 / (8.53 + depth);
  s.drift = s.float
    ? (rand() < 0.5 ? -1 : 1) * (0.17 + 0.27 * rand()) * (0.52 + 0.83 * s.clean)
    : 0;
  s.straightX = x;
  const end = [x + s.drift, -depth, 0];
  const h = (s.float ? 2.94 : 3.16) - Math.min(0.46, miss * 1.4);
  ball = [-0.55, 8.53, h];
  const u = ball[1] / (ball[1] + depth);
  const clearance =
    (power ? 0.24 : s.float ? 0.3 : 0.43) + Math.min(0, delta + serveWindow()) * 4.4;
  const arc = Math.max(0.18, (2.54 + clearance - h * (1 - u)) / (4 * u * (1 - u)));
  const netZ = h * (1 - u) + 4 * arc * u * (1 - u);
  const duration =
    (power ? 0.75 : s.float ? 1.01 : 0.94) +
    (depth - 6) * 0.025 +
    (arc - 1.2) * 0.095 -
    s.clean * (power ? 0.072 : 0.055);
  const netFault = netZ < 2.54;
  const out = Math.abs(end[0]) > 4.5 || depth > 9;
  const timing =
    precision < 0.46
      ? '最佳击球点'
      : precision <= 1
        ? '击球到位'
        : delta < 0
          ? '出手偏早'
          : '出手偏晚';
  s.feedback = serveStyle() + ' · ' + timing;
  s.timing = timing;
  s.offset = Math.round(delta * 1000);
  s.landing = end;
  s.netZ = netZ;

  rallyLog.push({
    kind: 'serve',
    text:
      homeServer().short +
      s.feedback +
      '，瞄准' +
      ways[laneOf(s.target[0])] +
      (s.target[1] < -6 ? '深区' : '短区') +
      '。',
  });
  const read = readReception(end, arc, duration);
  s.result = netFault ? 'net' : out ? 'out' : read.dist > read.saveRadius ? 'ace' : 'pass';
  s.quality = read.quality;
  shot = { ...read, duration, result: s.result === 'pass' ? 'save' : s.result };
  const f = netFault ? u : s.result === 'pass' ? read.fraction : 1;
  s.fraction = f;
  const dest = [
    lerp(ball[0], x, f) + floatOffset(f),
    lerp(ball[1], end[1], f),
    h * (1 - f) + 4 * arc * f * (1 - f),
  ];
  fly(dest, duration * f, arc * f * f);
  s.history = [];
  sound(power ? 390 : s.float ? 540 : 310, 0.16, 'triangle', 48, 0.35);
  sound(123, 0.18, 'sine', 38, 0.3);
  phaseTo('serveFlight');
}

function tickServe(dt) {
  const s = serve;
  focusLevel = phase === 'serveFlight' ? 0 : 0.78;
  s.camera = clamp(s.camera + (s.first ? -1 : 1) * dt * 2.55);
  if (phase === 'serveAim') return;
  if (phase === 'serveToss') {
    if ((t >= 0.26 && t - dt < 0.26) || (t >= 0.56 && t - dt < 0.56))
      sound(110, 0.09, 'triangle', 53, 0.1);
    if (t >= serveTiming() + 0.46 && s.release === null) releaseServe(s.input);
    if (s.release !== null && t >= s.contact) strikeServe();
    return;
  }
  // 触球定格 55 ms，之后的球和接发运动共用同一时钟。
  const age = Math.max(0, t - 0.055);
  const u = clamp(age / flight.d);
  moveBall(u);
  if (s.float) {
    const f = u * s.fraction;
    ball[0] = lerp(flight.a[0], s.straightX, f) + floatOffset(f);
  }
  s.history.push([...ball]);
  if (s.history.length > 7) s.history.shift();
  for (let i = 0; i < 3; i++) {
    if (s.result !== 'pass' && s.result !== 'ace') runTo(opp[i], far[i][0], far[i][1], 1.85, dt);
    runTo(team[i], near[i][0], 1.5, 2.3, dt);
  }
  const p = team[homeSix.server];
  p.x = -0.55;
  p.y = 8.53 - Math.min(age, 0.34) * 1.8;
  p.jump = 0.91 * (1 - clamp(age / 0.34) ** 2);
  p.pose = age < 0.3 ? 'hit' : '';
  p.swing = 1;
  if (age > 0.34) {
    p.y -= (age - 0.34) * 3.2;
    p.step = Math.sin(age * 21);
  }
  if (s.result === 'pass' || s.result === 'ace')
    for (let i = 0; i < 6; i++) moveDefender(opp[i], i, age);
  if (age < flight.d) return;
  trail = [];
  focusLevel = 0;
  if (s.result === 'pass') {
    stats.saved++;
    sound(221, 0.11, 'triangle', 80);
    startCounter(s.quality);
    recordService(counter);
  } else {
    if (s.result === 'net') {
      netPulse = 1;
      sound(85, 0.19);
    }
    recordService(null);
    if (s.practice) return reviewService();
    finish(
      s.result === 'ace',
      s.result === 'ace'
        ? '发球直接得分！'
        : s.result === 'net'
          ? '发球下网，等金圈亮起再松手。'
          : s.release > serveTiming() + serveWindow()
            ? '出手偏晚，球飞出界。试着提前松手。'
            : '发球出界，瞄准时给边线留些余量。',
    );
  }
}
