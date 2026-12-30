// 乌野视角，负 y 是音驹半场。槽位始终引用 far / near 的同一套号码。
// 按线路选择攻手。研磨完成一传时由接应海信行补传，副攻仍可参与快攻。
const rivalSetter = (first) => (first === awaySix.setter ? 6 - awaySix.setter : awaySix.setter);
function rivalRoute(route) {
  const r = { ...route };
  if (r.id === 'kenma') r.attacker = awaySix.setter;
  if (r.id === 'rightHigh' && awaySix.setter === 2) {
    r.attacker = 4;
    r.contact = [3.05, -3.48, 3.12];
    r.arc = 0.52;
  }
  const action = {
    wing: '强攻',
    middle: '快攻',
    pipe: '后排斜线',
    kenma: '二次吊球',
    free: '送机会球',
    rightHigh: r.attacker === 4 ? '右翼后攻' : '右翼调整攻',
  };
  r.name = rivalsShort[r.attacker] + action[r.id];
  if (r.id === 'middle' && opp[1].n === 11) {
    r.contact = [0.58, -0.83, 3.37];
    r.pace = 0.62;
  }
  return r;
}
const counterRoutes = [
  {
    id: 'wing',
    attacker: 0,
    lane: 0,
    contact: [-3.23, -1.02, 3.18],
    set: 0.96,
    arc: 0.17,
    pace: 0.77,
    zones: [
      [-3.55, 6.4],
      [2.9, 6.95],
      [0.34, 7.5],
    ],
  },
  {
    id: 'middle',
    attacker: 1,
    lane: 1,
    contact: [0.58, -0.83, 3.26],
    set: 0.52,
    arc: 0.1,
    pace: 0.66,
    zones: [
      [-2.58, 4.95],
      [0.25, 4.3],
      [2.4, 5.38],
    ],
  },
  {
    id: 'pipe',
    attacker: 3,
    lane: 2,
    contact: [2.12, -3.45, 3.21],
    set: 0.84,
    arc: 0.47,
    pace: 0.87,
    zones: [
      [-3.26, 6.4],
      [-2.44, 7.65],
      [-0.72, 6.3],
    ],
  },
  {
    id: 'kenma',
    attacker: 4,
    lane: 1,
    arc: 1.37,
    pace: 1.03,
    zones: [
      [-2.5, 2.65],
      [0.1, 2.72],
      [2.68, 3.1],
    ],
  },
  {
    id: 'free',
    attacker: 0,
    lane: 0,
    contact: [-2.74, -3.82, 2.12],
    set: 1.02,
    arc: 1.37,
    pace: 1.28,
    zones: [
      [-2.4, 6.65],
      [0, 6.4],
      [2.44, 6.92],
    ],
  },
];
const counterActive = () => phase.startsWith('counter');
const blockable = () => counter.id !== 'kenma' && counter.id !== 'free';
const laneOf = (x) => (x < -1.5 ? 0 : x > 1.5 ? 2 : 1);
const passGrade = (q) => (q < 0.22 ? '极限救起' : q < 0.47 ? '离网' : q < 0.73 ? '半到位' : '到位');
const zoneGap = ([x, y]) => Math.min(...team.slice(3).map((p) => Math.hypot(p.x - x, p.y - y)));
function weighted(items, weight) {
  return pickWeighted(items, weight, rand);
}
function startCounter(serveQuality) {
  const fromServe = serveQuality !== undefined;
  const first = fromServe ? shot.idx : shot.idx + 3,
    passer = rivalSetter(first);
  // 越接近防守边缘，越难控制一传。研磨接起时由海信行接管第二球。
  const quality =
    serveQuality ??
    clamp(
      1 -
        (0.87 * shot.dist) / shot.saveRadius +
        (tip ? 0.07 : 0) -
        (chosen === 1 || chosen === 3 ? 0.055 : 0),
    );
  const deep = quality < 0.47 || (quality < 0.82 && rand() < 0.46);
  const setter = [
    clamp(1.48 + ball[0] * 0.09, 1.19, 1.83),
    deep ? -3.45 - (0.47 - quality) * 0.9 : -1.38 - (1 - quality) * 1.2,
    2.31,
  ];
  counter = {
    first,
    passer,
    quality,
    setter,
    previous: counter?.id,
    defense: null,
    contacts: [first],
    fromServe,
  };
  lastDefense =
    rivalsShort[first] +
    (quality < 0.22 ? '极限救起' : '一传' + passGrade(quality)) +
    '，' +
    rivalsShort[passer] +
    (passer !== awaySix.setter ? '补传' : '组织') +
    '。';
  rallyLog.push({ kind: 'defense', text: lastDefense, tone: 'warn' });
  chain++;
  resetGuard();
  relay = null;
  pass = 0;
  coverHit = false;
  secondRead = 0;
  tip = false;
  aim = null;
  decoy = false;
  chosen = -1;
  quick = false;
  negative = false;
  bannerTime = 0;
  const p = opp[passer],
    distance = Math.hypot(p.x - setter[0], p.y - setter[1]);
  const passTime = Math.max(1.04, distance / 5.6 + 0.16);
  if (fromServe) {
    counter.pressure = planServeOffense(counter, passTime);
    const pressure = counter.pressure;
    rallyLog.push({
      kind: 'reception',
      text: rivalsShort[first] + shot.action + '，' + pressure.reason + '。',
      tone: pressure.restricted ? 'good' : 'neutral',
    });
  }
  fly(setter, passTime, 1.08);
  phaseTo('counterPass');
}
// 二传触球前的最后一步决定路线，但到出手才公开战术。
function readCounterRoute() {
  const { quality: q, passer, setter, previous, first } = counter;
  const pool = [...counterRoutes, rightHigh]
    .map(rivalRoute)
    .filter((r) => (r.id === 'kenma' ? passer === awaySix.setter : r.attacker !== passer));
  const available = counter.fromServe
    ? pool.filter((r) => counter.pressure.options.includes(r.id))
    : pool.filter((r) => {
        if (q < 0.22) return r.id === 'free';
        if (r.id === 'free') return false;
        if (r.id === 'rightHigh') return !drill && (r.attacker !== 4 || (q >= 0.47 && first !== 4));
        if (r.id === 'kenma')
          return passer === awaySix.setter && (opp[passer].front || setter[1] <= -3.15);
        if (r.id === 'middle') return q >= 0.62 && setter[1] > -3;
        if (r.id === 'pipe') return q >= 0.36 && first !== 3;
        return true;
      });
  if (drill?.feed) return pool.find((r) => r.id === drill.feed.route);
  return weighted(available, (r) => {
    const fit = {
      wing: 1.5 - q,
      middle: 1.65 * q,
      rightHigh: 0.72,
      pipe: 1.08,
      kenma: opp[passer].front && setter[1] > -3 ? 0.48 : 1.5,
      free: 1,
    }[r.id];
    const space = Math.max(...r.zones.map(zoneGap));
    const facing = Math.abs(team[1].x - (r.contact || setter)[0]) < 1.15;
    if (prefs.ai === 0) return fit * (r.id === 'kenma' || r.id === 'middle' ? 0.55 : 1);
    const sharp = prefs.ai === 2;
    return (
      fit *
      (0.64 + space * (sharp ? 0.46 : 0.22)) *
      (facing && r.id !== 'kenma' ? (sharp ? 0.33 : 0.61) : 1) *
      (previous === r.id ? (sharp ? 0.31 : 0.5) : 1)
    );
  });
}
function chooseCounterRoute() {
  const { quality: q, passer, setter } = counter;
  const route = counter.plan || readCounterRoute();
  Object.assign(counter, route);
  counter.contacts.push(passer);
  if (route.id === 'kenma') counter.contact = [...setter];
  if (route.id === 'wing' && (q < 0.47 || counter.pressure?.backup)) {
    counter.name = rivalsShort[0] + '调整攻';
    counter.set = 1.18;
  }
  if (counter.pressure?.restricted && route.id !== 'free') {
    // 调整球需要等攻手重新助跑，出手位置较低，留给乌野更多并拦时间。
    counter.set += 0.11;
    counter.pace += 0.09;
    counter.contact = [route.contact[0], route.contact[1], route.contact[2] - 0.13];
  }
  rallyLog.push({
    kind: 'counter',
    text:
      route.id === 'kenma'
        ? opp[passer].front && setter[1] > -3
          ? '研磨在网口直接吊短。'
          : '研磨在三米线后直接吊向短区。'
        : rivalsShort[passer] + '传球，' + counter.name + '。',
    tone: 'warn',
  });
  pop(0.56);
  if (route.id === 'kenma') {
    launchCounter();
    return;
  }
  // 一传偏出或攻手刚参与防守时，给他足够的助跑时间。
  const hitter = opp[counter.attacker];
  counter.set = Math.max(
    counter.set,
    Math.hypot(hitter.x - counter.contact[0], hitter.y - counter.contact[1]) / 6.85 + 0.04,
  );
  planBlock();
  fly(
    counter.contact,
    counter.set,
    route.id === 'middle' ? 0.33 : route.id === 'pipe' ? 0.69 : 0.94,
  );
  phaseTo('counterSet');
}
// 球离开二传后，前排按传球距离和节奏并拢。预判误差在扣球前确定。
function planBlock() {
  const r = counter;
  r.wall = [];
  if (drill?.feed?.deflect) {
    // 固定喂球让边拦的外手碰球。击球方向改变前仍有真实的起跳和抵达检查。
    const f = drill.feed,
      u = -r.contact[1] / (f.y - r.contact[1]);
    r.wall.push({
      i: 0,
      x: lerp(r.contact[0], f.x, u) + 0.24,
      delay: 0.08,
      peak: r.set + clamp(f.pace * u, 0.155, 0.5),
    });
    return;
  }
  if (!blockable() || drill?.feed) return;
  const middle = r.id === 'middle',
    wing = r.lane;
  const prepared = r.pressure?.restricted;
  const readDelay =
    (team[1].n === 11 ? 0.82 : 1) *
    (0.08 + rand() * 0.14 + r.quality * 0.05) *
    (prepared ? 0.38 : 1);
  const center = middle ? 0.49 : wing === 0 ? -2.62 : r.id === 'rightHigh' ? 2.51 : 1.02;
  const timing = (rand() - 0.47) * (prepared ? 0.13 : 0.27);
  function assign(i, x, delay) {
    const lag = timing + (rand() - 0.5) * 0.16;
    r.wall.push({
      i,
      x: x + (rand() - 0.5) * (prepared ? 0.23 : 0.42),
      delay,
      peak: r.set + (r.id === 'pipe' ? 0.33 : 0.17) + lag,
    });
  }
  assign(1, center, readDelay);
  if (!middle)
    assign(wing, wing === 0 ? -3.51 : r.id === 'rightHigh' ? 3.37 : 1.97, readDelay * 0.7);
}
// 每行是左后、左前、左中接缝、中路、右侧的底权重。空当、手位再修正。
const placement = {
  wing: [34, 9, 23, 17, 17],
  rightHigh: [32, 12, 20, 16, 20],
  middle: [30, 19, 22, 14, 15],
  pipe: [37, 7, 26, 16, 14],
  kenma: [6, 46, 18, 17, 13],
  free: [32, 11, 20, 19, 18],
};
function pickTarget(r) {
  if (drill?.feed) {
    const f = drill.feed;
    r.target = [f.x, f.y, 0.74];
    r.short = f.y <= 3;
    r.pace = f.pace;
    if (r.short) r.name = rivalsShort[r.attacker] + '吊短';
    return;
  }
  const soft = r.id === 'kenma',
    quick = r.id === 'middle';
  const zones = [
    [-3.28, quick ? 5.32 : 7.14],
    [-2.55, soft ? 1.86 : 2.53],
    [-0.91, soft ? 3.65 : 5.65],
    [0.63, soft ? 2.47 : quick ? 4.65 : 6.68],
    [3.09, soft ? 2.62 : quick ? 5.35 : 6.96],
  ].map(([x, y], i) => [
    x + (rand() - 0.5) * (i === 1 ? 1.85 : 1.32),
    y + (rand() - 0.5) * (i === 1 || soft ? 0.85 : 2.12),
  ]);
  // 专项保留不同攻手和节奏，只在西谷的左后、左前和左侧接缝中选点。
  // 先限制位置再算权重，击球后不根据玩家跑位追改目标。
  if (drill) zones[2][0] = -1.02 + (rand() - 0.5) * 0.8;
  const index = weighted(drill ? [0, 1, 2] : [0, 1, 2, 3, 4], (i) => {
    const [x, y] = zones[i],
      cross = lerp(r.contact[0], x, -r.contact[1] / (y - r.contact[1]));
    const wall = r.wall?.some((b) => Math.abs(team[b.i].x - cross) < 0.36 && team[b.i].y < 0.85);
    const gap = Math.min(4, zoneGap(zones[i]));
    if (prefs.ai === 0) return placement[r.id][i] * (i === 1 ? 0.63 : i === 0 ? 1.22 : 1);
    if (prefs.ai === 2)
      return placement[r.id][i] * (0.52 + gap * 0.5) * (wall && i !== 1 ? 0.52 : 1);
    return placement[r.id][i] * (0.79 + 0.13 * Math.min(3, gap)) * (wall && i !== 1 ? 0.85 : 1);
  });
  r.target = [...zones[index], 0.74];
  r.short = r.target[1] <= 3;
  // 到位球偶尔能压到底线，或贴着拦网手指落下，留给后排的时间更少。
  if (index === 0 && blockable() && r.quality > 0.53 && r.target[0] < -3.3) {
    r.target[1] = Math.min(8.64, r.target[1] + 1.08);
    r.pace *= 0.76;
  }
  if (r.short && blockable()) {
    r.name = rivalsShort[r.attacker] + (r.id === 'middle' ? '快攻 · 轻拍' : '收力吊短');
    r.pace = 0.89;
  }
  if (index === 1 && (quick || soft) && r.target[0] < -2.56) {
    r.target[1] -= quick ? 0.81 : 0.52;
    r.pace = quick ? 0.7 : 0.85;
  }
  if (soft && index === 0) r.name = '研磨二次推后场';
  if ((r.short && blockable()) || soft)
    rallyLog.at(-1).text =
      (soft ? (r.contact[1] < -3 ? '三米线后，' : '网口，') : rivalsShort[r.passer] + '传球，') +
      r.name +
      '。';
}
function launchCounter() {
  const r = counter;
  if (r.id !== 'kenma') r.contacts.push(r.attacker);
  if (!r.target) pickTarget(r);
  r.predictedOwner = leadOwner(r.target);
  r.dir = laneOf(r.target[0]);
  const u = -ball[1] / (r.target[1] - ball[1]);
  // 近网短球需要在网口前提早收腕，后排进攻也必须越过网带。
  const base = lerp(ball[2], r.target[2], u);
  const arc = Math.max(r.short && blockable() ? 0.89 : r.arc, (2.57 - base) / (4 * u * (1 - u)));
  const at = [lerp(ball[0], r.target[0], u), 0, base + 4 * arc * u * (1 - u)];
  r.dropArc = arc * (1 - u) ** 2;
  r.netTime = clamp(r.pace * u, 0.155, 0.5);
  if (r.id !== 'kenma') pop(blockable() && !r.short ? 1.38 : 0.58);
  if (blockable() && !r.short) sound(160, 0.18, 'triangle', 39, 0.22);
  else sound(540, 0.095, 'sine', 320, 0.09);
  fly(at, r.netTime, arc * u * u);
  phaseTo('counterHit');
  if (drill) startTracking();
}
function counterCross() {
  const r = counter;
  const hands = (r.wall || [])
    .map(({ i }) => {
      const p = team[i],
        gap = Math.abs(p.x - ball[0]);
      const reach = 2.27 + p.jump * (i === 1 ? (p.n === 11 ? 1.13 : 1.05) : 0.98);
      return { i, gap, margin: reach - ball[2], ready: p.y < 0.73 && p.jump > 0.4 };
    })
    .filter((h) => h.ready && h.gap < 0.435 && h.margin > -0.025);
  const stop = hands.find((h) => h.gap < 0.16 && h.margin > 0.235);
  // 训练时前排只做软拦网，触手球留给西谷处理。
  if (stop && !drill) {
    r.defense = {
      kind: 'block',
      text: hands.map((h) => homeShort[h.i]).join('、') + '封死' + r.name + '！',
    };
    netPulse = 1.1;
    pop(1.1);
    fly([ball[0] * 0.92, -1.82, 0], 0.46, 0.08);
    phaseTo('counterBlock');
    return;
  }
  r.touch = hands.length > 0;
  if (r.touch) {
    netPulse = 0.92;
    pop(0.7);
    r.before = [...r.target];
    const outside = drill?.feed?.deflect;
    const edge = hands.find((h) => h.gap > 0.235);
    // 外手卸力后可能飞出边线。只有我方碰过的球才需要追到界外。
    if (outside) r.target = [...outside, 0.74];
    else if (edge && ball[0] < -1.7 && r.target[0] < -1.2) {
      const deep = r.target[1] > 7.22;
      r.target = deep
        ? [clamp(r.target[0] - 0.45, -4.32, -2), 9.46, 0.74]
        : [-5.16 - edge.gap, clamp(r.target[1] - 0.45, 2.18, 7.2), 0.74];
    } else
      r.target = [
        clamp(r.target[0] * 0.8 + ball[0] * 0.2, -4, drill ? -0.56 : 4),
        Math.max(1.6, r.target[1] - 0.78),
        0.74,
      ];
    r.outside = Math.abs(r.target[0]) > 4.5 || r.target[1] > 9;
    r.dir = laneOf(r.target[0]);
    r.dropArc = r.outside ? 0.91 : 0.56;
    sound(690, 0.1, 'triangle', 245, 0.15);
  }
  const [x, y] = r.target;
  r.short = y <= 3;
  r.readout = r.outside
    ? '触手出界 · 追球'
    : r.touch
      ? homeShort[hands[0].i] + '触手减速'
      : r.id === 'free'
        ? '机会球'
        : r.short
          ? '网前短球'
          : blockable()
            ? '突破拦网'
            : r.name;
  // 左半区归西谷。接缝球看谁更近，中右按纵深分工，主防者之外留一人衔接。
  r.owner = leadOwner(r.target);
  rallyLog.push({
    kind: 'net',
    text:
      r.readout + '，' + homeShort[r.owner] + '主防' + ways[r.dir] + (r.short ? '短球' : '') + '。',
    tone: r.touch ? 'good' : 'warn',
  });
  fly(r.target, r.pace + (r.outside ? 0.44 : r.touch ? 0.23 : 0), r.dropArc);
  phaseTo('counterDig');
  if (drill && r.touch) startTracking(true);
}
function finishCounterDig() {
  const r = counter;
  land = r.target;
  const grade = passQuality(land);
  if (grade) {
    receiveBall(3, grade, r.name);
    return;
  }
  if (r.owner !== 3) {
    const p = team[r.owner],
      dist = Math.hypot(p.x - ball[0], p.y - ball[1]);
    if (dist < p.reach * 0.88) {
      const quality = dist > 0.58 || r.reach > 0.93 ? 1 : dist < 0.32 && r.reach < 0.68 ? 3 : 2;
      receiveBall(r.owner, quality, r.name);
      return;
    }
  }
  missDig(r.name + '落在' + ways[r.dir] + (r.short ? '前场' : ''), r.owner);
}
function tickCounter() {
  moveBall(t / flight.d);
  if (t < flight.d) return;
  switch (phase) {
    case 'counterPass':
      chooseCounterRoute();
      if (serve?.practice) reviewService();
      break;
    case 'counterSet':
      launchCounter();
      break;
    case 'counterHit':
      counterCross();
      break;
    case 'counterDig':
      finishCounterDig();
      break;
    case 'counterBlock':
      finish(true, counter.defense.text);
      break;
  }
}

