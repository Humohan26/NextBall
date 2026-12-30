const chapters = [
  {
    team: '音驹高中',
    name: '垃圾场决战 · 关键一分',
    start: [24, 24],
    line: '“球还没落地！”',
    end: '球落地了。记住刚才打穿的那条线路。',
    gain: '关键一分完成 · 记录对方中拦的第一步，准备下一回合',
  },
];
const ways = ['左路', '中路', '右路'],
  keys = ['A', 'S', 'D', 'F'];
const guys = (arr, away) =>
  arr.map(([x, y, n], i) => ({
    x,
    y,
    n,
    ...(away ? awaySix : homeSix).slots[i],
    away,
    crouch: 0.3,
    jump: 0,
    pose: '',
    swing: 0,
    lean: 0,
  }));
let primed = false,
  quick = false,
  negative = false;
let protectedOnce = false,
  coverHit = false,
  coverX = 0,
  coverCount = 0;
let marked = -1,
  streak = 0,
  lastAttack = null,
  lastDefense = '',
  secondRead = 0,
  rallyLog = [],
  counter = null;
let ch = 0,
  us,
  them,
  team,
  opp,
  phase,
  t,
  ball,
  flight,
  trail = [],
  pass,
  aim,
  tip,
  chosen,
  blocks,
  read,
  decoy,
  pre,
  land,
  spiker,
  attackX,
  history,
  round,
  chain,
  stats,
  point,
  why,
  won,
  finished,
  stopped = false,
  fx = [],
  shake = 0,
  flash = 0,
  netPulse = 0,
  banner = '',
  bannerTime = 0,
  time = 0,
  flow = 0,
  unlocked = 0;
try {
  unlocked = clamp(parseInt(localStorage.getItem('nextball-cleared')) || 0, 0, 3);
  ch = Math.min(unlocked, chapters.length - 1);
} catch {}
// 球场贴图用固定种子绘制，对局则每次打开都换一个。地址后加 #seed=7 再刷新可重放同一局。
const fixedSeed = /^#seed=(\d+)$/.exec(location.hash);
seed = fixedSeed ? Number(fixedSeed[1]) >>> 0 : crypto.getRandomValues(new Uint32Array(1))[0];
let audio,
  on = true,
  crowd;
