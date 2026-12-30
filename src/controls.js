function btn(key, label, sub = '', cls = '', disabled = false) {
  return (
    '<button data-key="' +
    key +
    '" class="' +
    cls +
    '" ' +
    (disabled ? 'disabled' : '') +
    '><kbd>' +
    (key === ' ' ? '空格' : key) +
    '</kbd><span>' +
    label +
    (sub ? '<small>' + sub + '</small>' : '') +
    '</span></button>'
  );
}
function info(en, title, hint, html) {
  $('step').textContent = en;
  $('title').textContent = title;
  $('hint').textContent = hint;
  $('actions').innerHTML = html;
}
function setButtons() {
  const labels = [
    homeShort[0] + (pass === 1 ? ' · 调整攻' : ' · 高球'),
    homeShort[1] + (isTempo(1) ? ' · 负节奏' : ' · 快攻'),
    homeShort[attackerSlot(2)] + (rearAttack(2) ? ' · 后攻' : pass === 1 ? ' · 调整攻' : ' · 背传'),
    homeShort[5] + (isTempo(3) ? ' · 负节奏' : ' · 强攻'),
  ];
  return (
    keys
      .map((k, i) => {
        const disabled = !availableAttack(i);
        if (attackerSlot(i) === setterSlot) labels[i] = homeShort[setterSlot] + ' · 补传中';
        const cls = i === 1 && decoy ? 'lit' : '';
        return btn(
          k,
          ['四号位', '三号位', rearAttack(2) ? '右后排' : '二号位', '后排'][i],
          labels[i],
          cls + ' attack-key',
          disabled,
        );
      })
      .join('') + btn('Q', homeShort[1] + '佯攻', '', 'extra', !canFake() || decoy)
  );
}
function guardUI(title, hint) {
  const walk =
    '<div class="walk"><span class="pad">' +
    ['W', 'A', 'S', 'D']
      .map(
        (k) => '<kbd id="key' + k + '" class="' + (held.has(k) ? 'down' : '') + '">' + k + '</kbd>',
      )
      .join('') +
    '</span><span>移动' +
    homeShort[3] +
    '<small>也可点击或拖动我方场地</small></span></div>';
  info(
    'DEFENSE   /   ' + homeLabel(3),
    title,
    hint,
    walk +
      btn(
        ' ',
        diveState(),
        guard.queued ? '准备起扑' : guard.dive ? '落地后自动起身' : '配合 WASD 控制方向',
        'gold single',
        !!(guard.dive || guard.queued),
      ),
  );
}
function ui() {
  const cp = chapters[ch];
  switch (phase) {
    case 'serviceReview':
      serviceReviewUI();
      break;
    case 'drillDone':
    case 'drillBreak':
      drillUI();
      break;
    case 'serveAim':
    case 'serveToss':
    case 'serveFlight':
      serveUI();
      break;
    case 'ready':
      info(
        '乌野 R' + homeSix.round + '   /   ' + homeShort[1] + '前排   ·   L 切换轮次',
        cp.name,
        '点击紫色菱形或用 WASD 跑位，见金色对勾松手。',
        btn('T', '防守专项', '6 组训练', 'training') +
          btn('F', '发球专项', '3 组训练', 'training') +
          btn(
            'R',
            lineups.home.players[lineups.home.order[selection.home - 1]][0] + '发球',
            '乌野 R' + selection.home,
            'focus',
          ) +
          btn('E', '乌野接发', selection.away ? '音驹 R' + selection.away : '音驹随机', 'focus') +
          btn(' ', '关键一分  ›', '', 'gold single'),
      );
      break;
    case 'oppToss':
    case 'oppFlight':
      incomingServeUI();
      break;
    case 'read':
    case 'dig':
      guardUI(
        '移动' + homeShort[3] + '，接起第一球',
        'W 向前，S 后退。追紫色菱形，见金色对勾松手。',
      );
      break;
    case 'receive':
      info(
        coverHit ? 'CONTINUE   /   ' + homeShort[3] + '保护成功' : 'TRANSITION   /   由守转攻',
        homeShort[receiveSlot] + '救起 · ' + relay.label,
        coverHit
          ? rivalsShort[1] + '记住了上一拍，试试换线。'
          : relay.stretch
            ? '球偏出二传区，' + homeShort[setterSlot] + '正在追第二球。'
            : relay.backup
              ? '影山接了第一球，准备两翼进攻。'
              : pass === 1
                ? '一传离网，准备两翼调整攻。'
                : '观察对面 ' + opp[1].n + ' 号' + rivalsShort[1] + '的第一步。',
        '',
      );
      break;
    case 'set':
      info(
        '02   /   SET    ·    ' + homeLabel(setterSlot),
        setterSlot !== homeSix.setter
          ? homeShort[setterSlot] + '补传，选一侧拉开'
          : decoy
            ? homeShort[1] + '已起跳，传两翼或后排'
            : '读' + rivalsShort[1] + '的脚，选择传球点',
        setterSlot !== homeSix.setter
          ? homeShort[receiveSlot] + '接了第一球，' + homeShort[0] + '和泽村准备起跳。'
          : coverHit && lastDefense
            ? lastDefense + '。'
            : decoy
              ? fooled()
                ? rivalsShort[1] + '跟跳了，试试 F 的' + homeShort[5] + '后攻。'
                : '连续佯攻被识破，换到弱侧。'
              : pass === 1
                ? '一传离网，只能给两翼调整球。'
                : canFake()
                  ? '按 Q 让' + homeShort[1] + '空跑，牵制' + rivalsShort[1] + '。'
                  : '半到位球，可传中路，F 后攻暂不可用。',
        setButtons(),
      );
      break;
    case 'toss':
      info('FLIGHT   /   传球', '传向' + routes[chosen], '找网口的缝隙和后排的空当。', '');
      break;
    case 'aim':
      info(
        '03   /   ATTACK    ·    ' + homeLabel(attackerSlot(chosen)),
        tip
          ? '轻吊 · 观察前排身后的空当'
          : negative
            ? '负节奏 · 点击音驹半场落球'
            : '强扣 · 点击音驹半场落球',
        previewAttack()
          ? tip
            ? '黄虚线指向预计截球点。试试后排身前的空当。'
            : '红线受阻，黄线能被接起，青线是空当。'
          : '观察' + rivalsShort[1] + '的手和后排站位。白线只显示球路。',
        '<span class="aim-hint">点击落点 · A / S / D 打深 · W 轻吊</span>',
      );
      break;
    case 'counterPass':
    case 'counterSet':
    case 'counterHit':
    case 'counterDig': {
      const r = counter,
        reading = phase === 'counterPass',
        back = phase === 'counterDig';
      if (serve?.practice) {
        info(
          'SERVE   /   发球专项',
          rivalsShort[r.first] + ' · ' + passGrade(r.quality),
          r.pressure.reason,
          '<span class="aim-hint">观察二传出手</span>',
        );
        break;
      }
      const lead = reading
        ? rivalsShort[r.first] +
          (r.fromServe ? passGrade(r.quality) : '救起') +
          ' · ' +
          rivalsShort[r.passer] +
          (r.passer !== awaySix.setter ? '补传' : '组织')
        : back
          ? r.readout + ' · ' + homeShort[r.owner] + '主防'
          : r.name;
      guardUI(
        lead,
        back && r.outside
          ? '我方触手！跑出界线追新圈，差一步按空格。'
          : drill?.kind === 2
            ? '看准距离再按空格。单手救起也计入鱼跃。'
            : back
              ? r.owner === 3
                ? '跑到位后松手，差两个身位可按空格飞扑。'
                : homeShort[r.owner] + '在跟球，守好左侧空当。'
              : reading
                ? r.fromServe
                  ? r.pressure.hint
                  : '前排自动拦网。守住左半场，留意网前。'
                : '注意攻手挥臂，提前调整站位。',
      );
      break;
    }
    case 'counterBlock':
      info('BLOCK   /   乌野拦网', counter.defense.text, '球落向音驹前场。', '');
      break;
    case 'cover':
      info(
        'SAVE   /   ' + homeLabel(3),
        '极限保护！',
        '每分一次。扑起拦回球，重新组织两翼进攻。',
        btn(' ', coverHit ? '已扑救' : '扑救！', '', 'gold single', coverHit),
      );
      break;
    case 'spike':
    case 'miss':
      info('IN PLAY   /   回合进行中', '球还没落地', '保持专注，准备下一次触球。', '');
      break;
    case 'result':
      info(
        finished ? '关键一分    /    乌野 × 音驹' : 'RALLY    /    第 ' + round + ' 分',
        finished
          ? won
            ? '乌野拿下这一拍！'
            : '音驹拿下这一拍'
          : point
            ? '乌野得分！'
            : '音驹得分',
        why,
        (serve
          ? btn('B', '发球统计', '本次实战', 'training') +
            btn('R', '再发一球', '保留落点和视角', 'training')
          : incomingServe
            ? btn('E', '再接一球', '音驹重新发球', 'training')
            : '') + btn(' ', finished ? '查看回合复盘' : '下一球  ›', '', 'gold single'),
      );
      break;
  }
}
function panel(heading, body, options) {
  resetToss();
  releaseKeys();
  stopped = true;
  mixCrowd();
  $('overlay').hidden = false;
  $('panel').innerHTML =
    '<div class="en">NEXT BALL   /   乌野高中排球部</div><h1>' +
    heading +
    '</h1>' +
    body +
    '<div class="row">' +
    options
      .map(
        ([key, title], i) =>
          '<button data-do="' + key + '" class="' + (i ? '' : 'gold') + '">' + title + '</button>',
      )
      .join('') +
    '</div>';
}
function closePanel() {
  stopped = false;
  syncMovement();
  $('overlay').hidden = true;
  ui();
}
function recap() {
  let cp = chapters[ch],
    route = routeProfile(lastAttack?.route ?? 0);
  const timeline = rallyLog
    .map(
      (e, i) =>
        '<div class="replay-item ' +
        (e.tone || 'neutral') +
        '"><span>' +
        String(i + 1).padStart(2, '0') +
        '</span><p>' +
        e.text +
        '</p></div>',
    )
    .join('');
  const routeLine = lastAttack
    ? '本回合主攻　<strong>' +
      route.name +
      '</strong>　' +
      (lastAttack.decoy ? homeShort[1] + '佯攻已使用' : '没有使用佯攻')
    : serve
      ? '本回合从' + homeServer().short + '发球开始'
      : incomingServe
        ? '本回合从音驹' + incomingServe.name + '发球开始'
        : '本回合在接球阶段结束';
  const counterLine = counter?.name
    ? '<p>末次反击　<strong>' +
      counter.name +
      '</strong>　' +
      (counter.defense?.text ||
        (counter.passer !== awaySix.setter ? '海完成补传' : '研磨完成组织')) +
      '</p>'
    : '';
  panel(
    (won ? '乌野拿下' : '音驹拿下') + '　' + us + ' ∶ ' + them,
    '<p>救起 <strong>' +
      stats.saves +
      '</strong> 球　完美一传 <strong>' +
      stats.perfect +
      '</strong> 次　保护 <strong>' +
      coverCount +
      '</strong> 次　空网 <strong>' +
      stats.free +
      '</strong> 次　被救起 <strong>' +
      stats.saved +
      '</strong> 次　拦网/失误 <strong>' +
      stats.blocked +
      '</strong> 次</p><p>' +
      routeLine +
      '</p>' +
      counterLine +
      '<div class="replay"><div class="replay-title">这一拍的过程</div>' +
      timeline +
      '</div><p>' +
      (incomingServe && !lastAttack
        ? why
        : serve && !lastAttack
          ? serve.feedback
          : won
            ? cp.end
            : homeShort[3] + '把球捡起来。“再来一次。看清对方的脚。”') +
      '</p><p><strong>' +
      (incomingServe && !lastAttack
        ? incomingServe.fault
          ? '对方发球失误，乌野拿下这一分。'
          : '接发提示 · 看准主接人。跳飘球过网后，跟着实圈微调。'
        : serve && !lastAttack
          ? serve.result === 'pass'
            ? '盯住对方一传，接发后立即控制' + homeShort[3] + '。'
            : why
          : won
            ? cp.gain
            : !lastAttack
              ? '防守提示 · 看紫色菱形再启动，见金色对勾松手。'
              : counter?.defense?.kind === 'kill'
                ? '防守提示 · 先移动，距离还差两个身位时再按空格扑救。'
                : '提示 · ' + route.focus + '，下一拍先改变传球方向。') +
      '</strong></p>',
    [
      ['restart', serve ? '再发一球' : incomingServe ? '再接一球' : '再打一遍这一分'],
      [serve || incomingServe ? 'home' : 'chapters', '回到训练赛'],
    ],
  );
}
function pause() {
  if (serve?.practice) {
    panel('发球训练暂停', '<p>' + $('practiceScore').textContent + '</p>', [
      ['resume', '继续'],
      ['serviceStats', '统计'],
      ['serveAgain', '重练'],
      ['serviceMenu', '换组'],
      ['home', '退出'],
    ]);
    return;
  }
  if (drill) {
    if (phase === 'drillDone') {
      drillSummary();
      return;
    }
    panel(
      '训练暂停',
      '<p>' +
        lessons[drill.kind][0] +
        '　' +
        drill.no +
        ' / 10</p><p>' +
        lessons[drill.kind][1] +
        '</p>',
      [
        ['resume', '继续'],
        ['settings', '设置'],
        ['again', '重练'],
        ['lessons', '换组'],
        ['home', '退出'],
      ],
    );
    return;
  }
  panel(
    '比赛暂停',
    '<p>垃圾场决战 · 关键一分　 /　乌野高中　' +
      us +
      ' ∶ ' +
      them +
      '　音驹高中</p><p>按 G 可直接调整操作、节奏和音驹战术。接球圈始终保留。</p>',
    [
      ['resume', '继续'],
      ['settings', '比赛设置'],
      ['restart', '重打这一分'],
      [serve || incomingServe ? 'home' : 'chapters', '回到训练赛'],
    ],
  );
}
function help() {
  panel(
    '打好这一分',
    '<p><strong>L　轮次</strong>　首页切换双方轮次。比赛中可查看当前站位。</p><p><strong>E　乌野接发</strong>　用 WASD 或鼠标移动西谷。虚圈预判，实圈接球，跳飘球过网后会变线。蓝圈由队友接，影山跑向网前。结算按 E 再接。</p>' +
      '<p><strong>R　乌野发球</strong>　移动鼠标瞄准或点击右侧小场地。默认第一人称，V 换低位肩后，W 切换控制跳发、强力跳发和跳飘球。跳飘球金圈提前，过网后横向飘移。按住左键或空格抛球，金圈亮起松开。也可以轻点两次。副攻发球轮由后排主攻接管防守。</p>' +
      '<p><strong>F　发球专项</strong>　主界面或实战瞄准时进入。每组 10 球，空格继续，B 查看统计。</p><p><strong>01　主控接球　WASD</strong>　W 向网前，S 后退，A / D 横移。也可点击或按住拖动我方场地。到位后松手，自动垫球。站稳更容易接到位。</p><p><strong>02　鱼跃　空格</strong>　差两个身位时沿移动方向扑出。松开方向再扑会朝来球伸手。滑地、起身时不能连续扑救。</p><p><strong>03　传球　A / S / D / F</strong>　左翼、中路、右翼、后攻。Q 让前排副攻佯攻。影山在前排时，D 改由泽村从后排进攻。日向发球的这一分，F 可打后排负节奏。</p><p><strong>04　进攻　鼠标 / W</strong>　点击落点或按 A / S / D 打左、中、右深区。W 切换轻吊。超时托球过网，设置可选不限时。第一次被拦回时按空格保护。</p><p><strong>05　防反　控制标记球员</strong>　前排自动拦网。你守左侧深区和网前，队友补中右。淡色区域是预判，虚线圈在过网后变实线。白色虚线是手臂可及范围。紫色菱形指示目标，橙色勉强、绿色可接、金色对勾表示已到位，蓝色由队友主防。拦网触手后跟着新圈，可跑过边线和底线。</p>',
    [
      ['resume', '回到球场'],
      ['settings', '比赛设置'],
    ],
  );
}
function chaptersMenu() {
  panel('选择训练赛', '<p>从选定章节的起始比分重新开始。通关后可解锁下一章。</p>', [
    ...chapters.slice(0, Math.min(unlocked + 1, 3)).map((v, i) => [String(i), v.name]),
    ['resume', '返回'],
  ]);
}
$('panel').onclick = (e) => {
  let key = e.target.closest('button')?.dataset.do;
  if (!key) return;
  if (key.startsWith('rot-')) return rotationAction(key);
  if (key.startsWith('opt-') || key === 'default') {
    changeSetting(key);
    return;
  }
  closePanel();
  if (key === 'serviceMenu') serviceMenu();
  else if (key === 'serviceStats') serviceReport();
  else if (key === 'matchStats') serviceReport(true);
  else if (key === 'serveAgain') startServicePractice(serve.practice.kind);
  else if (key.startsWith('serviceTask')) startServicePractice(Number(key.at(-1)));
  else if (key === 'lessons') drillMenu();
  else if (key.startsWith('lesson')) startDrill(Number(key.at(-1)));
  else if (key === 'again') startDrill(drill.kind);
  else if (key === 'home') newGame(0);
  else if (key.startsWith('bio')) roster(Number(key.at(-1)));
  else if (key === 'pause') pause();
  else if (key === 'settings') settings();
  else if (key === 'restart')
    serve ? beginServe(true) : incomingServe ? beginIncomingServe() : newGame(ch);
  else if (key === 'next') newGame(ch + 1);
  else if (key === 'chapters') chaptersMenu();
  else if (key !== 'resume') newGame(Number(key));
};
function act(k) {
  wake();
  if (k === 'ESCAPE') {
    if (stopped) closePanel();
    else pause();
    return;
  }
  if (stopped) return;
  if (k === 'L') return rotationPanel();
  if (k === 'G') {
    settings();
    return;
  }
  if (k === 'F' && ['ready', 'serveAim', 'serviceReview'].includes(phase)) return serviceMenu();
  if (
    k === 'B' &&
    (['ready', 'serveAim', 'serviceReview'].includes(phase) || (serve && phase === 'result'))
  )
    return serviceReport();
  if (phase === 'serviceReview') {
    if (k === ' ') nextServiceTask();
    return;
  }
  if (serve?.practice && phase === 'counterPass') return;
  if (k === 'E' && (phase === 'ready' || (incomingServe && phase === 'result')))
    return beginIncomingServe();
  if (k === 'R' && (phase === 'ready' || (serve && phase === 'result'))) {
    beginServe(phase === 'result');
    return;
  }
  if (serving()) {
    if (k === ' ') tossServe('keyboard');
    else if (phase === 'serveAim' && (k === 'V' || k === 'W')) {
      if (k === 'W') selectServeType((serveType() + 1) % 3);
      if (k === 'V') serve.first = !serve.first;
      ui();
    }
    return;
  }
  if (k === 'T' && phase === 'ready') {
    drillMenu();
    return;
  }
  if (k === ' ') {
    if (phase === 'drillDone') drillSummary();
    else if (guarding()) dive();
    else if (phase === 'cover') protect();
    else if (phase === 'ready' || (phase === 'result' && !finished)) startPlay();
    else if (phase === 'result') recap();
    return;
  }
  const i = keys.indexOf(k);
  if (guarding()) {
    if ('WASD'.includes(k)) {
      held.add(k);
      guard.dest = null;
      $('key' + k)?.classList.add('down');
    }
  } else if (phase === 'set') {
    if (k === 'Q') fake();
    else if (i >= 0) choose(i);
  } else if (phase === 'aim') {
    if (k === 'W') {
      tip = !tip;
      sound(310, 0.1);
      ui();
    } else if (i >= 0 && i < 3) smash([i === 0 ? -3.8 : i === 2 ? 3.8 : 0, -8.45]);
  }
}
$('actions').onclick = (e) => {
  let b = e.target.closest('button');
  if (b && !(serving() && b.dataset.key === ' ' && e.detail)) act(b.dataset.key);
};
window.addEventListener('keydown', (e) => {
  const k = e.key.toUpperCase();
  if (
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    ![' ', 'A', 'S', 'D', 'F', 'W', 'Q', 'T', 'G', 'R', 'E', 'V', 'B', 'L', 'ESCAPE'].includes(k)
  )
    return;
  e.preventDefault();
  if (e.repeat) return;
  if ('WASD'.includes(k)) physicalKeys.add(k);
  act(k);
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toUpperCase();
  if (k === ' ') releaseServe('keyboard');
  physicalKeys.delete(k);
  held.delete(k);
  $('key' + k)?.classList.remove('down');
});
window.addEventListener('blur', () => {
  physicalKeys.clear();
  releaseKeys();
  if (!stopped && (guarding() || phase === 'serveToss')) pause();
});
function locate(e) {
  const r = canvas.getBoundingClientRect(),
    x = ((e.clientX - r.left) * W) / r.width,
    y = ((e.clientY - r.top) * H) / r.height;
  const camera = receivingCamera();
  return floorXY((x - camera.x) / camera.scale, (y - camera.y) / camera.scale);
}
function pointer(e, click) {
  if (stopped || (serve?.practice && phase === 'counterPass')) return;
  if (serving()) {
    if (click && phase === 'serveToss' && serve.input === 'tap') tossServe(e.pointerId);
    else pointServe(e, click);
    return;
  }
  const [x, y] = locate(e),
    legal = Math.abs(x) <= 4.5 && y >= -9 && y < 0;
  canvas.style.cursor =
    phase === 'aim' && legal ? 'crosshair' : guarding() || phase === 'set' ? 'pointer' : 'default';
  if (phase === 'aim' && legal) {
    aim = [x, y];
    if (click) smash(aim);
  } else if (
    guarding() &&
    !guard.dive &&
    y >= 0 &&
    (click || (e.buttons === 1 && canvas.hasPointerCapture(e.pointerId)))
  ) {
    if (click) canvas.setPointerCapture(e.pointerId);
    guard.dest = chasePoint(x, y);
  } else if (click && phase === 'set') {
    const i = [0, 1, 2, 3]
      .map((i) => [i, team[attackerSlot(i)]])
      .sort(([, a], [, b]) => Math.hypot(x - a.x, y - a.y) - Math.hypot(x - b.x, y - b.y))[0][0];
    act(keys[i]);
  }
}
canvas.addEventListener('pointermove', (e) => pointer(e, false));
canvas.addEventListener('pointerdown', (e) => {
  if (!e.button) pointer(e, true);
});
$('actions').addEventListener('pointerdown', (e) => {
  if (e.button || !serving() || e.target.closest('button')?.dataset.key !== ' ') return;
  $('actions').setPointerCapture(e.pointerId);
  tossServe(e.pointerId);
});
window.addEventListener('pointerup', (e) => releaseServe(e.pointerId));
window.addEventListener('pointercancel', (e) => {
  if (serve?.input === e.pointerId || serve?.mapDrag === e.pointerId) resetToss();
});
$('settings').onclick = settings;
$('rotation').onclick = () => rotationPanel();
$('roster').onclick = () => roster(0);
$('help').onclick = help;
$('pause').onclick = pause;
function icon() {
  $('sound').innerHTML =
    '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-5v16l-5-5H3z"/><path d="' +
    (on ? 'M16 8q4 4 0 8M19 5q7 7 0 14' : 'M16 9l6 6M22 9l-6 6') +
    '"/></svg>';
}
$('sound').onclick = () => {
  on = !on;
  icon();
  wake();
  sound(600);
};
icon();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    physicalKeys.clear();
    releaseKeys();
  }
  if (document.hidden && !stopped && !['ready', 'result'].includes(phase)) pause();
});
