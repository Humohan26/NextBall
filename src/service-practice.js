// 实战只保留本页最近 100 次发球。每组训练单独记录，退出不改变实战记录。
const matchServes = [];
const serviceTasks = [
  ['定点落区', '把球发进金色方框，按未被接起时的预计落点计分。'],
  ['追发研磨', '让 5 号研磨接第一球，迫使海信行补传。'],
  ['发球破攻', '迫使对手只能打调整攻、送机会球，或直接得分。'],
];
const trainingZones = [
  [-3.25, -7.8],
  [2.6, -4.1],
  [0, -7.85],
  [-1.7, -4.2],
  [3.25, -7.8],
  [-2.6, -4.1],
  [1.5, -7.5],
  [0, -3.9],
  [-1.5, -7.5],
  [3.3, -7.9],
];
const serviceHits = (rows) => rows.filter((r) => r.hit).length;
function serviceMenu() {
  panel(
    '影山飞雄 · 发球专项',
    '<p>每组 10 球。按 W 换发球方式，音驹二传出手后可直接练下一球。</p><div class="lessons">' +
      serviceTasks
        .map(
          ([name, desc], i) =>
            '<button class="lesson" data-do="serviceTask' +
            i +
            '"><i>0' +
            (i + 1) +
            '</i><b>' +
            name +
            '</b><span>' +
            desc +
            '</span><em>›</em></button>',
        )
        .join('') +
      '</div>',
    [
      ['resume', '返回球场'],
      ['matchStats', '实战发球统计'],
    ],
  );
}
function startServicePractice(kind) {
  wake();
  beginServe(false, { kind, rows: [] });
}
function prepareServiceTask(group, old) {
  const { kind, rows } = group;
  if (!old) selectServeType([0, 2, 1][kind]);
  if (kind === 0) serve.zone = trainingZones[rows.length];
  else {
    // 只变接发站位，不动球员能力或判定。研磨和两翼交替前压、退后。
    const [shift, depth] = [
      [0, 0],
      [-0.5, 0.6],
      [0.55, -0.5],
      [-1.3, 1.15],
      [1.2, 0.9],
      [0, -0.9],
      [1.35, -0.5],
      [-1.1, -0.7],
      [0.65, 1.35],
      [-1.35, 1.05],
    ][rows.length];
    opp[4].x += shift;
    opp[4].y += depth;
    for (const i of [3, 5]) {
      opp[i].x = clamp(opp[i].x + shift * 0.64, -4.05, 4.05);
      opp[i].y -= depth * 0.75;
    }
  }
  document.querySelector('.score').hidden = true;
  $('practiceScore').hidden = false;
  $('practiceScore').textContent = serviceTasks[kind][0] + '　' + (rows.length + 1) + ' / 10';
}
function serviceGoal() {
  return ['瞄准金框内的落点', '让 5 号研磨接发球', '逼出调整攻或直接得分'][serve.practice.kind];
}
function markServiceTarget(x, y, k) {
  const z = serve.zone;
  if (z) {
    const a = x + (4.5 + z[0] - 0.91) * k,
      b = y + (9 + z[1] - 0.91) * k;
    box(a, b, 1.82 * k, 1.82 * k, '#ffdf464f');
    c.save();
    c.lineWidth = 3;
    c.strokeStyle = yellow;
    c.strokeRect(a, b, 1.82 * k, 1.82 * k);
    c.restore();
  } else if (serve.practice.kind === 1) {
    ring(x + (4.5 + opp[4].x) * k, y + (9 + opp[4].y) * k, 19, 21, yellow, 3);
  }
}
function serviceProgress() {
  const { rows, kind } = serve.practice;
  box(28, 127, 270, 109, '#081931f2', 14);
  txt(serviceTasks[kind][0], 48, 155, 18, mint, 'left');
  txt('达成 ' + serviceHits(rows) + ' 球', 278, 155, 18, 'white', 'right');
  for (let i = 0; i < 10; i++)
    box(
      48 + i * 23.3,
      179,
      19,
      8,
      rows[i] ? (rows[i].hit ? mint : red) : i === rows.length ? yellow : '#38536c',
      4,
    );
  txt(
    ['金框为目标落区', '金圈标出 5 号研磨', '瞄准两人之间的空当'][kind],
    48,
    211,
    16,
    '#d5e7f9',
    'left',
  );
}
// 接发发生时记录一次。直接得分与破攻分开统计，第三组目标允许两者。
function recordService(r) {
  const s = serve;
  if (s.record) return;
  const { result, practice, landing, zone } = s;
  const ace = result === 'ace',
    valid = ace || result === 'pass';
  const row = {
    style: serveStyle(),
    result,
    valid,
    ace,
    offset: s.offset,
    timing: s.timing,
    x: landing[0],
    y: landing[1],
    drift: s.drift,
    receiver: r ? rivalsShort[r.first] : '',
    grade: r ? passGrade(r.quality) : '',
    backup: !!r && r.passer !== awaySix.setter,
    restricted: !!r?.pressure.restricted,
    quick: !!r?.pressure.quick,
    free: !!r?.pressure.free,
    reason: r?.pressure.reason || { out: '发球出界', net: '发球下网', ace: '发球直接得分' }[result],
  };
  s.record = row;
  if (practice) {
    row.hit =
      practice.kind === 0
        ? valid && Math.abs(row.x - zone[0]) <= 0.91 && Math.abs(row.y - zone[1]) <= 0.91
        : practice.kind === 1
          ? row.backup
          : row.ace || row.restricted;
    practice.rows.push(row);
  } else {
    matchServes.push(row);
    if (matchServes.length > 100) matchServes.shift();
  }
}
function reviewService() {
  flight = null;
  trail = [];
  fx = [];
  flash = shake = focusLevel = 0;
  phaseTo('serviceReview');
}
function nextServiceTask() {
  const group = serve.practice;
  if (group.rows.length === 10) return serviceReport();
  beginServe(true, group);
}
function serviceAdvice(row) {
  if (row.result === 'net') return '松手太早，等白圈收进金色区间。';
  if (row.result === 'out')
    return row.timing === '出手偏晚'
      ? '提前松手，别等金圈消失。'
      : '瞄准点向场内收一点，给边线留余量。';
  if (row.hit)
    return row.backup
      ? row.quick
        ? '海赶到了传球点，副攻仍能打快攻。'
        : '海被迫补传，中路快攻受到限制。'
      : '达成目标！试试用另一种发球方式。';
  if (serve.zone) {
    const dx = serve.zone[0] - row.x,
      dy = serve.zone[1] - row.y;
    return (
      '预计落点偏离金框，试着' +
      (Math.abs(dx) > Math.abs(dy)
        ? dx < 0
          ? '往左移。'
          : '往右移。'
        : dy < 0
          ? '发深一些。'
          : '发短一些。')
    );
  }
  return serve.practice.kind === 1
    ? '瞄准 5 号身后约一米，避开两侧队友。'
    : '试试强发压深区，或用跳飘球找接缝。';
}
function serviceReviewUI() {
  const { record: r, practice: g } = serve;
  const done = g.rows.length === 10;
  info(
    'SERVE   /   ' + r.style + '   ·   ' + r.timing,
    (r.hit ? '达成目标' : '未达成') + ' · ' + (counter?.name || r.reason),
    serviceAdvice(r),
    btn('F', '换组', '发球专项', 'training') +
      (done ? '' : btn('B', '本组数据', '发球统计', 'training')) +
      btn(
        ' ',
        done ? '查看训练报告' : '下一球  ›',
        done ? '10 球完成' : '保留发球方式',
        'gold single',
      ),
  );
}
function offsetText(r) {
  return r.offset === 0 ? '正中' : (r.offset < 0 ? '早 ' : '晚 ') + Math.abs(r.offset) + ' ms';
}
function serviceReviewHud() {
  const { record: r, practice: g } = serve;
  box(28, 24, 294, 182, '#081931f5', 14);
  txt('发球专项   /   ' + serviceTasks[g.kind][0], 48, 53, 18, mint, 'left');
  txt(r.receiver ? r.receiver + ' · ' + r.grade : r.reason, 48, 94, 24, 'white', 'left');
  txt(r.receiver ? r.reason : r.timing, 48, 136, 17, yellow, 'left');
  txt(
    offsetText(r) +
      (r.drift && r.result !== 'net'
        ? '   /   ' + (r.drift > 0 ? '右' : '左') + '飘 ' + Math.abs(r.drift).toFixed(2) + ' m'
        : ''),
    48,
    175,
    17,
    '#cfe3fa',
    'left',
  );
  const x = 1198,
    y = 100,
    k = 22;
  box(x - 16, y - 62, 230, 315, '#07182df5', 16);
  txt('预计落点', x, y - 31, 18, mint, 'left');
  txt('达成 ' + serviceHits(g.rows) + ' / ' + g.rows.length, x + 198, y - 31, 17, 'white', 'right');
  box(x, y, 198, 198, '#234961');
  for (let i = 0; i <= 3; i++) {
    line(x, y + i * 66, x + 198, y + i * 66, '#c8faff88', i === 3 ? 4 : 1.5);
    line(x + i * 66, y, x + i * 66, y + 198, '#c8faff88', 1.5);
  }
  if (serve.zone) markServiceTarget(x, y, k);
  // 复盘显示过网后的实线球路和第一触之后的虚线延长线。
  if (r.result !== 'net') {
    const at = (f) => [
      x + 99 + k * (lerp(-0.55, serve.straightX, f) + floatOffset(f)),
      y + k * (9 + lerp(8.53, r.y, f)),
    ];
    c.save();
    c.beginPath();
    c.rect(x, y, 198, 198);
    c.clip();
    for (let j = 1; j <= 40; j++) {
      const a = lerp(serve.cross, 1, (j - 1) / 40),
        b = lerp(serve.cross, 1, j / 40);
      if (b <= serve.fraction || j % 2) line(...at(a), ...at(b), '#c0fbffae', 2);
    }
    if (r.receiver) oval(...at(serve.fraction), 4, 4.5, yellow, ink, 1);
    c.restore();
  }
  const ax = x + 99 + serve.target[0] * k,
    ay = y + 198 + serve.target[1] * k;
  ring(ax, ay, 9, 10, mint, 3);
  const px = x + 99 + clamp(r.result === 'net' ? ball[0] : r.x, -4.9, 4.9) * k,
    py = y + 198 + clamp(r.result === 'net' ? 0 : r.y, -9.4, 0) * k;
  line(ax, ay, px, py, '#ffffff88', 2);
  oval(px, py, 6, 7, r.valid ? 'white' : red, ink, 1);
  txt(
    '青圈瞄准   /   ' +
      (r.receiver
        ? '黄点触球'
        : r.valid
          ? '白点落区'
          : r.result === 'net'
            ? '红点触网'
            : '红点出界'),
    x + 99,
    y + 226,
    15,
    'white',
  );
  box(466, 546, 508, 85, '#07182df0', 16);
  txt(r.hit ? '达成目标' : '未达成', 720, 573, 23, r.hit ? mint : yellow);
  for (let i = 0; i < 10; i++)
    box(521 + i * 40.5, 602, 34, 8, g.rows[i] ? (g.rows[i].hit ? mint : red) : '#38536c', 4);
}

