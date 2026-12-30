// 接发能力跟随球员号码，前排需要转身才能覆盖网前短球。
function receptionSkill(p) {
  const front = p.front;
  const control = { 1: -0.07, 2: 0.065, 3: 0.095, 4: 0, 5: 0, 6: 0.01, 11: -0.16 }[p.n];
  return {
    speed: p.speed + (front ? -0.84 : p.lib ? 0.05 : p.n === 5 ? -0.2 : 0.1),
    delay: front ? (p.role === '副攻' ? 0.3 : 0.27) : p.lib ? 0.15 : p.n === 5 ? 0.16 : 0.18,
    arm: p.lib ? 1 : p.n === 5 ? 0.81 : p.n === 6 ? 0.88 : p.reach,
    control: control - (front && p.role !== '副攻' ? 0.04 : 0),
  };
}

function readReception(end, arc, duration) {
  const { touch, fraction } = interceptPoint(end, arc);
  // 接球者在球落地前触球，因此只结算届时已发生的飘移。
  const bend = floatOffset(fraction);
  touch[0] += bend - (serve.drift || 0) * fraction;
  const adjustment = Math.abs(bend);
  const available = duration * fraction;
  const speed = Math.hypot(ball[0] - end[0], ball[1] - end[1]) / duration;
  const force = clamp((speed - 14) / 8);
  const plans = opp.map((p, i) => {
    const skill = receptionSkill(p);
    const dx = touch[0] - p.x,
      dy = touch[1] - p.y;
    const dist = Math.hypot(dx, dy);
    const retreat = dy < -0.35;
    const pace = (skill.speed + (prefs.ai - 1) * 0.22) * (retreat ? 0.84 : 1);
    const turn =
      i < 3 ? 0.065 + 0.12 * clamp(Math.abs(dx) / 1.4) : 0.05 + 0.07 * force * clamp(-dy - 0.6);
    const reaction = skill.delay + (retreat ? turn : 0) + force * 0.043 + adjustment * 0.27;
    // 高速深球转身追到底线需先制动，减去这段反应时间后再判断触球。
    const capacity = skill.arm + pace * Math.max(0, available - reaction);
    const cost = dist / capacity;
    // 前排优先备攻，只在身后短区补位。两人都能赶上时优先让后排主接。
    const eligible = i >= 3 || touch[1] >= -3.5;
    const rank = eligible ? cost + (i < 3 ? 0.12 : 0) + (cost > 1 ? 2 : 0) : Infinity;
    return {
      from: [p.x, p.y],
      dist,
      pace,
      reaction,
      arm: skill.arm,
      capacity,
      cost,
      rank,
      dx,
      dy,
      retreat,
    };
  });
  const [idx, other] = [0, 1, 2, 3, 4, 5].sort((a, b) => plans[a].rank - plans[b].rank);
  const best = plans[idx],
    next = plans[other];
  const seam = next.cost <= 1 && next.rank - best.rank < 0.16 && best.dx * next.dx < 0;
  // 接缝的短暂停顿同时作用于两名接发人，追球动画也使用同一反应时间。
  if (seam)
    for (const i of [idx, other]) {
      const p = plans[i];
      p.reaction += 0.045;
      p.capacity = p.arm + p.pace * Math.max(0, available - p.reaction);
      p.cost = p.dist / p.capacity;
    }
  const lead = seam && best.cost > 1 && next.cost <= 1 ? other : idx;
  const p = plans[lead];
  const settle = available - p.reaction - Math.max(0, p.dist - 0.32) / p.pace;
  const rushed = clamp((0.23 - settle) / 0.28);
  const lateral = clamp(Math.abs(p.dx) / 2.6);
  const body = clamp(1 - Math.abs(p.dx) / 0.55) * clamp(1 - Math.abs(p.dy) / 1.4);
  const quality = clamp(
    0.99 +
      receptionSkill(opp[lead]).control -
      0.39 * p.cost -
      (0.1 + 0.09 * force) * rushed -
      0.085 * lateral -
      (p.retreat ? 0.075 : 0) -
      (seam ? 0.09 : 0) -
      force * (0.18 + 0.15 * body) -
      adjustment * (0.31 + (seam ? 0.16 : 0)) -
      0.065 * serve.clean,
  );
  const action =
    p.cost > 0.85
      ? '飞扑'
      : adjustment > 0.16 && !seam
        ? '追飘调整'
        : seam
          ? '接缝抢球'
          : body > 0.38 && force > 0.45
            ? '追身接球'
            : p.retreat
              ? '后撤接球'
              : rushed > 0.44
                ? '仓促接球'
                : Math.abs(p.dx) > 1
                  ? '横移接球'
                  : '稳住一传';
  return {
    plans,
    idx: lead,
    dist: p.dist,
    saveRadius: p.capacity,
    touch,
    fraction,
    settle,
    quality,
    action,
    seam,
  };
}

