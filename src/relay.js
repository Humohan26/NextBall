// 第一触的方向、重心和高度决定第二触的位置。只给一位队友第二触，第三触仍由攻手完成。
let relay = null;
function planReceive(protection) {
  const first = team[receiveSlot],
    d = receiveSlot === 3 ? guard.dive : null;
  const dx = clamp(ball[0] - first.x, -1.6, 1.6),
    dy = clamp(ball[1] - first.y, -1.6, 1.6);
  const wide = Math.abs(ball[0]) > 4.5 || ball[1] > 9;
  const stretch = !protection && pass === 1 && (wide || !!d);
  const side = clamp(0.14 * ball[0] + 0.85 * dx, -1.4, 1.4);
  let target, h, duration;
  if (protection) {
    target = [1.55, 3.1, 2.18];
    h = 1.18;
    duration = 0.92;
  } else if (stretch) {
    // 失去平衡时，球会向救球侧漂。高球给追球人留出跑动时间。

    const deep = ball[1] > 5.2;
    const x = clamp(ball[0] * 0.64 + dx * 0.63, -4.85, 4.85);
    target = [
      x,
      deep
        ? clamp(ball[1] - 0.88 + dy * 0.36, 4.7, 8.25)
        : clamp(ball[1] + 0.54 + dy * 0.27, 1.1, 4.65),
      1.82,
    ];
    h = 1.03;
    duration = 1.01;
  } else if (pass === 1) {
    target = [
      clamp(1.3 + side * 1.38, -1, 3.5),
      clamp(3.25 + dy * 0.68 + ball[1] * 0.12, 2.7, 5.6),
      2.1,
    ];
    h = 1.26;
    duration = 1.04;
  } else if (pass === 2) {
    target = [
      1.26 + side * (wide ? 1.28 : 0.61),
      1.79 + clamp(dy * 0.36 + ball[1] * 0.055, -0.3, 0.76) + (wide ? 0.49 : 0),
      2.24,
    ];
    h = 1.38;
    duration = 1.08;
  } else {
    target = [1.03 + side * 0.14, 0.96 + dy * 0.11, 2.37];
    h = 1.5;
    duration = 1.1;
  }
  const distance = (i) => Math.hypot(team[i].x - target[0], team[i].y - target[1]);
  const travel = (i) => distance(i) / (i === homeSix.setter ? 7.6 : 6.7);
  let setter = receiveSlot === homeSix.setter ? 1 : homeSix.setter;
  if (stretch) {
    // 左前救回的短球，前排副攻已经面向来球，影山需要先转身再横穿。
    const frontLeft = target[0] < -1.5 && target[1] < 3.1;
    const cost = (i) =>
      travel(i) + (i === homeSix.setter ? (frontLeft ? 0.15 : 0) : i === 1 && frontLeft ? 0 : 0.09);
    setter = [homeSix.setter, 1, 5]
      .filter((i) => i !== receiveSlot)
      .sort((a, b) => cost(a) - cost(b))[0];
  }
  const backup = setter !== homeSix.setter;
  const chasing = stretch || distance(setter) > 3.45;
  const label = homeShort[setter] + (backup ? '补传' : chasing ? '追球' : '组织');
  duration = Math.max(
    duration,
    travel(setter) + 0.18,
    Math.hypot(ball[0] - target[0], ball[1] - target[1]) / 8.15,
  );
  return { setter, target, duration, h, stretch, chasing, backup, label, wide, first: receiveSlot };
}
function followPass(q, dt, u) {
  const target = phase === 'set' ? ball : flight.b;
  const dist = Math.hypot(target[0] - q.x, target[1] - q.y);
  const speed = setterSlot === homeSix.setter ? 7.6 : 6.7;
  runTo(q, target[0], target[1], speed, dt);
  if (dist > 0.26) {
    q.step = Math.sin(time * 23);
    q.lean = clamp((target[0] - q.x) * 0.48, -0.72, 0.72);
    q.depth = clamp((target[1] - q.y) * 0.6, -1, 1);
    q.crouch = 0.45;
  } else {
    q.pose = 'set';
    q.crouch = relay?.stretch ? 0.72 : 0.08;
    q.jump = relay?.stretch ? 0 : 0.08 * clamp((u - 0.76) * 5);
  }
}
function relayCue(ground) {
  if (!relay || !['receive', 'set'].includes(phase)) return;
  const q = team[setterSlot],
    [x, y] = proj(q.x, q.y);
  if (phase === 'receive') {
    const [tx, ty] = proj(...relay.target.slice(0, 2));
    if (ground && Math.hypot(tx - x, ty - y) > 25) {
      c.setLineDash([6, 7]);
      line(x, y, tx, ty, '#09283eb5', 3);
      c.setLineDash([]);
      floorRing(...relay.target.slice(0, 2), 0.35, '#10304480', sky, 3);
    }
    if (!ground && (relay.chasing || relay.backup))
      tag(clamp(x, 95, W - 95), Math.min(y + 25, H - 23), relay.label, sky);
  }
}
