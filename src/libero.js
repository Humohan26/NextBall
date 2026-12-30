// 西谷的脚下坐标、鱼跃方向和球的落点均以场地米数计。
const held = new Set();
// 按住的键跨阶段保留。传球和扣球仍只响应第一次按下，不依赖系统重复事件。
const physicalKeys = new Set();
function syncMovement() {
  if (!guarding() || stopped) return;
  for (const k of physicalKeys) held.add(k);
  if (physicalKeys.size) guard.dest = null;
}
const guarding = () =>
  receivingServe() ||
  ['read', 'dig', 'counterPass', 'counterSet', 'counterHit', 'counterDig'].includes(phase);
const targetNow = () =>
  phase === 'oppFlight'
    ? incomingServe.marker
    : ['read', 'dig'].includes(phase)
      ? land
      : ['counterHit', 'counterDig'].includes(phase)
        ? counter.target
        : null;
const guard = { vx: 0, vy: 0, dest: null, queued: null, dive: null, stride: 0 };
let setterSlot = 4,
  receiveSlot = 3;
function releaseKeys() {
  for (const k of held) $('key' + k)?.classList.remove('down');
  held.clear();
  guard.dest = null;
  guard.queued = null;
  guard.vx = guard.vy = 0;
}
function resetGuard() {
  releaseKeys();
  guard.dive = null;
  guard.stride = 0;
  setterSlot = homeSix.setter;
  receiveSlot = 3;
}
function steering() {
  const x = Number(held.has('D')) - Number(held.has('A')),
    y = Number(held.has('S')) - Number(held.has('W'));
  const d = Math.hypot(x, y);
  if (d) return [x / d, y / d, Infinity];
  if (guard.dest) {
    const p = team[3],
      dx = guard.dest[0] - p.x,
      dy = guard.dest[1] - p.y,
      m = Math.hypot(dx, dy);
    if (m > 0.05) return [dx / m, dy / m, m];
    guard.dest = null;
  }
  return [0, 0, 0];
}
const running = () => held.size > 0 || !!guard.dest || Math.hypot(guard.vx, guard.vy) > 0.5;
const assistedReach = () => team[3].reach;
const courtLimit = { side: 5.95, front: 0.46, back: 9.68 };
function chasePoint(x, y) {
  return [clamp(x, -courtLimit.side, courtLimit.side), clamp(y, courtLimit.front, courtLimit.back)];
}
function leadOwner(a) {
  const [x, y] = a;
  const cost = (i) => Math.hypot(team[i].x - x, team[i].y - y);
  const backup = cost(4) + (y > 5.5 ? 0.95 : 0) < cost(5) + (y <= 5.5 ? 0.9 : 0) ? 4 : 5;
  return x < -0.48 || (x < 0.24 && cost(3) < cost(backup) + 0.55) ? 3 : backup;
}
function activeOwner() {
  if (phase === 'oppFlight') return incomingServe.owner;
  if (phase === 'counterHit') return counter.predictedOwner;
  if (phase === 'counterDig') return counter.owner;
  return 3;
}
// 降速只施加在比赛时钟。接近触球时恢复正常速度，机会球不减速。
function playRate(u, moving = running()) {
  return 1 - (1 - baseRate(u, moving)) * tempoFactor();
}
function baseRate(u, moving) {
  if (phase === 'oppFlight' && incomingServe.owner === 3 && !incomingServe.fault)
    return lerp(incomingServe.style === 1 ? 0.76 : 0.81, 1, clamp((u - 0.68) / 0.32));
  if (phase === 'dig') return 0.88;
  if (!counter || counter.id === 'free') return 1;
  if (phase === 'counterSet') return 1 - 0.15 * clamp((u - 0.46) * 3);
  if (phase !== 'counterHit' && phase !== 'counterDig') return 1;
  if (activeOwner() !== 3) return 0.94;
  const tough = counter.short || counter.pace < 0.7;
  if (phase === 'counterHit') return lerp(tough ? 0.43 : 0.54, moving ? 0.71 : 0.56, u);
  const start = tough ? 0.4 : 0.52,
    cruise = moving || guard.dive ? 0.7 : tough ? 0.53 : 0.63;
  return lerp(lerp(start, cruise, clamp(u / 0.24)), 1, clamp((u - 0.71) / 0.29));
}
function secondsLeft() {
  if (phase === 'read') return Math.max(0, 0.85 - t) + digTime() / (1 - 0.12 * tempoFactor());
  if (!flight || !targetNow()) return Infinity;
  const u = clamp(t / flight.d);
  let seconds = 0;
  for (let i = 0; i < 8; i++) seconds += 1 / playRate(u + ((1 - u) * (i + 0.5)) / 8);
  return (
    ((flight.d - t) * seconds) / 8 +
    (phase === 'counterHit' ? counter.pace / (1 - 0.3 * tempoFactor()) : 0)
  );
}
// 只微调已经朝向落点的输入，方向相反、无输入和指定鼠标目标都不接管。
function guide(x, y, dist) {
  const a = targetNow(),
    p = team[3];
  if (!a || activeOwner() !== 3 || dist !== Infinity) return [x, y, dist];
  const dx = a[0] - p.x,
    dy = a[1] - p.y,
    m = Math.hypot(dx, dy);
  if (m < 0.025) return [0, 0, 0];
  const dot = x * dx + y * dy;
  if (dot < m * 0.72) return [x, y, dist];
  // 仅在朝接球点跑时减速，反向和横向操作立即解除。
  if (m < 0.17) return [0, 0, 0];
  const limit = (tuningNow().angle * PI) / 180;
  const theta = clamp(Math.atan2(x * dy - y * dx, dot), -limit, limit);
  const cs = Math.cos(theta),
    sn = Math.sin(theta);
  return [x * cs - y * sn, x * sn + y * cs, Math.max(0.001, m - 0.14)];
}
function dive() {
  if (!guarding() || guard.dive || guard.queued || stopped) return;
  const left = secondsLeft();
  // 给提前按下的空格最多 200ms 蓄力，仍可调整方向。太早出手仍会扑空。
  const window = tuningNow().buffer;
  if (left > 0.43 && left <= 0.47 + window) {
    guard.queued = { wait: Math.min(window, left - 0.43), dir: steering() };
    ui();
    return;
  }
  beginDive();
}
function beginDive(saved) {
  let [x, y, dist] = steering();
  if (!dist && saved?.[2]) [x, y, dist] = saved;
  const a = targetNow(),
    p = team[3],
    dx = a ? a[0] - p.x : 0,
    dy = a ? a[1] - p.y : -1,
    m = Math.hypot(dx, dy);
  if (!x && !y) {
    x = m > 0.1 ? dx / m : 0;
    y = m > 0.1 ? dy / m : -1;
  } else [x, y] = guide(x, y, dist);
  const extended = !!a && m > 2.78 && x * dx + y * dy > m * 0.92;
  const scale = a ? clamp(m / 2.42, 0.52, 1) : 1;
  guard.dive = {
    x,
    y,
    age: 0,
    scale,
    extended,
    side: Math.abs(x) > 0.68,
    recovery: (extended ? 1.15 : 0.92) + (p.lib ? 0 : 0.11),
  };
  guard.dest = null;
  guard.queued = null;
  guard.vx = guard.vy = 0;
  sound(185, 0.15, 'triangle', 64, 0.11);
  ui();
}
const diveState = () =>
  guard.queued
    ? '压低重心'
    : !guard.dive
      ? '鱼跃扑救'
      : guard.dive.age < 0.32
        ? guard.dive.extended
          ? '单手飞扑'
          : guard.dive.side
            ? '侧扑中'
            : '飞扑中'
        : guard.dive.age < 0.55
          ? '滑行中'
          : guard.dive.age < 0.69
            ? '撑地中'
            : '起身中';
