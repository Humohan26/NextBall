// 轮转位置按 1..6 排列。轮一次，原 2 号位变为 1 号位。战术槽位只负责移动和分工。
const lineups = {
  home: {
    order: [9, 10, 3, 1, 11, 5],
    libero: 4,
    players: {
      1: ['泽村', '泽村大地', '接应', 5.34, 1.13],
      3: ['东峰', '东峰旭', '主攻', 5.06, 1.04],
      4: ['西谷', '西谷夕', '自由人', 5.55, 1.2],
      5: ['田中', '田中龙之介', '主攻', 5.25, 1.08],
      9: ['影山', '影山飞雄', '二传', 5.12, 1.02],
      10: ['日向', '日向翔阳', '副攻', 5.52, 0.98],
      11: ['月岛', '月岛萤', '副攻', 4.86, 1.06],
    },
  },
  away: {
    order: [6, 1, 2, 4, 11, 5],
    libero: 3,
    players: {
      1: ['黑尾', '黑尾铁朗', '副攻', 4.89, 0.88],
      2: ['海', '海信行', '接应', 5.52, 0.94],
      3: ['夜久', '夜久卫辅', '自由人', 5.95, 0.97],
      4: ['山本', '山本猛虎', '主攻', 5.31, 0.86],
      5: ['研磨', '孤爪研磨', '二传', 5.05, 0.86],
      6: ['福永', '福永招平', '主攻', 5.45, 0.86],
      11: ['列夫', '灰羽列夫', '副攻', 4.66, 0.91],
    },
  },
};
function rotation(side, round, serving) {
  const { order, players, libero } = lineups[side];
  if (!Number.isInteger(round) || round < 1 || round > 6) throw RangeError('轮次应为 1 至 6');
  let bench = libero;
  const positions = order.map((_, i) => {
    const pos = i + 1,
      front = pos >= 2 && pos <= 4;
    let n = order[(i + round - 1) % 6];
    if (!front && players[n][2] === '副攻' && !(pos === 1 && serving)) {
      bench = n;
      n = libero;
    }
    const [short, name, role, speed, reach] = players[n];
    return { pos, front, n, short, name, role, speed, reach, lib: n === libero };
  });
  const find = (front, ...roles) =>
    positions.find((p) => p.front === front && roles.includes(p.role));
  const outside = find(false, '主攻'),
    middle = find(false, '自由人', '副攻');
  const guardLeft = side === 'home' && middle.lib;
  const slots = [
    find(true, '主攻'),
    find(true, '副攻'),
    find(true, '二传', '接应'),
    guardLeft ? middle : outside,
    find(false, '二传', '接应'),
    guardLeft ? outside : middle,
  ];
  return {
    side,
    round,
    serving,
    bench,
    positions,
    slots,
    server: serving ? slots.indexOf(positions[0]) : -1,
    setter: slots.findIndex((p) => p.role === '二传'),
  };
}
const selection = { home: 1, away: 0, mode: 'serve' }; // 0 表示接发开局在福永、研磨间抽取
let homeSix, awaySix, near, far, homeShort, rivalsShort, routes, routeProfiles;
const homeBase = [
  [-3.3, 2.25],
  [0, 1.65],
  [3.32, 2.2],
  [-2.1, 5.85],
  [0.95, 3.8],
  [1.94, 7.96],
];
const awayBase = [
  [-3, -1.3],
  [0, -1.1],
  [3, -1.4],
  [-3.8, -6],
  [0, -7.6],
  [3, -6.2],
];
const homeLabel = (i) => homeSix.slots[i].n + ' 号 ' + homeSix.slots[i].name;
const attackerSlot = (i) => [0, 1, homeSix.setter === 2 ? 4 : 2, 5][i];
const rearAttack = (i) => !homeSix.slots[attackerSlot(i)].front;
const isTempo = (i) => homeSix.slots[attackerSlot(i)].n === 10;
const routeX = (i) => [-3.12, 0, 3.12, 1.05][i];
const routeY = (i) => (rearAttack(i) ? 3.42 : 1.08);
const routePoint = (i) => [routeX(i), routeY(i), 3.23];
const routeProfile = (i) => routeProfiles[i] || routeProfiles[0];
const homeServer = () => homeSix.slots[homeSix.server];
function arrange(mode, homeRound = selection.home, awayRound = selection.away || 1) {
  homeSix = rotation('home', homeRound, mode === 'serve');
  awaySix = rotation('away', awayRound, mode === 'receive');
  near = homeBase.map((xy, i) => [...xy, homeSix.slots[i].n]);
  far = awayBase.map((xy, i) => [...xy, awaySix.slots[i].n]);
  homeShort = homeSix.slots.map((p) => p.short);
  rivalsShort = awaySix.slots.map((p) => p.short);
  routes = [
    '四号位',
    isTempo(1) ? '前排负节奏' : '三号位快攻',
    rearAttack(2) ? '右翼后攻' : '二号位',
    isTempo(3) ? '后排负节奏' : '后排强攻',
  ];
  routeProfiles = routes.map((label, i) => ({
    name: homeShort[attackerSlot(i)] + (i === 0 ? '高球' : label),
    focus: [
      '留意' + rivalsShort[5] + '的纵深',
      rivalsShort[1] + '中路拦网',
      '看' + rivalsShort[3] + '是否压上',
      '先看中路，再看两侧底角',
    ][i],
    blockAdjust: [0.02, 0.18, 0.05, -0.1][i],
  }));
}
if (typeof module !== 'undefined' && module.exports) module.exports = { rotation, lineups };