function ambience() {
  if (!audio || crowd) return;
  // 自制的带通噪声只作很轻的看台底声，与专注时刻一起淡入淡出。
  const rate = audio.sampleRate,
    buffer = audio.createBuffer(1, rate * 3, rate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++)
    data[i] = (Math.random() * 2 - 1) * (0.78 + 0.21 * Math.sin((i * PI * 2) / rate));
  const source = audio.createBufferSource(),
    filter = audio.createBiquadFilter();
  source.buffer = buffer;
  source.loop = true;
  filter.type = 'bandpass';
  filter.frequency.value = 550;
  filter.Q.value = 0.72;
  crowd = audio.createGain();
  crowd.gain.value = 0;
  source.connect(filter);
  filter.connect(crowd);
  crowd.connect(audio.destination);
  source.start();
}
function mixCrowd() {
  if (!crowd) return;
  const live = on && !stopped && !['ready', 'result', 'drillDone', 'serviceReview'].includes(phase);
  const level = live ? 0.023 * (1 - focusLevel * 0.92) : 0;
  if (mixCrowd.last !== undefined && level !== 0 && Math.abs(mixCrowd.last - level) < 0.001) return;
  if (level === mixCrowd.last) return;
  mixCrowd.last = level;
  crowd.gain.setTargetAtTime(level, audio.currentTime, 0.06);
}
function wake() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    ambience();
  } catch {}
}
function sound(freq = 130, len = 0.12, type = 'sine', end = freq * 0.48, level = 0.18) {
  if (!on || !audio) return;
  const a = audio.createOscillator(),
    g = audio.createGain(),
    n = audio.currentTime;
  a.type = type;
  a.frequency.setValueAtTime(freq, n);
  a.frequency.exponentialRampToValueAtTime(end, n + len);
  g.gain.setValueAtTime(level, n);
  g.gain.exponentialRampToValueAtTime(0.001, n + len);
  a.connect(g);
  g.connect(audio.destination);
  a.start(n);
  a.stop(n + len);
}
function pop(power = 1) {
  sound(290 * power, 0.135, 'triangle', 42, 0.36);
  sound(110, 0.13, 'sine', 50, 0.28);
  shake = power * 3;
  const [x, y] = proj(...ball);
  for (let i = 0; i < 18; i++) {
    let a = (i * PI) / 9;
    fx.push({
      x,
      y,
      u: Math.cos(a) * (90 + rand() * 300),
      v: Math.sin(a) * (90 + rand() * 300),
      life: 0.23,
    });
  }
}
function announce(str, d = 0.9) {
  banner = str;
  bannerTime = d;
}
// 所有阶段都从 t=0 开始。离开防守时清空输入，避免跑位键继续影响下一拍。
function phaseTo(name) {
  phase = name;
  canvas.style.cursor = phase === 'serveAim' ? 'crosshair' : 'default';
  if (!guarding()) releaseKeys();
  else syncMovement();
  t = 0;
  ui();
}
function score() {
  $('us').textContent = us;
  $('them').textContent = them;
  $('rival').textContent = chapters[ch].team;
  $('goal').textContent = Math.max(us, them) >= 24 ? (us === them ? '平分' : '局点') : '25 分';
}
function newGame(n, mode = 'rally', homeRound, awayRound) {
  arrange(mode, homeRound, awayRound);
  stopDrill();
  stopped = false;
  ch = n;
  primed = false;
  quick = false;
  negative = false;
  previousShot = null;
  streak = 0;
  [us, them] = chapters[n].start;
  history = [];
  rallyLog = [];
  stats = { perfect: 0, free: 0, kills: 0, saves: 0, blocked: 0, saved: 0 };
  round = 0;
  flow = 0;
  finished = false;
  score();
  resetPlay();
  phaseTo('ready');
  updatePlayers(0.5);
}
function resetPlay() {
  incomingServe = null;
  serve = null;
  resetGuard();
  relay = null;
  focusLevel = 0;
  protectedOnce = false;
  coverHit = false;
  coverCount = 0;
  lastAttack = null;
  lastDefense = '';
  secondRead = 0;
  counter = null;
  shot = null;
  read = 0;
  quick = false;
  team = guys(near, false);
  opp = guys(far, true);
  flight = null;
  fx = [];
  trail = [];
  bannerTime = 0;
  ball = [-2.65, -1.4, 3.06];
  chain = 0;
  spiker = 0;
  tip = false;
  decoy = false;
  negative = false;
  aim = null;
  pass = 0;
  chosen = -1;
  point = null;
  shake = 0;
  flash = 0;
  netPulse = 0;
  rallyLog = [];
}
function startPlay() {
  resetPlay();
  round++;
  startAttack();
  updatePlayers(0);
}
function startAttack() {
  chain++;
  coverHit = false;
  tip = false;
  decoy = false;
  aim = null;
  chosen = -1;
  pass = 0;
  pre = team[3].x;
  firstBall();
  attackX = (spiker - 1) * 2.84;
  opp[spiker].x = attackX;
  opp[spiker].y = -1.28;
  const dest = [attackX, -1.28, 3.12];
  ball = dest;
  flight = null;
  phaseTo('read');
}
function fly(dest, duration, arc) {
  flight = { a: [...ball], b: dest, d: duration, h: arc };
  trail = [];
}
function moveBall(u) {
  if (!flight) return;
  u = clamp(u);
  ball = flight.a.map((x, i) => lerp(x, flight.b[i], u));
  ball[2] += 4 * flight.h * u * (1 - u);
  if (
    (phase === 'dig' || phase === 'counterDig' || phase === 'oppFlight') &&
    guard.dive &&
    (phase !== 'oppFlight' || !incomingServe.fault) &&
    activeOwner() === 3
  ) {
    // 只在能救到的最后一段球路对齐前臂，判定使用原落点。
    ball[2] -= 0.51 * clamp((u - 0.72) / 0.28) ** 2 * team[3].dive;
  }
  trail.push(proj(...ball));
  if (trail.length > 11) trail.shift();
}
const digTime = () => 1.02 + 0.32 * tempoFactor() - 0.075 * ch + flow * 0.045;
function incoming() {
  ball = [attackX, -1.28, 3.12];
  pop(0.92);
  fly(land, digTime(), openingName === '网前轻吊' ? 1.18 : 0.45);
  phaseTo('dig');
}
function setUp() {
  if (coverHit) {
    setterSlot = homeSix.setter;
    receiveSlot = 3;
    guard.dive = null;
    decoy = false; // 佯攻只对当次传球有效，保护后重新组织
  }
  stats.saves++;
  if (pass === 3) stats.perfect++;
  pop(0.84);
  read = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i] === 1) break;
    read += (history[i] - 1) * (i === history.length - 1 ? 1.32 : 0.65);
    if (i < history.length - 2) break;
  }
  read = clamp(read, -2.45, 2.45);
  const protection = coverHit && protectedOnce;
  relay = planReceive(protection);
  setterSlot = relay.setter;
  if (protection) {
    secondRead = clamp((coverX - pre) * 0.42, -1.25, 1.25);
    lastDefense = homeShort[3] + '把拦回球垫回了二传区';
    rallyLog.push({
      kind: 'cover',
      text: lastDefense + '，' + rivalsShort[1] + '被迫重新判断。',
      tone: 'good',
    });
    announce(homeShort[3] + '扑起！影山，第二拍！', 1.08);
  } else {
    const verb = receiveSlot === 3 ? saveMove(land) : '补位';
    const label = relay.stretch
      ? '球还在！' + relay.label
      : relay.backup
        ? relay.label + '两翼'
        : relay.chasing
          ? '影山追球'
          : ['', '一传离网', '半到位', '完美一传！'][pass];
    announce(homeShort[receiveSlot] + verb + ' · ' + label, 0.95);
    rallyLog.push({
      kind: 'transition',
      text:
        (relay.wide ? '场外救回，' : relay.stretch ? '一传偏离网口，' : '') +
        relay.label +
        (relay.backup || pass === 1 ? '，两翼拉开。' : '，准备进攻。'),
      tone: 'neutral',
    });
  }
  fly(relay.target, relay.duration, relay.h);
  phaseTo('receive');
}
function canFake() {
  return setterSlot === homeSix.setter && (pass === 3 || (ch > 0 && pass === 2));
}
function canNegative() {
  return [1, 3].some((i) => isTempo(i) && availableAttack(i));
}
function availableAttack(i) {
  if (!Number.isInteger(i) || i < 0 || i > 3) return false;
  const hitter = team[attackerSlot(i)];
  return (
    !hitter.lib &&
    attackerSlot(i) !== setterSlot &&
    canAttack({ route: i, grade: pass, setter: setterSlot, primary: homeSix.setter, decoy })
  );
}
let decoyWorked = false;
function fooled() {
  return decoy && decoyWorked;
}
function fake() {
  if (phase !== 'set' || !canFake() || decoy) return;
  decoy = true;
  decoyWorked = streak < 2;
  sound(400, 0.14, 'sine', 760);
  lastDefense = fooled()
    ? rivalsShort[1] + '被' + homeShort[1] + '的空跑牵制'
    : rivalsShort[1] + '没有跟跳，佯攻价值下降';
  rallyLog.push({ kind: 'decoy', text: lastDefense + '。', tone: fooled() ? 'good' : 'warn' });
  announce(fooled() ? homeShort[1] + '起跳牵制' : rivalsShort[1] + '没有跟跳！', 0.62);
  ui();
}
const centerX = () => (fooled() ? 0 : read);
function blockPlan(i) {
  const previous = history.length ? history[history.length - 1] : -1;
  const second = coverHit && history.length > 0;
  if (i === 3) {
    // 后排进攻和中路快攻错开一个身位。
    // 被佯攻带走的中拦留在原地，不能马上平移跟上后攻。
    if (fooled()) return [-2.82, -0.62, 2.72];
    const late = second && previous !== i;
    return [-2.82, late ? 0.98 : 0.78, 2.72];
  }
  if (i === 1) {
    if (quick) return [-2.68, 1.35, 2.68];
    const inside = Math.abs(read) < 1.1;
    if (second && previous === 1) return [-2.48, -0.18, 2.48];
    if (second && previous !== 1) return [-2.9, Math.sign(read || secondRead) * 1.88, 2.9];
    return inside ? [-2.68, 0.05, 2.68] : [-2.95, Math.sign(read) * 1.65, 2.95];
  }
  const sign = i - 1,
    switchRoute = second && previous !== i;
  const follow =
    (opp[1].n === 1 || pass < 3 || sign * read > 1) &&
    !fooled() &&
    sign * (read || secondRead) > -0.75 &&
    (pass < 3 || ch > 0 || sign * (read || secondRead) > 1 || switchRoute);
  const wing = sign * (ch === 2 ? 3.14 : 3.39);
  return [i === 0 ? wing : -2.62, follow ? sign * 2.54 : centerX(), i === 2 ? wing : 2.62];
}
// 出手后只读传球时保存的拦网位置，避免历史记录更新后再算一次。
function blockCount(i) {
  const plan = chosen === i && blocks ? blocks : blockPlan(i);
  return plan.filter((x) => Math.abs(x - routeX(i)) < 1.04).length;
}
function choose(i) {
  if (phase !== 'set' || !availableAttack(i)) return;
  chosen = i;
  quick = primed && i === 1;
  negative = isTempo(i);
  primed = fooled();
  // 拦网人在出手前选位。压直线时露出斜线，收中路时边线留空。
  const wallShift = rand() * 1.58 - 0.79;
  blocks = blockPlan(i);
  if ((i === 1 && !quick) || (i === 3 && !fooled())) blocks[1] += wallShift;
  if (i === 0 || i === 2) blocks[i] = (i - 1) * (3.18 + wallShift * 0.86);
  if ((i === 0 || i === 2) && Math.abs(blocks[i] - blocks[1]) < 0.76) {
    // 双人拦网两只手可以靠拢，身体不能重叠。
    blocks[i] = blocks[1] + (i - 1) * 0.76;
  }
  prepareDefense(i);
  attackClock = windowSeconds(i, pass, prefs.clock);
  history.push(i);
  if (!blockCount(i)) stats.free++;
  const rp = routeProfile(i);
  rallyLog.push({
    kind: 'choice',
    text:
      (decoy ? homeShort[1] + '佯攻后，' : '') +
      homeShort[setterSlot] +
      '选择' +
      rp.name +
      '，重点观察' +
      rp.focus +
      '。',
    tone: 'neutral',
  });
  lastAttack = { route: i, pass, decoy, quick, negative, chain, protected: protectedOnce };
  if (coverHit) {
    const previous = history.length > 1 ? history[history.length - 2] : -1;
    lastDefense =
      previous === i
        ? rivalsShort[1] + '记住了上一拍，提前合拢中路'
        : rivalsShort[1] + '被迫换位，后排重新补防';
    rallyLog.push({
      kind: 'read',
      text: lastDefense + '。',
      tone: previous === i ? 'warn' : 'good',
    });
  }
  // 拦网已按本次佯攻定好，再更新连续次数。同一分内第三次连续佯攻会被识破。
  streak = decoy ? streak + 1 : 0;
  aim = [i === 0 ? 2.3 : i === 2 ? -2.3 : i === 3 ? 0 : -0.8, -7.65];
  tip = false;
  pop(0.65);
  fly(
    routePoint(i),
    (i === 1 ? (quick || negative ? 0.45 : 0.62) : i === 3 ? (negative ? 0.52 : 0.82) : 1.13) +
      (pass === 1 ? 0.3 : 0),
    i === 1 ? 0.42 : i === 3 ? 0.56 : 1.32,
  );
  phaseTo('toss');
  announce(
    negative
      ? '负节奏启动！'
      : blockCount(i)
        ? blockCount(i) === 1
          ? '单人拦网'
          : '双人拦网'
        : '空网机会！',
    0.63,
  );
}
function shotInfo(dest, late = false) {
  const [x, y] = dest,
    netU = ball[1] / (ball[1] - y),
    cross = lerp(ball[0], x, netU),
    arc = late ? 1.9 : tip ? 1.17 : 0.29;
  const height = ball[2] * (1 - netU) + 4 * arc * netU * (1 - netU),
    reach = (ch === 2 ? 0.48 : 0.41) + (pass === 1 && chosen !== 0 ? 0.09 : 0);
  const switched =
    coverHit && history.length > 1 && history[history.length - 1] !== history[history.length - 2];
  const sameRoute = coverHit && history.length > 1 && !switched;
  const routeOpening =
    switched && ((chosen === 0 && x < -1.35) || (chosen === 2 && x > 1.35)) ? 0.28 : 0;
  const rp = routeProfile(chosen);
  const blockReach = Math.max(0.2, reach - routeOpening + (sameRoute ? 0.12 : 0) + rp.blockAdjust);
  const blocker =
    height < 3.18
      ? blocks.findIndex(
          (b, j) =>
            Math.abs(b - routeX(chosen)) < 1.04 &&
            Math.abs(cross - b) < blockReach + (j === 1 && opp[1].n === 11 ? 0.06 : 0),
        )
      : -1;
  const blocked = blocker >= 0;
  const duration = late
    ? 1.32
    : tip
      ? 0.94
      : [0.49, 0.45, 0.49, 0.49][chosen] + (pass === 1 ? 0.06 : 0);
  const defense = readBackcourt(dest, arc, duration);
  // 在合法过网前，进攻必须先避开球网和实际起跳的拦网人。
  const result =
    height < 2.43
      ? 'net'
      : blocked
        ? 'block'
        : defense.dist <= defense.saveRadius
          ? 'save'
          : 'kill';
  return {
    cross,
    height,
    arc,
    netU,
    ...defense,
    blocked,
    blocker,
    switched,
    result,
    duration,
    late,
  };
}
let shot;
function smash(dest, late = false) {
  if (phase !== 'aim') return;
  aim = dest;
  shot = shotInfo(aim, late);
  previousShot = [...dest];
  const d = shot.duration;
  const u =
    shot.result === 'net' || shot.result === 'block'
      ? shot.netU
      : shot.result === 'save'
        ? shot.fraction
        : 1;
  let target = [
    lerp(ball[0], aim[0], u),
    lerp(ball[1], aim[1], u),
    ball[2] * (1 - u) + 4 * shot.arc * u * (1 - u),
  ];
  fly(target, Math.max(0.18, d * u), shot.arc * u * u);
  pop(tip ? 0.62 : 1.8);
  netPulse = shot.blocked ? 0.9 : 0;
  flash = tip ? 0.08 : 0.16;
  const blocker = shot.result === 'block' ? rivalsShort[shot.blocker] : '';
  const dig = digReadout(shot);
  announce(
    late
      ? '出手稍晚，托高球过网'
      : blocker
        ? blocker + '封住线路！'
        : shot.result === 'save'
          ? dig + '救球'
          : shot.result === 'net'
            ? '压得太低！'
            : tip
              ? '轻吊越过拦网'
              : rearAttack(chosen)
                ? homeShort[attackerSlot(chosen)] + '在三米线后起跳！'
                : '强扣穿过拦网',
    0.48,
  );
  rallyLog.push({
    kind: 'shot',
    text:
      (late ? '出手超时，托球' : tip ? '轻吊' : '强扣') +
      '至' +
      (dest[0] < -1.5 ? '左' : dest[0] > 1.5 ? '右' : '中') +
      (dest[1] < -6 ? '后场' : dest[1] > -3 ? '前场' : '区') +
      '。' +
      (shot.result === 'kill'
        ? '这里出现了空当。'
        : shot.result === 'save'
          ? dig + '救起。'
          : shot.result === 'block'
            ? blocker + '拦回。'
            : '落点太低。'),
    tone: shot.result === 'kill' ? 'good' : shot.result === 'save' ? 'warn' : 'bad',
  });
  phaseTo('spike');
}
function protect() {
  if (phase !== 'cover' || coverHit) return;
  coverHit = true;
  protectedOnce = true;
  coverCount++;
  pass = 1;
  pre = team[3].x;
  lastDefense = homeShort[3] + '进入保护动作';
  rallyLog.push({
    kind: 'cover',
    text: homeShort[3] + '扑起拦回球，乌野获得第二次组织机会。',
    tone: 'good',
  });
  sound(410, 0.1, 'triangle', 190);
  announce(homeShort[3] + '扑起！', 0.65);
  ui();
}
function impact() {
  switch (shot.result) {
    case 'net':
    case 'block':
      stats.blocked++;
      rallyLog.push({
        kind: 'defense',
        text:
          shot.result === 'block'
            ? rivalsShort[shot.blocker] + '封住了' + homeShort[attackerSlot(chosen)] + '的进攻。'
            : '球压网落下，进攻没有越过网口。',
        tone: 'bad',
      });
      netPulse = shot.result === 'block' ? 1.15 : 0;
      if (shot.result === 'block' && !protectedOnce) {
        pop(0.93);
        coverX = shot.cross * 0.87;
        fly([coverX, 3.5, 0.48], !prefs.cover ? 2.05 : 1.35, 0.1);
        coverHit = false;
        phaseTo('cover');
        return;
      }
      why =
        shot.result === 'net'
          ? '下压太狠，球没过网。近网落点试试轻吊。'
          : rivalsShort[shot.blocker] + '再度拦回。试试换线或佯攻。';
      pop(0.83);
      fly([shot.cross * 0.93, 2.82, 0], 0.52, 0.05);
      phaseTo('miss');
      return;
    case 'save':
      stats.saved++;
      pop(0.85);
      startCounter();
      return;
    case 'kill':
      rallyLog.push({
        kind: 'result',
        text: homeShort[attackerSlot(chosen)] + (tip ? '轻吊' : '扣球') + '落地，乌野得分！',
        tone: 'good',
      });
      finish(
        true,
        quick
          ? homeShort[1] + '快攻得分！'
          : negative
            ? '日向' + routes[chosen] + '得分！'
            : coverHit &&
                history.length > 1 &&
                history[history.length - 1] !== history[history.length - 2]
              ? tip
                ? '换线后的轻吊落在防守身后。'
                : '保护后改线成功，对方慢了半拍。'
              : chosen === 0 && pass === 1 && !tip
                ? homeShort[0] + '拿下调整攻！'
                : chosen === 2 && tip
                  ? homeShort[attackerSlot(2)] + '藏腕轻吊，落在短区！'
                  : tip
                    ? '轻吊落在防守空当。'
                    : !blockCount(chosen)
                      ? '空网得分！对方来不及回位。'
                      : blockCount(chosen) === 2
                        ? '打穿双人拦网！'
                        : '绕过拦网，扣球落地！',
      );
  }
}
function finish(ok, msg) {
  point = ok;
  why = msg;
  flight = null;
  trail = [];
  rallyLog.push({ kind: 'finish', text: msg, tone: ok ? 'good' : 'bad' });
  if (ok) {
    us++;
    stats.kills++;
    flow = Math.min(3, flow + 1);
  } else {
    them++;
    flow = 0;
  }
  score();
  // 这一版只聚焦一分球。无论比分如何，回合结束后都进入复盘，避免把体验拖成重复的整局菜单。
  finished = true;
  won = ok;
  sound(ok ? 660 : 240, 0.38, 'sine', ok ? 990 : 120);
  phaseTo('result');
}
let focusLevel = 0;
function tick(dt) {
  if (stopped || phase === 'serviceReview') return;
  // 辅助放缓来球，玩家走位和鱼跃仍按实际时间响应。
  const inputDt = dt;
  if (drill && ['counterHit', 'counterDig'].includes(phase)) trackDefense(dt);
  if (phase === 'drillBreak') {
    tickDrill(dt);
    return;
  }
  const rate = playRate(flight ? clamp(t / flight.d) : 0);
  dt *= rate;
  focusLevel = lerp(focusLevel, clamp((1 - rate) * 1.8), clamp(inputDt * 12));
  time += dt;
  t += dt;
  bannerTime -= dt;
  shake = Math.max(0, shake - dt * 25);
  flash = Math.max(0, flash - dt);
  netPulse = Math.max(0, netPulse - dt * 1.8);
  for (let f of fx) {
    f.life -= dt;
    f.x += f.u * dt;
    f.y += f.v * dt;
  }
  fx = fx.filter((f) => f.life > 0);
  if (receivingServe()) {
    updatePlayers(dt, inputDt);
    tickIncomingServe();
    return;
  }
  if (serving()) {
    tickServe(dt);
    return;
  }
  switch (phase) {
    case 'aim':
      if (t >= attackClock) releaseLateBall();
      break;
    case 'read':
      if (flight) moveBall(t / flight.d);
      if (t > (flight ? flight.d : 0.85)) incoming();
      break;
    case 'cover':
      // 辅助模式会把拦回球停在保护窗口末端，玩家仍需主动按空格完成扑救。
      // 这样镜头不会在玩家还没读清球路前直接结束这一拍。
      if (!prefs.cover && !coverHit && t > flight.d * 0.86) t = flight.d * 0.86;
      moveBall(t / flight.d);
      if (t >= flight.d) {
        if (coverHit) {
          setUp();
        } else {
          why = '被拦回时，及时按空格扑救。';
          fly([coverX, 3.9, 0], 0.14, 0);
          phaseTo('miss');
        }
      }
      break;
    case 'dig': {
      updatePlayers(dt, inputDt);
      moveBall(t / flight.d);
      if (t >= flight.d) {
        const grade = passQuality(land);
        if (grade) receiveBall(3, grade, '第一球');
        else missDig('开局来球落地', 3);
      }
      return;
    }
    case 'receive':
    case 'toss':
    case 'spike':
    case 'miss':
      moveBall(t / flight.d);
      if (t >= flight.d) {
        if (phase === 'receive') {
          updatePlayers(dt, inputDt);
          trail = [];
          if (drill?.pending) {
            const { slot, grade, verb, dive } = drill.pending;
            drill.pending = null;
            recordDrill(slot, grade, verb + ' · ' + relay.label, dive, true);
          } else phaseTo('set');
          return;
        } else if (phase === 'toss') {
          bannerTime = 0;
          // 将最后不足一帧的助跑结算到出手时刻，预览与实击使用同一组站位。
          for (let i = 0; i < 3; i++) moveDefender(opp[i + 3], i);
          phaseTo('aim');
          updatePlayers(0);
          trail = [];
        } else if (phase === 'spike') {
          updatePlayers(dt, inputDt);
          impact();
          return;
        } else finish(false, why);
      }
      break;
    default:
      if (counterActive()) {
        // 判定使用触球这一帧的跑位，避免低帧率时错过拦网或救球。
        updatePlayers(dt, inputDt);
        tickCounter();
        return;
      }
  }
  updatePlayers(dt);
}
function updatePlayers(dt, inputDt = dt) {
  const u = flight ? clamp(t / flight.d) : 0;
  function move(p, x, y, k = 7) {
    p.x = lerp(p.x, x, 1 - Math.exp(-dt * k));
    p.y = lerp(p.y, y, 1 - Math.exp(-dt * k));
  }
  const attacking = ['toss', 'aim', 'spike'].includes(phase);
  // 接应从后排起跳，主攻和副攻的后攻也必须留在三米线外。
  function approach(p) {
    const x = routeX(chosen),
      y = routeY(chosen);
    move(p, x, y, 9);
    if (rearAttack(chosen)) p.y = Math.max(p.y, 3.18);
    if (phase === 'aim') {
      p.x = x;
      p.y = y;
    }
    p.jump =
      0.96 *
      (phase === 'toss'
        ? clamp((u - (negative ? 0.45 : 0.6)) * (negative ? 3.4 : 2.5))
        : phase === 'aim'
          ? 1
          : clamp(1 - t * 2.55));
    p.pose = 'hit';
    p.swing = phase === 'spike' ? 1 : phase === 'aim' ? 0.72 : 0.22;
  }
  for (const p of [...team, ...opp]) {
    p.crouch = 0.26 + 0.045 * Math.sin(time * 3 + p.n);
    p.jump = 0;
    p.lean = 0;
    p.dive = 0;
    p.step = 0;
    p.plunge = 0;
    p.depth = p.kneel = p.backstep = p.lunge = p.windup = p.wrist = 0;
    p.pose = '';
    p.swing = 0;
  }
  if (receivingServe()) {
    updateServeFormation(dt, inputDt);
    return;
  }
  if (phase === 'result') {
    if (guard.dive) stepGuard(dt);
    return;
  }
  if (counterActive()) {
    updateCounterPlayers(dt, u);
    if (guarding() || guard.dive) stepGuard(inputDt);
    return;
  }
  for (let i = 0; i < 6; i++) {
    let p = opp[i],
      q = team[i];
    if (i < 3) {
      let startX = i === 1 ? centerX() || 0 : far[i][0];
      if (['read', 'ready', 'dig'].includes(phase) && spiker === i) {
        move(p, phase === 'ready' ? -2.64 : attackX, -1.28);
        p.jump =
          phase === 'dig'
            ? clamp(1 - t * 3) * 0.93
            : phase === 'read' && flight
              ? clamp((u - 0.6) * 2.5) * 0.93
              : 0.93;
        if (p.jump > 0.05) {
          p.pose = 'hit';
          p.swing = phase === 'dig' ? 1 : 0.78;
        }
      } else if (attacking) {
        const previous = history.length > 1 ? history[history.length - 2] : -1;
        const reactionSpeed = coverHit && previous !== chosen ? 5.4 : 10;
        move(p, blocks[i], -0.38, reactionSpeed);
        if (Math.abs(blocks[i] - routeX(chosen)) < 1.04) {
          p.jump =
            0.9 *
            (phase === 'toss' ? clamp((u - 0.64) * 2.8) : phase === 'aim' ? 1 : clamp(1.4 - t * 3));
          if (p.jump > 0.1) p.pose = 'block';
        }
      } else {
        move(p, ['set', 'receive'].includes(phase) ? startX : far[i][0], -1.1);
        if (fooled() && i === 1 && phase === 'set') {
          p.jump = 0.55;
          p.pose = 'block';
        }
      }
      if (i === setterSlot && ['receive', 'set'].includes(phase)) {
        followPass(q, dt, u);
      } else if (incomingServe && phase === 'receive' && i === receiveSlot && t < 0.32) {
        q.pose = 'dig';
        q.crouch = 0.94;
        q.lean = clamp((land[0] - q.x) * 1.3, -1, 1) * (1 - t / 0.32);
      } else if (attacking && i === attackerSlot(chosen)) {
        approach(q);
      } else {
        // 中路接应时稍向左拉开，让玩家能看到网对面的中拦。
        const spread = i === 1 && !decoy && ['ready', 'receive', 'set'].includes(phase);
        move(
          q,
          spread ? -0.84 : near[i][0],
          i === 1 && phase === 'set' && !decoy ? 2.55 : near[i][1],
        );
        if (decoy && i === 1 && phase === 'set') {
          q.jump = 0.77;
          q.pose = 'hit';
          q.swing = 0.23;
        }
      }
    } else {
      if (attacking) moveDefender(p, i - 3);
      else if (incomingServe && chain === 1 && phase === 'receive')
        runTo(p, far[i][0], far[i][1], 5.6, dt);
      else move(p, far[i][0], far[i][1]);
      if (i === 3 && (phase === 'cover' || (phase === 'receive' && coverHit))) {
        if (coverHit) {
          q.pose = 'dig';
          q.crouch = 1;
          q.lean = coverX > pre ? 1 : -1;
          q.dive = phase === 'cover' ? clamp(u * 1.45) : clamp(1 - t * 1.6);
          move(q, coverX - q.lean * 1.18, 3.58, 20);
          if (phase === 'cover' && u > 0.93) {
            q.x = coverX - q.lean * 1.18;
            q.y = 3.58;
          }
        }
      } else if (i === 3 && (guarding() || guard.dive)) {
        stepGuard(inputDt);
      } else if (i === receiveSlot && phase === 'receive' && t < 0.32) {
        q.pose = 'dig';
        q.crouch = 0.95;
        q.lean = clamp((land[0] - q.x) * 1.2, -1, 1) * (1 - t / 0.32);
        q.kneel = clamp((q.y - land[1] - 0.46) * 3) * (1 - t / 0.32);
        q.backstep = clamp((land[1] - q.y - 0.46) * 3) * (1 - t / 0.32);
        q.lunge = clamp((Math.hypot(q.x - land[0], q.y - land[1]) - 0.73) * 2.4) * (1 - t / 0.32);
      } else if (attacking && attackerSlot(chosen) === i) {
        approach(q);
      } else if (
        i === homeSix.setter &&
        setterSlot !== homeSix.setter &&
        ['receive', 'set'].includes(phase)
      ) {
        runTo(q, relay?.target[0] < 0 ? 0.86 : -0.38, 4.72, 5.8, dt);
        q.crouch = 0.52;
      } else if (i === setterSlot && ['receive', 'set'].includes(phase)) {
        followPass(q, dt, u);
      } else if (i === 4 && attacking && chosen === 3) {
        // 传球后让出后攻的助跑通道和屏幕上的击球轮廓。
        runTo(q, 2.12, 2.48, 5.7, dt);
      } else if (i === 5 && q.n === 10 && ['receive', 'set'].includes(phase) && !relay?.stretch) {
        runTo(q, 1.66, 5.69, q.speed, dt);
      } else if (phase === 'receive' && relay?.stretch && i === 5) {
        runTo(q, relay.target[0] * 0.39 + 0.88, Math.min(8.1, relay.target[1] + 1.15), 5.7, dt);
        q.crouch = 0.62;
      } else if (i === 4 && homeSix.setter === 2 && ['receive', 'set'].includes(phase)) {
        runTo(q, 3.15, 4.5, 5.6, dt);
      } else runTo(q, near[i][0], near[i][1], 5.6, dt);
    }
  }
}
