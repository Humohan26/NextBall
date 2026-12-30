// 前三组固定喂球，第四、五组随机反击与软拦网，第六组固定触手位置。全部由西谷接第一球。
// 第七组只打一分，使用整分的计分和复盘，避免十球训练截断第二触。
let drill = null, defenseRally = false;
const lessons = [
  ['基础移动', '朝紫色菱形跑，出现金色对勾时松手。'],
  ['前后判断', '看引臂和收腕，分清深球与短球。'],
  ['鱼跃救球', '差两个身位时按空格，注意起扑时机。'],
  ['音驹反击', '读研磨的手，提防吊短、打深和触手变线。'],
  ['原速实战', '保留接球圈和当前操作设置，全程原速。'],
  ['场外接力', '拦网触手后追新圈，站稳或扑救，看谁补传。'],
  ['防反实战', '从音驹扣球开始，接起后组织进攻，打完一分。'],
];
const defenseLesson = 6;
function drillMenu() {
  const rows = lessons
    .map(
      ([name, hint], i) =>
        '<button class="lesson" data-do="lesson' +
        i +
        '"><i>0' +
        (i + 1) +
        '</i><b>' +
        name +
        '</b><span>' +
        hint +
        '</span><em>›</em></button>',
    )
    .join('');
  panel(
    '西谷夕 · 防守专项',
    '<p>前六组每组 10 球，由西谷主防。第七组沿用所选轮次，练完整一分。</p><div class="lessons">' + rows + '</div>',
    [['resume', drill || defenseRally ? '返回本组' : '返回球场']],
  );
}
function stopDrill() {
  drill = null;
  document.querySelector('.score').hidden = false;
  $('practiceScore').hidden = true;
}
function startDrill(kind) {
  wake();
  if (kind === defenseLesson) {
    newGame(0, 'defense');
    startPlay();
    return;
  }
  newGame(0, 'drill', 1, 1);
  drill = { kind, no: 0, results: [], saved: 0, perfect: 0, dives: 0 };
  document.querySelector('.score').hidden = true;
  $('practiceScore').hidden = false;
  serveDrill();
}
function drillFeed(kind, i) {
  if (kind === 5) {
    const outside = [
      [-5.28, 5.32],
      [-2.84, 9.4],
      [-5.43, 3.91],
      [-5.28, 7.32],
      [-3.8, 9.54],
      [-5.51, 2.53],
      [-5.6, 6.35],
      [-1.06, 9.52],
      [-5.68, 3.13],
      [-4.23, 9.55],
    ];
    return { x: -2.82, y: 5.65, route: 'wing', pace: 0.84 - i * 0.032, deflect: outside[i] };
  }
  if (kind >= 3) return null;
  const basic = [
    [-3.74, 5.9],
    [-0.56, 5.8],
    [-2.1, 4],
    [-2.1, 7.85],
    [-3.55, 4.56],
    [-0.58, 7.18],
    [-3.78, 7.56],
    [-0.77, 4.48],
    [-3.93, 5.27],
    [-1.06, 7.95],
  ];
  const depth = [
    [-2.3, 2.65],
    [-2.5, 8],
    [-3.2, 7.88],
    [-1.45, 2.38],
    [-3.13, 2.09],
    [-1.2, 8.2],
    [-3.6, 1.9],
    [-2.13, 7.76],
    [-1.8, 8.35],
    [-2.6, 1.68],
  ];
  const dives = [
    [-2.1, 3.35],
    [-3.54, 7.83],
    [-0.62, 3.84],
    [-3.8, 3.92],
    [-1.32, 8.62],
    [-3.81, 8.31],
    [-2.12, 2.68],
    [-3.65, 2.49],
    [-0.83, 2.36],
    [-2.93, 1.68],
  ];
  const [x, y] = [basic, depth, dives][kind][i];
  const route =
    kind === 0 ? 'free' : y < 3 ? (i % 2 ? 'kenma' : 'middle') : i % 2 ? 'wing' : 'pipe';
  return { x, y, route, pace: kind === 0 ? 1.24 : kind === 1 ? 0.94 : 0.78 };
}
function serveDrill() {
  const d = drill;
  resetPlay();
  d.track = null;
  d.pending = null;
  d.feed = drillFeed(d.kind, d.no);
  d.no++;
  d.note = '';
  const route = d.feed?.route;
  // 同一轮中福永参与后排进攻时，由夜久完成一传。
  const first = route ? 5 : [3, 4, 5][Math.floor(rand() * 3)],
    passer = rivalSetter(first);
  const quality = route ? 0.86 : 0.16 + 0.83 * rand();
  const deep = route === 'kenma' || (!route && (quality < 0.47 || rand() < 0.4));
  const setter = [1.46, deep ? -3.68 : -1.68, 2.31];
  counter = { first, passer, setter, quality, contacts: [first], previous: d.previous };
  ball = [opp[first].x, opp[first].y, 0.76];
  fly(
    setter,
    Math.max(1.05, Math.hypot(opp[passer].x - setter[0], opp[passer].y - setter[1]) / 5.6 + 0.16),
    1.22,
  );
  $('practiceScore').textContent = lessons[d.kind][0] + '　 ' + String(d.no).padStart(2, '0') + ' / 10';
  phaseTo('counterPass');
}
// 从击球到首次有效移动，按真实秒计时。触手改线时重新测量，避免把追旧圈算作跑过头。
function startTracking(changed = false) {
  const a = targetNow(),
    p = team[3];
  drill.track = {
    elapsed: 0,
    first: null,
    correct: false,
    changed,
    over: false,
    entered: false,
    need: Math.hypot(a[0] - p.x, a[1] - p.y) > assistedReach(),
    previous: null,
  };
}
function trackDefense(dt) {
  const m = drill.track;
  if (!m) return;
  const a = targetNow(),
    p = team[3],
    dx = a[0] - p.x,
    dy = a[1] - p.y,
    dist = Math.hypot(dx, dy);
  const [vx, vy] = guard.dive ? [guard.dive.x, guard.dive.y] : steering();
  if (m.first === null && Math.hypot(vx, vy) > 0.1) {
    m.first = m.elapsed;
    m.correct = vx * dx + vy * dy > 0.38 * dist;
  }
  if (dist < 0.57) m.entered = true;
  if (m.entered && dist > 0.87 && m.previous != null && dist > m.previous + 0.001) m.over = true;
  m.elapsed += dt;
  m.previous = dist;
}
function drillStats(d) {
  const mine = d.results.filter((r) => r.main);
  const moves = mine.map((r) => r.track).filter((m) => m?.need && m.first !== null);
  const pct = (a, b) => (b ? Math.round((100 * a) / b) + '%' : '—');
  return [
    [
      '启动均时',
      moves.length
        ? Math.round((1000 * moves.reduce((s, m) => s + m.first, 0)) / moves.length) + ' ms'
        : '—',
    ],
    ['首步正确', pct(moves.filter((m) => m.correct).length, moves.length)],
    ['跑过头', mine.filter((r) => r.track?.over).length + ' 次'],
    ['主防接起', pct(mine.filter((r) => r.slot === 3 && r.grade).length, mine.length)],
    ['主防到位', pct(mine.filter((r) => r.slot === 3 && r.grade === 3).length, mine.length)],
  ];
}
function recordDrill(slot, grade, note, diving = !!guard.dive, relayed = false) {
  const d = drill;
  d.previous = counter.id;
  const mine = slot === 3 && grade > 0;
  if (mine) d.saved++;
  if (mine && grade === 3) d.perfect++;
  if (mine && diving) d.dives++;
  d.note = note + (grade ? ' · ' + ['', '离网', '半到位', '到位'][grade] : '');
  const main = counter.owner === 3,
    track = d.track;
  const detail =
    main && track?.need
      ? (track.first === null
          ? '未启动'
          : Math.round(track.first * 1000) + ' ms' + (track.correct ? '' : ' · 首步偏离')) +
        (track.over ? ' · 跑过头' : '')
      : '';
  d.results.push({
    slot,
    grade,
    track,
    main,
    note: counter.name + '　' + d.note + (detail ? '　' + detail : ''),
    ok: mine,
  });
  if (relayed) {
    flight = null;
    trail = [];
  } else if (grade) {
    pop(0.79);
    fly([0.9, 1.6, 2.1], 1.02, 1.5);
  } else fly([ball[0], ball[1] + 0.17, 0], 0.17, 0);
  sound(mine ? 550 : 177, 0.18);
  phaseTo('drillBreak');
}
function tickDrill(dt) {
  time += dt;
  t += dt;
  focusLevel *= Math.exp(-10 * dt);
  shake = Math.max(0, shake - dt * 20);
  fx = fx.filter((f) => (f.life -= dt) > 0);
  if (flight) moveBall(t / flight.d);
  if (guard.dive) stepGuard(dt);
  else {
    team[3].dive = 0;
    team[3].pose = '';
    team[3].crouch = 0.55;
  }
  if (t < 1.03) return;
  if (drill.no < 10) {
    serveDrill();
    return;
  }
  phaseTo('drillDone');
  drillSummary();
}
function drillSummary() {
  const d = drill;
  const rows = d.results
    .map(
      (r, i) =>
        '<div class="replay-item ' +
        (r.ok ? 'good' : 'bad') +
        '"><span>' +
        String(i + 1).padStart(2, '0') +
        '</span><p>' +
        r.note +
        '</p></div>',
    )
    .join('');
  const cards =
    '<div class="metrics">' +
    drillStats(d)
      .map(([k, v]) => '<div>' + k + '<b>' + v + '</b></div>')
      .join('') +
    '</div>';
  panel(
    lessons[d.kind][0] + ' · 10 球完成',
    '<p>西谷救起 <strong>' +
      d.saved +
      ' / 10</strong>　到位 ' +
      d.perfect +
      '　鱼跃救起 ' +
      d.dives +
      '　失球 ' +
      (10 - d.saved) +
      '</p>' +
      cards +
      '<p>启动与首步只统计需要移动且有输入的球，触手后重新计时。</p><div class="replay">' +
      rows +
      '</div>',
    [
      ['again', '再练一组'],
      ['lessons', '换组训练'],
      ['home', '返回比赛'],
    ],
  );
}
function drillUI() {
  const last = drill.results.at(-1);
  info(
    'TRAINING    /    ' + drill.no + ' 球',
    drill.note,
    phase === 'drillDone' ? '本组已结束。' : last.ok ? '下一球即将开始。' : lessons[drill.kind][1],
    phase === 'drillDone' ? btn(' ', '训练总结', '', 'gold single') : '',
  );
}