// 以米/秒限制横移。助跑段和起跳段分开，球到手时挥臂，随后落地。
function runTo(p, x, y, speed, dt) {
  const d = Math.hypot(x - p.x, y - p.y),
    u = d ? Math.min(1, (dt * speed) / d) : 0;
  p.x = lerp(p.x, x, u);
  p.y = lerp(p.y, y, u);
}
function updateCounterPlayers(dt, u) {
  const r = counter,
    reading = phase === 'counterPass',
    setting = phase === 'counterSet',
    hitting = phase === 'counterHit';
  const back = phase === 'counterDig';
  if (reading && u >= 0.76 && !r.plan) r.plan = readCounterRoute();
  if (setting && !r.target && flight.d - t <= 0.35) pickTarget(r);
  const after = hitting ? t : back || phase === 'counterBlock' ? r.netTime + t : 0;
  const cover = [
    [-3.1, -2.15],
    [-1.15, -1],
    [2.78, -1.32],
    [-2.83, -5.92],
    [0.28, -4.2],
    [2.82, -5.8],
  ];
  for (let i = 0; i < 6; i++) {
    const p = opp[i];
    if (reading && i === r.first && t < (r.pressure?.recovery ?? 0.19)) {
      p.pose = 'dig';
      p.crouch = 0.97;
      if (r.fromServe) {
        const recovery = 1 - clamp(t / r.pressure.recovery);
        p.dive = r.pressure.dive * recovery;
        p.lean = r.pressure.lean * recovery;
      }
      continue;
    }
    if (reading && i === r.passer) {
      runTo(p, r.setter[0], r.setter[1], 6.35, dt);
      if (u > 0.56) {
        p.pose = 'set';
        p.crouch = 0.12;
      }
      if (r.plan?.id === 'kenma' && u > 0.81) {
        p.wrist = clamp((u - 0.81) / 0.19);
        p.lean = -0.31 * p.wrist;
      }
      continue;
    }
    if (!reading && i === r.attacker && (setting || after < 0.38)) {
      runTo(p, r.contact[0], r.contact[1], 6.85, dt);
      const soft = !blockable();
      p.jump = soft
        ? 0
        : 0.98 * (setting ? clamp(1 - (flight.d - t) / 0.3) : clamp(1 - after / 0.38));
      p.pose = soft ? 'set' : 'hit';
      p.crouch = soft ? 0.1 : setting && u < 0.55 ? 0.54 : 0;
      const load = setting ? clamp(1 - (flight.d - t) / 0.39) : clamp(1 - after / 0.34);
      const tap = r.short || soft;
      p.swing = setting ? (tap ? 0.23 + 0.51 * load : 0.16 + 0.84 * load ** 3) : 1;
      p.windup = setting && !tap ? Math.sin(load * PI) * (r.id === 'wing' ? 1 : 0.68) : 0;
      p.wrist = tap ? load : 0;
      p.lean =
        (r.id === 'pipe' ? -0.66 : r.id === 'wing' ? 0.34 : r.id === 'middle' ? -0.16 : -0.26) *
        load;
      if (r.id === 'middle' && setting) p.jump = 1.02 * clamp(1 - (flight.d - t) / 0.36);
      if (r.id === 'pipe' && setting) p.step = Math.sin(u * PI * 4) * (1 - p.jump);
      continue;
    }
    let xy = reading ? attackPrep[i] : cover[i];
    if (reading && i === 3 && r.first === 3) xy = cover[3];
    if (reading && i === 2 && u > 0.72) xy = [2.84, -1.95];
    if (reading && i === 1 && u > 0.54) xy = [-0.58, -0.98];
    if (setting && i === r.passer && t < 0.28) {
      p.pose = 'set';
      p.crouch = 0.05;
      continue;
    }
    if (setting && i === 1 && r.id !== 'middle' && t < 0.44 && (!r.fromServe || r.pressure.quick)) {
      xy = [0.45, -1.1];
      p.pose = 'hit';
      p.swing = 0.33;
      p.jump = 0.69 * Math.sin((PI * t) / 0.44);
    }
    if (reading && r.plan?.id === 'rightHigh' && i === r.plan.attacker) xy = [3.08, -4.13];
    if (!reading && i === 5) xy = [r.contact[0] * 0.49, -4.66];
    runTo(p, ...xy, prepSpeed(i), dt);
  }
  // 跟传球并拢，起跳后锁定横向位置。没有参与拦网的人退到短区保护。
  const elapsed = setting ? t : reading ? 0 : (r.set || 0) + after;
  // 短球一出手，未起跳的边拦让出直扑通道。已经起跳的人必须先落地。
  const clearLeft = (hitting || back) && r.short && r.target[0] < -1.3;
  const leftCover = clearLeft ? (r.target[0] < -2.65 ? -1.72 : -3.94) : near[0][0];
  for (let i = 0; i < 3; i++) {
    const p = team[i],
      b = r.wall?.find((a) => a.i === i);
    if (r.pressure?.free) {
      runTo(p, near[i][0], 2.35, 4.5, dt);
    } else if (
      i === 1 &&
      r.pressure?.pin &&
      ((reading && u > 0.4) || (setting && b && elapsed <= b.delay))
    ) {
      // 在只剩单侧可攻时启动，不提前读取二传选择或扣球落点。
      runTo(p, r.pressure.pin * 2.42, 0.43, 5.4, dt);
      p.step = Math.sin(t * 18) * clamp(Math.abs(p.x - r.pressure.pin * 2.42));
    } else if (b && elapsed > b.delay) {
      const age = elapsed - b.peak;
      if (age < -0.11) runTo(p, b.x, 0.37, i === 1 ? 6.3 : 5.6, dt);
      p.jump = (i === 1 ? 1 : 0.95) * clamp(1 - (age / 0.34) ** 2);
      if (p.jump > 0.02) {
        p.pose = 'block';
        p.crouch = 0;
      } else if (age > 0.34)
        runTo(p, i === 0 ? leftCover : near[i][0], i === 0 && clearLeft ? 0.83 : 1.62, 4.6, dt);
    } else if (i === 0 && clearLeft) runTo(p, leftCover, 0.83, 5.4, dt);
    else runTo(p, i === 1 ? -0.08 : near[i][0], i === 1 ? 0.56 : reading ? 1.3 : 1.84, 5.4, dt);
  }
  const bias = reading ? 0 : (r.lane - 1) * 0.42;
  for (const i of [4, 5]) {
    const p = team[i],
      front = i === 4;
    let x = (front ? 0.85 : 2.08) + bias,
      y = front ? 3.65 : 6.97;
    if (front && (reading || (setting && t < 0.3))) {
      x = 0.29;
      y = 4.26;
    }
    if (back && r.owner === i) {
      const delay = front ? 0.16 : 0.13,
        speed = p.speed;
      if (t > delay) {
        [x, y] = r.target;
        if (r.reach == null) r.reach = Math.hypot(x - p.x, y - p.y) / (speed * (flight.d - delay));
        runTo(p, x, y, speed, dt);
        p.crouch = 0.72 + 0.26 * u;
        p.lean = clamp((x - p.x) * 0.93, -1, 1);
        if (u > 0.52) p.pose = 'dig';
        continue;
      }
    } else if (back) {
      x = front ? (r.owner === 3 ? 0.34 : 1.38) : r.owner === 3 ? 1.48 : 2.38;
      y = front ? 2.81 : r.short ? 5.52 : 6.36;
    }
    runTo(p, x, y, 4.95, dt);
    p.crouch = 0.57;
  }
}
