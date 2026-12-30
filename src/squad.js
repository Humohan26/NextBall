const cast = [
  [
    '09',
    '影山飞雄',
    '二传',
    '视线总在对手脚下。每一次传球都像是在和研磨、黑尾同时下棋。',
    '读拦网',
    '看对方中拦的第一步，决定快攻、两翼高球或后攻。',
  ],
  [
    '10',
    '日向翔阳',
    '副攻 · 快攻 / 后排',
    '看到球就会往前冲。越是紧张的分数，越想用最快的速度把球打穿。',
    '怪人快攻 · 负节奏',
    '前排从中路起跳。自己发球的回合，到位球可打后排负节奏。',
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
cast.push([
  '1',
  '泽村大地',
  '接应 · 一传 / 保护',
  '右翼的接应，也是后排接发的重要支点。',
  '右翼衔接',
  '影山前排时，从三米线后打右翼后攻。站稳后再把球垫到网口。',
]);
function roster(i = 0) {
  const [number, name, role, bio, skill, effect] = cast[i],
    active = team.find((p) => p.n === Number(number));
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
      (active
        ? '在场 · ' + (active.front ? '前排' : '后排') + ' · 轮转位置 ' + active.pos
        : '本轮场下') +
      '</strong></p><p>音驹　' +
      opp.map((p) => p.n + ' ' + p.short).join('　') +
      '。' +
      rivalsShort[1] +
      '负责中路，研磨接起时由 2 号海信行补传。</p>',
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
    lib: Number(number) === 4,
    n: Number(number),
    crouch: 0.12,
    lean: ((i % 3) - 1) * 0.19,
  });
  c = old;
}
function callout() {
  if (setterSlot !== homeSix.setter) return [homeShort[setterSlot], '“我补传，两边拉开！”'];
  if (decoy) return [homeShort[1], fooled() ? '“跟跳了！拉开！”' : '“他还在等，换条线！”'];
  if (pass === 1) return [homeShort[0], '“球传高一点，给我！”'];
  if (primed) return [homeShort[1], '“他的脚已经慢了。”'];
  if (chain > 1) return [homeShort[3], '“还没落地，都起来！”'];
  if (read < -0.8) return ['泽村', '“对面往左了，背传！”'];
  if (read > 0.8) return [homeShort[0], '“左边只剩一个人，给我！”'];
  return [homeShort[1], '“我先跑，影山看着传！”'];
}
function skillText() {
  const p = team[attackerSlot(chosen)];
  return [
    p.name + '  /  ' + routes[chosen],
    tip
      ? '注意前排身后的空当'
      : rearAttack(chosen)
        ? '从三米线后起跳，找拦网之间的空隙'
        : negative
          ? '抢在中拦合拢前出手'
          : chosen === 1
            ? '观察对方中拦的手'
            : '看边线和对方后排的站位',
  ];
}
function voiceBox(y, [name, words]) {
  box(1133, y, 289, 102, '#09182ef2', 12);
  txt(name, 1151, y + 28, 17, mint, 'left');
  txt(words, 1151, y + 68, Math.min(17, 251 / words.length), '#fff', 'left');
}