// 接应前排打右翼高球，后排从三米线后起跳。
const rightHigh = {
  id: 'rightHigh',
  attacker: 2,
  lane: 2,
  contact: [3.15, -1.09, 3.08],
  set: 1.18,
  arc: 0.47,
  pace: 0.9,
  zones: [
    [-3.3, 6.65],
    [0.3, 5.2],
    [3.1, 6.2],
  ],
};
const attackPrep = [
  [-3.84, -2.91],
  [-0.95, -1.7],
  [2.94, -2.62],
  [1.32, -5.44],
  [0.18, -4.16],
  [3.48, -5.62],
];
const prepSpeed = (i) => (i === 3 ? 6.45 : 5.4);

// 只用接发时已经发生的移动和预计的一传飞行时间判断。未选择具体进攻路线。
function planServeOffense(r, passTime) {
  const { first, passer, quality: q, setter } = r;
  const backup = passer !== awaySix.setter;
  const recovery = 0.22 + clamp((0.18 - shot.settle) / 0.29) * 0.43 + (opp[first].dive || 0) * 0.28;
  const travel = Math.hypot(opp[passer].x - setter[0], opp[passer].y - setter[1]) / 6.35;
  const spare = passTime - travel;
  function ready(i, margin) {
    const p = opp[i],
      [x, y] = attackPrep[i];
    const recover = first === i ? recovery : 0;
    return Math.hypot(x - p.x, y - p.y) / prepSpeed(i) + recover + margin <= passTime;
  }
  const emergency = q < 0.22;
  const highOnly = q < 0.47 || (backup && q < 0.73);
  const quick =
    !highOnly &&
    setter[1] > -3 &&
    q >= (backup ? 0.78 : 0.62) &&
    spare >= (backup ? 0.43 : 0.21) &&
    ready(1, 0.29);
  const options = [];
  if (!emergency) {
    // 接发换位时，边攻手还可以利用高球的飞行时间完成最后两步助跑。
    if (ready(0, backup ? -0.38 : -0.22)) options.push('wing');
    if (quick) options.push('middle');
    if (!highOnly && !backup && first !== 3 && ready(3, 0.07)) options.push('pipe');
    if (!highOnly && !backup && (opp[passer].front || setter[1] <= -3.15) && spare >= 0.21)
      options.push('kenma');
    const right = 6 - awaySix.setter;
    if (
      !backup &&
      !quick &&
      ready(right, 0.2) &&
      (right === 2 || (!highOnly && first !== right)) &&
      (!highOnly || q >= 0.37 || !options.length)
    )
      options.push('rightHigh');
  }
  if (!options.length) options.push('free');
  const free = options[0] === 'free';
  const pin =
    options.length === 1 ? (options[0] === 'wing' ? -1 : options[0] === 'rightHigh' ? 1 : 0) : 0;
  const restricted = free || highOnly || !!pin;
  const reason = free
    ? '发球破攻 · 只能送机会球'
    : pin
      ? '发球破攻 · ' + homeShort[1] + '提前并拦'
      : highOnly
        ? '发球破攻 · 只剩两翼高球'
        : backup
          ? quick
            ? '海补传 · 仍能打快球'
            : '海补传 · 快攻受限'
          : !quick
            ? rivalsShort[1] + '快攻受限'
            : first === 3
              ? rivalsShort[3] + '接发 · 后攻受限'
              : '音驹仍能打快攻';
  const hint = free
    ? '后排准备接机会球，组织反击。'
    : pin
      ? homeShort[1] + '向' + (pin < 0 ? '左' : '右') + '翼并拦，注意短球和打手变线。'
      : highOnly
        ? '盯住两翼的高球，' + homeShort[3] + '守好左侧。'
        : '观察攻手助跑，' + homeShort[3] + '守好左半场。';
  return {
    options,
    quick,
    recovery,
    spare,
    backup,
    restricted,
    free,
    pin,
    reason,
    hint,
    action: shot.action,
    dive: opp[first].dive,
    lean: opp[first].lean,
  };
}