// 只在打开报告时汇总，不在渲染帧里累加。
function serviceReport(match = false) {
  const group = !match && serve?.practice;
  const rows = group ? group.rows : matchServes;
  const n = rows.length,
    done = group && n === 10 && phase === 'serviceReview';
  const count = (key, list = rows) => list.filter((row) => row[key]).length;
  const heading = group
    ? serviceTasks[group.kind][0] + ' · ' + (done ? '训练报告' : '本组数据')
    : '实战发球统计';
  const actions = done
    ? [
        ['serveAgain', '再练一组'],
        ['serviceMenu', '换组'],
        ['home', '回到首页'],
      ]
    : [
        ['resume', '返回球场'],
        ['serviceMenu', '发球专项'],
      ];
  if (!n)
    return panel(
      heading,
      '<p>' +
        (group
          ? '完成第一球后，在这里查看你的击球时机、接发人和破攻效果。'
          : '按 R 开始实战发球。这里只记录本页最近 100 次实战发球，训练单独计数。') +
        '</p>',
      actions,
    );
  const metrics = [
    [group ? '目标达成' : '发球总数', group ? serviceHits(rows) + ' / ' + n : n],
    ['界内率', Math.round((100 * count('valid')) / n) + '%'],
    ['直接得分', count('ace')],
    ['破攻', count('restricted')],
    ['海补传', count('backup')],
    ['机会球', count('free')],
  ];
  const format = (items) =>
    '<div>' + items.map((s) => '<span>' + s + '</span>').join('') + '</div>';
  const table = serveStyles
    .map((style) => {
      const list = rows.filter((r) => r.style === style);
      return format([
        style,
        list.length,
        list.length - count('valid', list),
        count('ace', list),
        count('restricted', list),
        count('quick', list),
      ]);
    })
    .join('');
  const points = rows
    .filter((r) => r.valid)
    .map(
      (r) =>
        '<circle cx="' +
        (100 + 20 * r.x) +
        '" cy="' +
        (190 + 20 * r.y) +
        '" r="5" stroke="#0a1c30" fill="' +
        (r.ace ? '#ffda5e' : r.restricted ? '#54f3d8' : '#d1deed') +
        '"/>',
    )
    .join('');
  const log = rows
    .map((r, i) =>
      format([
        String(i + 1).padStart(2, '0'),
        r.style,
        offsetText(r),
        r.receiver ? r.receiver + ' · ' + r.grade : '—',
        r.reason,
      ]),
    )
    .reverse()
    .join('');
  const offset = Math.round(rows.reduce((sum, r) => sum + r.offset, 0) / n);
  const nets = rows.filter((r) => r.result === 'net').length;
  const advice =
    nets && nets >= n - count('valid') - nets
      ? '有 ' + nets + ' 球下网。等金圈亮起后再松手，跳飘球的金圈更早。'
      : Math.abs(offset) > 60
        ? '平均' +
          (offset < 0 ? '早' : '晚') +
          '了 ' +
          Math.abs(offset) +
          ' 毫秒，试着' +
          (offset < 0 ? '晚' : '早') +
          '一点松手。'
        : count('valid') < n
          ? '有球出界，压底角时给边线多留一点余量。'
          : '试试瞄准接缝，比较不同发球方式的破攻次数。';
  panel(
    heading,
    '<section class="service-report"><div class="metrics">' +
      metrics.map(([k, v]) => '<div>' + k + '<b>' + v + '</b></div>').join('') +
      '</div>' +
      '<div class="serve-analysis"><svg viewBox="0 0 200 200" aria-label="界内预计落点，底线上、球网下"><path d="M10 10H190V190H10Z" fill="#21415a" stroke="#a0bac9" stroke-width="2"/><path d="M10 130H190 M70 10V190 M130 10V190" stroke="#7696aa" stroke-dasharray="5 4"/><path d="M10 190H190" stroke="white" stroke-width="4"/>' +
      points +
      '</svg>' +
      '<div><div class="serve-table">' +
      format(['发球方式', '总数', '失误', '直接得分', '破攻', '快攻可用']) +
      table +
      '</div><p>界内预计落点　<span>● 直接得分</span>　<b>● 破攻</b>　● 其他</p><p>' +
      advice +
      '</p></div></div>' +
      '<div class="serve-log">' +
      log +
      '</div><small>破攻指对方仅剩调整攻或送机会球。直接得分另计。' +
      (group ? '本组独立统计。' : '本页保留最近 100 次实战发球。') +
      '</small></section>',
    actions,
  );
}