function platform() {
  const d = guard.dive,
    p = team[3];
  if (!d) return [p.x, p.y, assistedReach()];
  const ext = clamp(d.age / 0.21) * clamp((0.78 - d.age) / 0.22);
  const arm = (p.lib ? 1 : 0.86) * (d.extended ? 1.31 : 0.95) * ext * d.scale;
  return [
    p.x + d.x * arm,
    p.y + d.y * arm,
    d.age < 0.08 ? 0.68 : d.age <= 0.6 ? 0.85 : d.age < d.recovery - 0.09 ? 0 : 0.6,
  ];
}
function passQuality(a) {
  const [x, y, radius] = platform();
  return gradePass({
    distance: Math.hypot(x - a[0], y - a[1]),
    radius,
    speed: Math.hypot(guard.vx, guard.vy),
    dive: guard.dive,
    outside: phase === 'counterDig' && counter.outside,
    limits: tuningNow(),
  });
}
function saveMove(a) {
  if (guard.dive)
    return guard.dive.extended ? '单手救起' : guard.dive.side ? '侧扑救起' : '鱼跃救起';
  const p = team[3],
    dx = a[0] - p.x,
    dy = a[1] - p.y;
  if (dy < -0.66) return '单膝垫起';
  if (dy > 0.66) return '后撤垫起';
  return Math.abs(dx) > 0.75 ? '跨步侧垫' : '垫起';
}
function stepGuard(dt) {
  const p = team[3],
    g = guard;
  if (g.queued && (g.queued.wait -= dt) <= 0) beginDive(g.queued.dir);
  const d = g.dive;
  if (d) {
    // 先蹬地加速，随后减速滑行。按累计位移积分，避免帧率改变扑救距离。
    const slide = (t) => (p.lib ? 1.55 : 1.39) * (1 - (1 - clamp(t / 0.55)) ** 2);
    const delta = (slide(d.age + dt) - slide(d.age)) * d.scale;
    p.x += d.x * delta;
    p.y += d.y * delta;
    d.age += dt;
    p.dive = clamp(d.age / 0.25) * clamp((d.recovery - d.age) / 0.31);
    p.lean = d.x;
    p.plunge = d.y;
    p.crouch = 1;
    p.pose = 'dig';
    if (d.age >= d.recovery) {
      g.dive = null;
      p.dive = 0;
      if (guarding()) ui();
    } else if (guarding()) {
      const label = $('actions').querySelector('.gold span');
      if (label) label.firstChild.nodeValue = diveState();
    }
  } else {
    const [x, y, dist] = guide(...steering());
    const speed = Math.min(p.speed, Math.sqrt(44 * dist), dist / Math.max(dt, 0.001));
    const dx = x * speed - g.vx,
      dy = y * speed - g.vy;
    const f = Math.min(1, ((dist ? 32 : tuningNow().brake) * dt) / (Math.hypot(dx, dy) || 1));
    g.vx += dx * f;
    g.vy += dy * f;
    const v = Math.hypot(g.vx, g.vy);
    if (dist && dist <= v * dt && g.dest && !held.size) {
      [p.x, p.y] = g.dest;
      g.dest = null;
      g.vx = g.vy = 0;
    } else {
      p.x += g.vx * dt;
      p.y += g.vy * dt;
    }
    g.stride += v * dt * 4.8;
    p.step = (Math.sin(g.stride) * v) / 5.55;
    p.crouch = 0.72 - (0.24 * v) / 5.55 - 0.08 * Math.abs(p.step);
    p.lean = g.vx * 0.077;
    p.depth = g.vy / 5.55;
    const a = targetNow();
    if (g.queued) p.crouch = 1;
    if (a && ['dig', 'counterDig', 'oppFlight'].includes(phase) && t / flight.d > 0.58) {
      const ready =
        clamp((t / flight.d - 0.58) * 3.8) * clamp(2 - Math.hypot(p.x - a[0], p.y - a[1]));
      if (ready > 0.1) {
        p.pose = 'dig';
        p.kneel = clamp((p.y - a[1] - 0.46) * 3) * ready;
        p.backstep = clamp((a[1] - p.y - 0.46) * 3) * ready;
        p.lunge = clamp((Math.hypot(a[0] - p.x, a[1] - p.y) - 0.73) * 2.4) * ready;
        p.crouch = lerp(p.crouch, 0.98, ready);
        p.lean = lerp(p.lean, clamp((a[0] - p.x) * 1.2, -1, 1), ready);
      }
    }
  }
  [p.x, p.y] = chasePoint(p.x, p.y);
}
function receiveBall(slot, grade, label) {
  if (slot === 3 && guard.dive?.extended) grade = 1;
  receiveSlot = slot;
  setterSlot = slot === homeSix.setter ? 1 : homeSix.setter;
  pass = grade;
  const who = homeShort[slot],
    verb = slot === 3 ? saveMove(land) : '补位接起';
  const text = who + verb + label + '，' + ['', '一传离网', '半到位', '一传到位'][pass] + '。';
  if (counter) counter.defense = { kind: 'dig', slot, text, dive: slot === 3 && !!guard.dive };
  rallyLog.push({ kind: 'receive', text, tone: pass === 1 ? 'warn' : 'good' });
  if (drill) {
    if (drill.kind !== 5) {
      recordDrill(slot, grade, who + verb);
      return;
    }
    drill.pending = { slot, grade, verb: who + verb, dive: slot === 3 && !!guard.dive };
  }
  setUp();
}
function missDig(label, slot) {
  const d = guard.dive;
  const p = team[3],
    dx = land[0] - p.x,
    dy = land[1] - p.y;
  const gap = Math.hypot(dx, dy),
    direction = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? '向左' : '向右') : dy < 0 ? '向前' : '向后';
  const advice = gap < 2.9 ? '差一步，可试空格扑救' : '提前' + direction + '跑动';
  const reason = counter?.outside
    ? '拦网触手出界，起跑后再扑向新圈'
    : slot !== 3
      ? homeShort[slot] + '补位慢了一步'
      : !d
        ? homeShort[3] + '没赶到，' + advice
        : d.age > 0.6
          ? homeShort[3] + '扑早了，还没能起身'
          : d.age < 0.1
            ? homeShort[3] + '起扑太晚'
            : d.x * dx + d.y * dy < 0
              ? homeShort[3] + '扑过了，试着晚一点起扑'
              : '球从手边滑过，先' + direction + '跑一步';
  why = label + '，' + reason + '。';
  if (counter) counter.defense = { kind: 'kill', text: why };
  if (drill) {
    recordDrill(slot, 0, reason);
    return;
  }
  if (phase === 'oppFlight') {
    const s = incomingServe;
    fly(s.end, s.duration * (1 - s.fraction), s.arc * (1 - s.fraction) ** 2);
  } else fly([ball[0], ball[1] + 0.2, 0], 0.19, 0);
  phaseTo('miss');
}
