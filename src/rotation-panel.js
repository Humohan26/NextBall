// 只在首页提交新阵容，比赛中只读，不重置回合、发球瞄准或随机种子。
let rotationDraft;
const openingModes = { serve: '乌野发球', receive: '乌野接发' };
function rotationPanel(draft) {
  const edit = phase === 'ready';
  rotationDraft = draft || { ...selection, mode: preview.mode };
  const d = rotationDraft;
  const home = edit ? rotation('home', d.home, d.mode === 'serve') : homeSix;
  const receiving = d.mode === 'receive';
  const away = edit
    ? rotation('away', receiving ? incomingRound(d.away, previewRandom()) : d.away || 1, receiving)
    : awaySix;
  function option(key, text, picked) {
    return '<button data-do="rot-' + key + '" aria-pressed="' + picked + '">' + text + '</button>';
  }
  function sideCard(s, label) {
    const ours = s.side === 'home';
    const db = lineups[s.side];
    const choices = db.order
      .map((n, i) =>
        option(
          s.side + '-' + (i + 1),
          'R' + (i + 1) + '<small>' + db.players[n][0] + '</small>',
          d[s.side] === i + 1,
        ),
      )
      .join('');
    const cells = [4, 3, 2, 5, 6, 1]
      .map((pos) => {
        const p = s.positions[pos - 1];
        const badge = s.serving && pos === 1 ? '发球' : p.role;
        const mark = ours && p === s.slots[3] ? ' controlled' : p.lib ? ' libero' : '';
        return (
          '<div class="rot-cell' +
          mark +
          '"><small>' +
          pos +
          ' 位 · ' +
          badge +
          '</small><b>' +
          p.n +
          ' ' +
          p.short +
          '</b></div>'
        );
      })
      .join('');
    const replacement =
      s.bench === db.libero
        ? db.players[s.bench][0] + '暂离场，副攻留场发球'
        : db.players[db.libero][0] + '替下' + db.players[s.bench][0];
    const random = edit && !ours && !d.away && d.mode === 'receive';
    return (
      '<section class="rot-card"><div class="rot-head"><strong>' +
      label +
      '　' +
      (random ? '自动 · 本球 R' : 'R') + s.round +
      '</strong>' +
      (edit && !ours ? option('away-0', '自动', d.away === 0) : '') +
      '</div>' +
      (edit ? '<div class="rot-options">' + choices + '</div>' : '') +
      '<div class="rot-grid">' +
      cells +
      '</div><div class="rot-bench">' +
      replacement +
      (ours ? '　·　主控 ' + s.slots[3].short : '　·　中拦 ' + s.slots[1].short) +
      '</div></section>'
    );
  }
  const modes = edit
    ? '<div class="rot-modes">' +
      Object.entries(openingModes)
        .map(([key, title]) => option('mode-' + key, title, key === d.mode))
        .join('') +
      '</div>'
    : '';
  const action = home.slots[5].n === 10 ? 'F 日向后排负节奏' : 'F ' + home.slots[5].short + '后攻';
  const tip =
    'A ' +
    home.slots[0].short +
    '左翼　 S ' +
    home.slots[1].short +
    (home.slots[1].n === 10 ? '负节奏' : '快攻') +
    '　 D 泽村' +
    (home.setter === 2 ? '后攻' : '右翼') +
    '　 ' +
    action;
  panel(
    edit ? '选择开局与轮次' : '本分站位',
    '<div class="rot-board">' +
      modes +
      '<div class="rot-note">两队均从本方底线看向球网。上排为前排，下排为后排，发球后球员会换到战术位置。</div>' +
      '<div class="rot-pair">' +
      sideCard(home, '乌野') +
      sideCard(away, '音驹') +
      '</div>' +
      '<div class="rot-play">' +
      tip +
      '</div><div class="rot-note">' +
      (edit
        ? '轮次下方是该轮发球人。音驹自动档发球时随机选福永或研磨，接发时用 R1。'
        : '当前回合锁定阵容。回到首页后按 L 可选其他轮次。') +
      '</div></div>',
    edit
      ? [
          ['rot-start', '开始 · ' + openingModes[d.mode]],
          ['rot-apply', '应用轮次，回首页'],
          ['resume', '取消'],
        ]
      : [['resume', '回到球场']],
  );
}
function rotationAction(key) {
  if (phase !== 'ready' || !rotationDraft) return;
  const [, field, value] = key.split('-');
  const d = rotationDraft;
  if (field === 'start' || field === 'apply') {
    Object.assign(selection, d);
    closePanel();
    if (field === 'start' && d.mode === 'serve') return beginServe();
    if (field === 'start' && d.mode === 'receive') return beginIncomingServe();
    newGame(0);
    return;
  }
  d[field] = field === 'mode' ? value : Number(value);
  rotationPanel(d);
}
