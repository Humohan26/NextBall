const cast = [
  [
    '09',
    '影山飞雄',
    '二传',
    '视线总在对手脚下。每一次传球都像是在和研磨、黑尾同时下棋。',
    '读拦网',
    '看黑尾第一步，决定日向的快攻、东峰的高球或田中的背传。',
  ],
  [
    '10',
    '日向翔阳',
    '副攻 · 快攻 / 后排',
    '看到球就会往前冲。越是紧张的分数，越想用最快的速度把球打穿。',
    '怪人快攻 · 负节奏',
    '到位一传时可以从三米线后快速起跳，压缩黑尾的判断时间。',
  ],
  [
    '3',
    '东峰旭',
    '主攻',
    '被拦过之后仍然会要球。高球给足时间，也给乌野一次重新建立节奏的机会。',
    '王牌高球',
    '离网球容错最高，能把坏球变成可进攻的机会。',
  ],
  [
    '5',
    '田中龙之介',
    '主攻',
    '喊声最大，出手最直接。边线被封住时，他会尝试擦着拦网的手打出去。',
    '直线强攻',
    '从边线进攻时有打手出界机会。',
  ],
  [
    '11',
    '月岛萤',
    '副攻 · 牵制',
    '嘴上说着麻烦，起跳却总在关键位置。一次空跑就可能让黑尾晚半拍。',
    '佯攻牵制',
    '先让他起跳，下一次边攻的拦网会变薄。',
  ],
  [
    '4',
    '西谷夕',
    '自由人',
    '球还没落地就已经扑出去了。被拦回的球只要还有一点高度，他就会去追。',
    '守护神',
    'WASD 跑位，到位自动接球。空格鱼跃，首次被拦回时也可按空格保护。',
  ],
];
const rivals = [
  [
    '音驹',
    '防守与阅读',
    '1 号 黑尾铁朗',
    '“你们的快攻，我已经看过了。”',
    '黑尾会根据最近的分球移动拦网，研磨会继续记录路线。',
  ],
];
function roster(i = 0) {
  const [number, name, role, bio, skill, effect] = cast[i],
    r = rivals[0];
  panel(
    '乌野高中　/　出场名单',
    '<div class="tabs">' +
      cast
        .map(
          ([n, label], j) =>
            '<button data-do="bio' +
            j +
            '" class="' +
            (i === j ? 'picked' : '') +
            '">' +
            n +
            ' ' +
            label +
            '</button>',
        )
        .join('') +
      '</div><div class="profile"><canvas id="face" width="165" height="216"></canvas><div><b>' +
      name +
      '　·　' +
      role +
      '</b><p>' +
      bio +
      '</p><p><strong>' +
      skill +
      '　</strong>' +
      effect +
      '</p></div></div><p><strong>' +
      r[0] +
      '　/　' +
      r[1] +
      '　</strong>' +
      r[2] +
      '</p><p>' +
      r[3] +
      ' ' +
      r[4] +
      '</p>',
    [
      ['resume', '回到球场'],
      ['pause', '比赛设置'],
    ],
  );
  const old = c;
  c = $('face').getContext('2d');
  c.translate(82, 202);
  c.scale(1.13, 1.13);
  c.translate(-720, -316);
  sprite({
    x: 0,
    y: 0,
    away: true,
    homeFace: true,
    lib: i === 5,
    n: Number(number),
    crouch: 0.12,
    lean: ((i % 3) - 1) * 0.19,
  });
  c = old;
}
function callout() {
  if (setterSlot === 5) return ['日向', '“我来补！朝两边跑！”'];
  if (setterSlot === 1) return ['月岛', '“这球我来传，两边拉开。”'];
  if (decoy)
    return fooled()
      ? ['月岛', '“他跟跳了。影山，下一球给两边。”']
      : ['月岛', '“没跟。黑尾在等你重复。”'];
  if (pass === 1) return ['东峰', '“歪了也给我，拉高一点！”'];
  if (primed) return ['月岛', '“刚才那一下，他的脚已经慢了。”'];
  if (chain > 1) return ['西谷', '“还没落地，都起来！”'];
  if (read < -0.8) return ['田中', '“黑尾往左了。背后给我！”'];
  if (read > 0.8) return ['东峰', '“左边只剩一个人，给我！”'];
  return ['日向', '“我先跑，影山看着传！”'];
}
function skillText() {
  if (chosen === 0)
    return pass === 1
      ? ['东峰旭  /  调整攻', '离网高球，给王牌重新出手']
      : ['东峰旭  /  王牌', '“球传高点，我等得了。”'];
  if (chosen === 1)
    return quick
      ? ['月岛萤  /  再快一次', '月岛牵制后接三号位快攻，黑尾慢半拍']
      : ['月岛萤  /  三号位快攻', '“球到这里，影山。”'];
  if (chosen === 3) return ['日向翔阳  /  后排·负节奏', '从三米线后快速起跳，黑尾来不及完全合拢'];
  if (tip) {
    const read = aim ? shotInfo(aim) : null;
    return [
      '田中龙之介  /  藏腕轻吊',
      read?.result === 'save'
        ? rivalsShort[read.idx + 3] + '正在前压，试试深区'
        : '后排收缩，注意身后空当',
    ];
  }
  return ['田中龙之介  /  直线强攻', '“给我看清楚，黑尾！”'];
}
function voiceBox(y, [name, words]) {
  box(1133, y, 289, 102, '#09182ef2', 12);
  txt(name, 1151, y + 28, 17, mint, 'left');
  txt(words, 1151, y + 68, Math.min(17, 251 / words.length), '#fff', 'left');
}
function defenseRadius() {
  if (tip) return (chosen === 2 ? 1.72 : 1.94) + [0, 0.05, 0.1][ch];
  return (chosen === 0 && pass === 1 ? 0.86 : 1.28) + [0, 0, 0][ch];
}
