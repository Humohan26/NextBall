// 只在开局和传球时采样。瞄准、绘制和检查球路都不能消耗随机数。
const openings = [
  ['左前短球', -3.6, 2.32, 0],
  ['身前球', -2.1, 4.05, 0],
  ['边线深球', -3.48, 7.86, 2],
  ['左侧接缝', -0.82, 4.62, 1],
  ['后场深球', -1.52, 8.15, 0],
  ['网前轻吊', -1.12, 2.12, 1],
];
let openingName, attackClock, previousShot, backPlan;

function firstBall() {
  const [name, x, y, hitter] = openings[Math.floor(rand() * openings.length)];
  openingName = name;
  spiker = hitter;
  land = [x + (rand() - 0.5) * 0.42, y + (rand() - 0.5) * 0.5, 0.74];
  rallyLog.push({ kind: 'opening', text: rivalsShort[hitter] + '打来' + name + '，' + homeShort[3] + '主防。' });
}

function windowSeconds(route, grade, clock) {
  if (clock === 3) return Infinity;
  return [3.8, 2.85, 2.1][clock] - [0, 0.44, 0.08, 0.32][route] - (3 - grade) * 0.21;
}

// 防守者根据攻手提前选站位。上次落点只在同一分有效，向旧落点靠拢会让出其他空间。
function prepareDefense(route) {
  const ai = prefs.ai;
  const preferred = [2, 1, 0, 1][route];
  const lane = rand() < 0.4 ? preferred : Math.floor(rand() * 3);
  marked = -1;
  if (previousShot && ai > 0) marked = previousShot[0] < -1.5 ? 0 : previousShot[0] > 1.5 ? 2 : 1;
  const speed = opp.slice(3).map(p => p.speed);
  backPlan = speed.map((pace, i) => {
    const focus = i === lane;
    const deep = rand() < (focus ? 0.76 : 0.34);
    const base = deep ? 6.72 : 3.78;
    let x = (i - 1) * (deep ? 3.23 : 2.75) + (rand() - 0.5) * 0.86;
    let y = -base - rand() * 0.95 + (route === 3 ? 0.3 : 0);
    if (marked === i) {
      const pull = [0, 0.52, 0.76][ai];
      x = lerp(x, previousShot[0], pull);
      y = lerp(y, previousShot[1], pull);
    }
    const delay = 0.19 - ai * 0.023 - (focus ? 0.025 : 0) - (marked === i ? 0.025 : 0);
    const p = opp[i + 3];
    return { x, y, start: [p.x, p.y], delay, speed: pace, arm: p.reach };
  });
}

// 从手臂能触球的高度倒推截球点，避免以最终落地位置代替第一触。
function interceptPoint(dest, arc) {
  const height = ball[2];
  const fraction =
    (4 * arc - height + Math.sqrt((height - 4 * arc) ** 2 + 16 * arc * (height - 0.65))) / (8 * arc);
  const touch = [lerp(ball[0], dest[0], fraction), lerp(ball[1], dest[1], fraction)];
  return { touch, fraction };
}
function readBackcourt(dest, arc, duration) {
  const { touch, fraction } = interceptPoint(dest, arc);
  const plans = backPlan.map(({ delay, speed, arm }, i) => {
    const p = opp[i + 3];
    const dx = touch[0] - p.x,
      dy = touch[1] - p.y;
    const dist = Math.hypot(dx, dy);
    // 后撤比迎着球上前慢。起跑前的读球时间也占用飞行时间。
    const reaction = delay + (tip ? 0.09 : 0) + (dy < -0.3 ? 0.045 : 0);
    const pace = speed * (dy < -0.3 ? 0.85 : 1);
    const travel = Math.max(0, duration * fraction - reaction) * pace;
    const capacity = arm + travel;
    return { from: [p.x, p.y], dist, capacity, arm, reaction, pace, cost: dist / capacity };
  });
  // 选择余力最大的队员，其他人向内补位。击球后预案锁定，鼠标不再影响来球。
  const idx = plans.reduce((best, p, i) => (p.cost < plans[best].cost ? i : best), 0);
  const { dist, capacity: saveRadius } = plans[idx];
  return { plans, idx, dist, saveRadius, touch, fraction };
}

function digReadout(info) {
  const dy = info.touch[1] - info.plans[info.idx].from[1];
  const action =
    info.dist / info.saveRadius > 0.83 ? '飞扑' : dy < -0.7 ? '后撤' : dy > 0.7 ? '上前' : '横移';
  return rivalsShort[info.idx + 3] + action;
}

function moveDefender(p, i, elapsedTime = t) {
  if (phase === 'toss') {
    const { x, y, start } = backPlan[i];
    const distance = Math.hypot(x - start[0], y - start[1]);
    const f = distance ? clamp((6.4 * Math.min(t, flight.d)) / distance) : 1;
    p.x = lerp(start[0], x, f);
    p.y = lerp(start[1], y, f);
    p.step = Math.sin(t * 19) * clamp(Math.hypot(p.x - x, p.y - y));
    p.crouch = 0.6;
    return;
  }
  if (phase === 'aim') {
    p.crouch = 0.6;
    return;
  }
  if (shot.blocked || shot.result === 'net') return;
  const { from, dist, pace, reaction, arm } = shot.plans[i];
  const lead = shot.idx === i;
  const elapsed = Math.max(0, Math.min(elapsedTime, shot.duration * shot.fraction) - reaction);
  const stride = Math.min(elapsed * pace, lead ? Math.max(0, dist - 0.32) : dist * 0.19);
  const f = dist ? stride / dist : 0;
  p.x = lerp(from[0], shot.touch[0], f);
  p.y = lerp(from[1], shot.touch[1], f);
  p.step = Math.sin(elapsed * 24) * clamp(stride * 3);
  if (!lead || !elapsed) return;
  const load = clamp((elapsedTime / flight.d - 0.45) / 0.47);
  const reach = clamp((dist - stride - 0.35) / arm);
  p.pose = 'dig';
  p.crouch = 0.55 + load * 0.45;
  p.lean = clamp((shot.touch[0] - p.x) * 1.3, -1, 1);
  p.lunge = load * reach;
  p.dive = load * clamp((shot.dist / shot.saveRadius - 0.81) * 5);
  p.backstep = clamp((p.y - shot.touch[1]) * 1.3) * load;
  p.kneel = clamp(shot.touch[1] - p.y) * load;
}

function releaseLateBall() {
  // 晚出手时托高过网，交给对方组织，避免无限等待或直接判负。
  const p = opp[4];
  tip = true;
  smash([clamp(p.x, -4, 4), clamp(p.y, -8.4, -4.5)], true);
}
