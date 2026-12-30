const mint = '#61f5da',
  yellow = '#ffdb56',
  red = '#ff735d',
  navy = '#09172e';
function ring(x, y, a, b, col, w = 3) {
  oval(x, y, a, b, 'transparent', col, w);
}
function tag(x, y, label, col = mint) {
  const w = Array.from(label).reduce((w, z) => w + (z.charCodeAt(0) > 128 ? 17 : 10), 22);
  box(x - w / 2, y - 15, w, 30, navy, 8);
  txt(label, x, y, 16, col);
}
function speedLines(k) {
  c.save();
  c.globalAlpha = k;
  for (let i = 0; i < 58; i++) {
    let a = i * 0.329,
      x = 720 + 920 * Math.cos(a),
      y = 326 + 475 * Math.sin(a);
    const f = 0.64 + (i % 9) * 0.029;
    shape(
      [
        [x, y],
        [lerp(720, x, f), lerp(326, y, f)],
        [x + 5, y + 9],
      ],
      '#dffeff65',
    );
  }
  c.restore();
}
function drawPlayer(p) {
  const [x, y, s] = proj(p.x, p.y);
  const selected =
    phase === 'ready' || guarding()
      ? p === team[3]
      : ['set', 'receive'].includes(phase)
        ? p === team[setterSlot]
        : ['toss', 'aim'].includes(phase) && chosen >= 0 && p === team[attackerSlot(chosen)];
  oval(x + 5, y, s * 0.49, s * 0.135, '#4e23342e');
  oval(x, y, s * 0.34, s * 0.09, '#40173235');
  if (selected) {
    ring(x, y, s * 0.51, s * 0.15, '#0e283f', 7);
    ring(x, y, s * 0.51, s * 0.15, mint, 4);
  }
  sprite(p);
}
function arcPath(start, end, h, stroke, u = 1) {
  let points = [];
  for (let j = 0; j <= 32; j++) {
    let k = (u * j) / 32;
    points.push(
      proj(
        lerp(start[0], end[0], k),
        lerp(start[1], end[1], k),
        lerp(start[2], end[2], k) + 4 * h * k * (1 - k),
      ),
    );
  }
  c.setLineDash([9, 8]);
  shape(points, null, stroke, 3.3, false);
  c.setLineDash([]);
}
// 将二传前面的网和球员合成一层，只淡化实际挡住二传的局部。
const foreground = document.createElement('canvas');
function drawCourtPlayers() {
  const focus =
    phase === 'counterPass' ||
    (phase === 'counterSet' && t < 0.32) ||
    (phase === 'counterHit' && counter.id === 'kenma' && t < 0.26);
  const setter = focus ? opp[counter.passer] : null;
  const sorted = [...opp].sort((a, b) => a.y - b.y);
  if (!focus) {
    sorted.forEach(drawPlayer);
    c.drawImage(net, 0, 0, W, H);
    return null;
  }
  const [x, y, s] = proj(setter.x, setter.y);
  const idx = sorted.indexOf(setter);
  sorted.slice(0, idx).forEach(drawPlayer);
  oval(x, y - 74, s * 0.77, 100, '#ffe88d26');
  ring(x, y, s * 0.57, s * 0.18, yellow, 3);
  drawPlayer(setter);
  const base = c;
  if (foreground.width !== canvas.width || foreground.height !== canvas.height) {
    foreground.width = canvas.width;
    foreground.height = canvas.height;
  }
  c = foreground.getContext('2d');
  c.setTransform(foreground.width / W, 0, 0, foreground.height / H, 0, 0);
  c.clearRect(0, 0, W, H);
  sorted.slice(idx + 1).forEach(drawPlayer);
  c.drawImage(net, 0, 0, W, H);
  return () => {
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.translate(x, y - 1.31 * s);
    c.scale(1, 1.32);
    const fade = c.createRadialGradient(0, 0, 0, 0, 0, s * 1.04);
    fade.addColorStop(0, '#000e');
    fade.addColorStop(0.62, '#000d');
    fade.addColorStop(1, '#0000');
    box(-95, -95, 190, 190, fade);
    c.restore();
    c = base;
    c.drawImage(foreground, 0, 0, W, H);
  };
}
const sky = '#86caff',
  amber = '#ff9b42',
  approach = '#d9aaff',
  perfectGold = '#ffdb42';
function preZone() {
  if (prefs.hints === 2 || !counter) return null;
  const r = counter;
  if (phase === 'counterPass' && r.plan?.id === 'kenma') return [-2.04, 2.48, 2.25, 1.65];
  if (phase !== 'counterSet' || !r.target) return null;
  const [x, y] = r.target;
  return [x < -0.35 ? -2.23 : 2.22, y <= 3 ? 2.27 : y < 6 ? 4.93 : 7.32, 2.15, 1.46];
}
// 先在真实地板上采样，再做透视投影，圆周与 platform() 判定同心同半径。
const unitCircle = Array.from({ length: 64 }, (_, i) => [
  Math.cos((i * PI) / 32),
  Math.sin((i * PI) / 32),
]);
function floorRing(x, y, r, fill, stroke, width) {
  shape(
    unitCircle.map(([dx, dy]) => proj(x + r * dx, y + r * dy)),
    fill,
    stroke,
    width,
  );
}
function groundCue() {
  if (!guarding()) return;
  const p = team[3],
    [px, py] = proj(p.x, p.y);
  if (guard.dest) {
    const [tx, ty] = proj(...guard.dest);
    line(px, py, tx, ty, '#08233999', 3);
    ring(tx, ty, 15, 6, '#fff', 3);
  }

  const zone = preZone();
  if (zone) {
    const [x, y, w, h] = zone,
      [cx, cy, k] = proj(x, y);
    const a = w * k,
      b = (proj(x, y + h)[1] - proj(x, y - h)[1]) / 2;
    c.save();
    c.setLineDash([12, 9]);
    oval(cx, cy, a, b, '#7637c644', '#38205ad9', 6);
    ring(cx, cy, a, b, approach, 3);
    c.restore();
    for (let d of [-1, 1]) line(cx + d * (a - 17), cy, cx + d * (a + 5), cy, approach, 4);
  }
  const [hx, hy, reach] = platform();
  if (reach) {
    const q = cue(),
      color = q?.ready && !q.partner ? q.col : '#ffffff';
    c.save();
    c.setLineDash([8, 6]);
    floorRing(hx, hy, reach, color + '20', '#0a263cce', 4.5);
    floorRing(hx, hy, reach, null, color, 2.3);
    c.restore();
  }
}
// 提示使用地面米数计算方向与时间，只在绘图时转换到透视坐标。
function cue() {
  const a = targetNow();
  if (!a) return null;
  const p = team[3],
    dx = a[0] - p.x,
    dy = a[1] - p.y,
    m = Math.hypot(dx, dy);
  const partner = activeOwner() !== 3,
    ready = passQuality(a),
    left = secondsLeft();
  const toward = (guard.vx * dx + guard.vy * dy) / (m || 1);
  const slack =
    left - Math.max(0, m - assistedReach()) / p.speed - Math.max(0, p.speed - toward) / 64;
  const urgent = slack < 0,
    close = slack < 0.27;
  const estimating = phase === 'oppFlight' && incomingServe.drift && !incomingServe.read;
  const perfect = !partner && ready === 3 && !estimating;
  const col = partner
    ? sky
    : estimating && ready
      ? mint
      : perfect
        ? perfectGold
        : ready === 2
          ? mint
          : ready === 1
            ? amber
            : urgent
              ? red
              : close
                ? amber
                : approach;
  const keys = [];
  if (Math.abs(dy) > 0.4 * m) keys.push(dy > 0 ? 'S' : 'W');
  if (Math.abs(dx) > 0.4 * m) keys.push(dx > 0 ? 'D' : 'A');
  const practiceDive =
    drill?.kind === 2 && phase === 'counterDig' && m <= 3.48 && left <= 0.65 && left > 0.22;
  const show = prefs.hints === 0 || (prefs.hints === 1 && close);
  const lunge = practiceDive || (urgent && m < 3.65 && left < 0.65);
  const move = dy < -1.3 ? '上前' : dy > 1.3 ? '后撤' : dx < 0 ? '左移' : '右移';
  const label = partner
    ? homeShort[activeOwner()] + (phase === 'oppFlight' ? '主接' : '主防')
    : guard.queued || guard.dive
      ? diveState()
      : ready
        ? estimating
          ? '预判 · 留意飘移'
          : ['', '勉强够到', '可接 · 再靠近', '到位 · 稳住'][ready]
        : !show
          ? counter?.outside
            ? '追出场外'
            : '看接球圈'
          : lunge
            ? '空格 · 扑救'
            : keys.join(' + ') + '  ' + move;
  return {
    a,
    m,
    keys: show ? keys : [],
    show,
    partner,
    ready,
    perfect,
    col: practiceDive && !ready ? amber : col,
    label,
    left,
    lunge,
  };
}
function directionCue() {
  const q = cue();
  if (!q) return;
  const p = team[3],
    [px, py] = proj(p.x, p.y),
    [x, y, k] = proj(q.a[0], q.a[1]);
  const straight = y < py - 12 && Math.abs(x - px) < 45;
  const offset = straight ? (px < 720 ? -1 : 1) * 75 : 0;
  const sx = px + offset,
    sy = py - 4;
  const dx = x + offset * 0.78 - sx,
    dy = y - sy,
    len = Math.hypot(dx, dy),
    col = q.col;
  const predicted = phase === 'counterHit' || (phase === 'oppFlight' && !incomingServe.read),
    size = k * 0.33;
  c.save();
  if (q.show && !q.partner && !q.ready && !guard.dive && len > 29) {
    c.save();
    c.translate(sx, sy);
    c.rotate(Math.atan2(dy, dx));
    const end = Math.max(26, len - (straight ? 0 : size * 0.48)),
      start = straight ? 1 : Math.min(26, end * 0.28);
    if (predicted) c.setLineDash([8, 5]);
    line(start, 0, end - 8, 0, navy, 9);
    line(start, 0, end - 8, 0, col, 4);
    c.setLineDash([]);
    shape(
      [
        [end + 3, 0],
        [end - 16, -10],
        [end - 12, 0],
        [end - 16, 10],
      ],
      col,
      navy,
      2.7,
    );
    c.restore();
    if (straight) line(x + offset * 0.78, y, x + Math.sign(offset) * (size + 3), y, col, 2);
  }
  const [a, b] = q.a;
  // 旧圈只短暂残留。深色衬线让白色地板线、球衣和人影上都能读出新位置。
  if (
    phase === 'oppFlight' &&
    incomingServe.read &&
    incomingServe.drift &&
    Math.abs(a - incomingServe.before[0]) > 0.15
  ) {
    const [oldX, oldY] = proj(...incomingServe.before);
    c.setLineDash([5, 5]);
    floorRing(...incomingServe.before, 0.29, null, '#fff9', 2);
    c.setLineDash([]);
    line(oldX, oldY, x, y, '#ffeda0cc', 3);
  }
  if (counter?.touch && phase === 'counterDig' && t < 0.32) {
    const [ox, oy] = counter.before,
      [bx, by] = proj(ox, oy);
    c.save();
    c.globalAlpha = 1 - t / 0.32;
    line(bx, by, x, y, navy, 6);
    line(bx, by, x, y, '#fff4c6', 3);
    c.setLineDash([6, 6]);
    floorRing(ox, oy, 0.32, null, '#fff', 3);
    c.restore();
  }
  if (predicted) c.setLineDash([9, 6]);
  floorRing(
    a,
    b,
    0.32,
    q.perfect ? perfectGold : !q.partner && !q.ready ? '#29174cf0' : '#0a1d35b3',
    navy,
    7,
  );
  floorRing(a, b, 0.32, null, col, 3.7);
  c.setLineDash([]);
  const outer = 0.32 + clamp(q.left / 1.65) * 0.39;
  if (outer > 0.35) {
    c.globalAlpha = 0.75;
    floorRing(a, b, outer, null, navy, 4);
    floorRing(a, b, outer, null, col, 2);
    c.globalAlpha = 1;
  }
  // 颜色之外用形状表示当前一传质量。保留圈的虚实和倒计时，触手变线时立即重算。
  if (q.perfect) {
    oval(x, y, 13, 13 * TEXT_Y_FIX, perfectGold, navy, 2.6);
    shape(
      [
        [x - 7, y],
        [x - 2, y + 5],
        [x + 7, y - 6],
      ],
      null,
      navy,
      4,
      false,
    );
  } else if (!q.partner && !q.ready) {
    shape(
      [
        [x, y - 6],
        [x + 7, y],
        [x, y + 6],
        [x - 7, y],
      ],
      null,
      col,
      2.6,
    );
  } else oval(x, y, 5, 3.6, col);
  if (q.lunge && q.show && !q.partner && !q.ready && !guard.dive) {
    c.globalAlpha = 0.65 + 0.3 * Math.cos(time * 22);
    ring(x, y, size + 7, size * 0.4 + 4, red, 3);
    c.globalAlpha = 1;
  }
  if (q.partner || q.ready || q.show || guard.dive || guard.queued) {
    const tx = q.partner
      ? x
      : clamp(px + (px < 300 ? 1 : px > 1140 ? -1 : px < 720 ? -1 : 1) * 126, 100, 1340);
    let ty = q.partner ? y + 36 : py + 31;
    if (Math.abs(tx - x) < 109 && Math.abs(ty - y) < 46) ty = y > 588 ? y - 54 : y + 53;
    tag(tx, clamp(ty, 357, 647), q.label, col);
  }
  c.restore();
}
function guardHud() {
  const back = phase === 'counterDig',
    read = phase === 'counterPass',
    start = phase === 'read' || phase === 'dig';
  const r = counter,
    q = cue();
  const title = start
    ? openingName
    : read
      ? rivalsShort[r.passer] + (r.passer !== awaySix.setter ? '补传' : '组织')
      : back
        ? r.readout
        : phase === 'counterSet' && prefs.hints === 2
          ? rivalsShort[r.attacker] + '准备进攻'
          : r.name;
  if (r?.fromServe && (read || phase === 'counterSet') && !start) {
    const note = r.pressure;
    box(27, 360, 266, 91, '#08172ef0', 13);
    txt(rivalsShort[r.first] + ' · ' + note.action, 45, 386, 17, '#dae7ff', 'left');
    txt(
      note.reason,
      45,
      420,
      Math.min(19, 226 / note.reason.length),
      note.restricted ? mint : yellow,
      'left',
    );
  }
  const state =
    guard.dive || guard.queued
      ? diveState()
      : q && back && r.touch && t < 0.25
        ? '触手变线 · 看新圈'
        : q
          ? phase === 'counterHit' && !q.partner
            ? '预判 · 注意变线'
            : q.label
          : preZone()
            ? '注意亮起的区域'
            : back
              ? homeShort[r.owner] + '主防'
              : '观察攻手';
  c.save();
  if ((r?.outside && back) || (team[3].x < -4.45 && team[3].y < 5.5)) c.translate(1144, 0);
  box(26, 198, 245, 142, '#08172eee', 14);
  box(26, 215, 4, 32, mint, 2);
  txt(homeLabel(3) + '  /  主防', 47, 227, 17, mint, 'left');
  txt(title, 47, 269, Math.min(23, 200 / title.length), '#fff', 'left');
  txt(state, 47, 310, 19, q?.col || yellow, 'left');
  if (guard.dive) {
    box(46, 326, 207, 4, '#40536e', 2);
    box(46, 326, 207 * clamp(guard.dive.age / guard.dive.recovery), 4, mint, 2);
  } else if (q && !q.partner) {
    box(47, 326, 199, 4, '#40536e', 2);
    box(47, 326, 199 * clamp(q.left / 1.5), 4, q.col, 2);
  }
  c.restore();
  for (const k of 'WASD')
    $('key' + k)?.classList.toggle(
      'suggest',
      !!(q && !q.partner && !q.ready && !guard.dive && q.keys.includes(k)),
    );
}
function drillHud() {
  const d = drill;
  box(1171, 23, 241, 86, '#0a172ee8', 13);
  txt('西谷救起  ' + d.saved, 1191, 49, 17, mint, 'left');
  txt('到位  ' + d.perfect, 1390, 49, 17, '#fff', 'right');
  for (let i = 0; i < 10; i++) {
    const r = d.results[i];
    box(
      1192 + i * 20,
      78,
      15,
      8,
      r ? (r.ok ? (r.slot === 3 ? mint : sky) : red) : i === d.no - 1 ? yellow : '#41506a',
      3,
    );
  }
  if (phase === 'drillBreak' || phase === 'drillDone') {
    const good = d.results.at(-1).ok;
    box(487, 35, 466, 65, '#08172eef', 14);
    txt(d.note, 720, 68, 24, good ? mint : red);
  }
}
function hud() {
  if (receivingServe()) return receivingHud();
  if (phase === 'serviceReview') return serviceReviewHud();
  if (serve?.practice) {
    serviceProgress();
    return;
  }
  box(28, 23, 245, 86, '#0a172ee8', 13);
  box(28, 38, 5, 55, mint, 2);
  txt(edition + '  /  下一球', 48, 49, 17, mint, 'left');
  txt(
    drill
      ? '训练   ·   ' + lessons[drill.kind][0]
      : defenseRally ? '训练   ·   防反实战'
        : '乌野 R' + homeSix.round + '   ·   音驹 R' + awaySix.round,
    48,
    82,
    18,
    '#fff',
    'left',
  );
  if (drill) drillHud();
  else if (phase === 'ready') {
    const receiving = preview.mode === 'receive';
    const server = receiving ? awaySix.positions[0] : homeSix.positions[0];
    box(1171, 23, 241, 86, '#0a172ee8', 13);
    txt('阵型预览   /   ' + openingModes[preview.mode], 1193, 49, 17, mint, 'left');
    txt(server.n + ' 号 ' + server.name + ' 发球', 1193, 82, 19, '#fff', 'left');
  } else {
    box(1171, 23, 241, 86, '#0a172ee8', 13);
    txt('本回合', 1193, 49, 17, mint, 'left');
    txt('攻防  ' + Math.max(1, chain) + '  轮', 1391, 49, 17, '#fff', 'right');
    txt('救起  ' + stats.saves, 1193, 82, 18, '#fff', 'left');
    txt('音驹反击  ' + stats.saved, 1391, 82, 18, '#ffb8a7', 'right');
  }
  if (phase === 'ready') {
    box(31, 210, 273, 191, '#0b182edb', 16);
    txt('S T A R T I N G    S I X', 54, 238, 16, mint, 'left', 'italic 900');
    const names = homeShort;
    for (let i = 0; i < 6; i++) {
      let x = 53 + (i % 3) * 81,
        y = 282 + Math.floor(i / 3) * 65;
      txt(
        '0'.repeat(near[i][2] < 10 ? 1 : 0) + near[i][2],
        x,
        y,
        24,
        i === homeSix.setter ? mint : i === 3 ? yellow : '#fff',
        'left',
        'italic 900',
      );
      txt(names[i], x, y + 26, 17, '#dce9ff', 'left');
    }
    const camera = receivingCamera();
    const [x, y] = proj(team[3].x, team[3].y);
    tag(camera.x + x * camera.scale, camera.y + y * camera.scale + 33, '主防 · ' + homeShort[3]);
    box(1142, 210, 266, 191, '#0b182edb', 16);
    txt(
      '音驹  R' + awaySix.round + '   /   ' + rivalsShort[1] + '前排',
      1168,
      241,
      20,
      mint,
      'left',
    );
    txt(homeShort[1] + ' · 前排副攻', 1166, 289, 26, '#fff', 'left');
    txt(
      'S ' + (isTempo(1) ? '负节奏' : '快攻') + '   F ' + homeShort[5] + (isTempo(3) ? '负节奏' : '后攻'),
      1168,
      334,
      18,
      '#d9eaff',
      'left',
    );
    txt('按 L 查看轮次与换人', 1168, 366, 18, '#d9eaff', 'left');
  } else if (phase === 'receive' && coverHit) {
    box(405, 194, 628, 108, '#08172ef0', 15);
    txt('SECOND BALL  /  保护后继续', 447, 226, 18, mint, 'left');
    txt(
      homeShort[3] + '把球垫回影山身前，' + rivalsShort[1] + '正在重新合拢。',
      447,
      264,
      23,
      '#fff',
      'left',
    );
    txt('下一拍要改变节奏。', 447, 294, 17, yellow, 'left');
  }
  if (phase === 'set' || phase === 'aim') {
    box(27, 203, 265, 156, '#08172eef', 14);
    txt(
      phase === 'set' ? opp[1].n + '  /  ' + opp[1].name + ' · 中拦' : '网口判断',
      48,
      234,
      18,
      mint,
      'left',
    );
    if (phase === 'set') {
      if (setterSlot === homeSix.setter) cutIn();
      voiceBox(430, callout());
      txt(
        decoy
          ? fooled()
            ? '被快攻牵制'
            : '识破了佯攻'
          : read < -0.8
            ? '向四号位偏移'
            : read > 0.8
              ? '向二号位偏移'
              : '留在中路',
        48,
        280,
        25,
        '#fff',
        'left',
      );
      txt(
        '最近传球   ' +
          (history
            .slice(-3)
            .map((i) => (i === 3 ? '后排' : 4 - i))
            .join('  ›  ') || '暂无'),
        48,
        326,
        17,
        '#c8d8f2',
        'left',
      );
      for (let i = 0; i < 4; i++) {
        const slot = attackerSlot(i),
          [x, y] = proj(team[slot].x, team[slot].y);
        const label =
          slot === setterSlot
            ? '补传'
            : i === 1 && decoy
              ? '佯攻'
              : availableAttack(i)
                ? routes[i]
                : '不可用';
        tag(x, y + 23, keys[i] + '  ' + label, availableAttack(i) ? yellow : '#a5b6cf');
      }
      const [px, py] = proj(opp[1].x, opp[1].y);
      const ty = py - (opp[1].jump ? 202 : 153);
      tag(px, ty, opp[1].n + ' 号 ' + rivalsShort[1], '#ffb8a7');
      shape(
        [
          [px - 7, ty + 18],
          [px + 7, ty + 18],
          [px, ty + 26],
        ],
        red,
      );
    } else {
      voiceBox(340, skillText());
      const preview = shotInfo(aim);
      const result = preview.result;
      if (!previewAttack()) txt('自己判断落点', 48, 278, 24, mint, 'left');
      else
        txt(
          {
            net: '会下网',
            block: rivalsShort[preview.blocker] + '封线',
            save: digReadout(preview),
            kill: '发现空当',
          }[result],
          48,
          278,
          26,
          result === 'kill' ? mint : result === 'save' ? yellow : red,
          'left',
        );
      txt(
        (blockCount(chosen) === 0 ? '空网' : blockCount(chosen) === 1 ? '单人拦网' : '双人拦网') +
          '   /   ' +
          (tip ? '轻吊' : '强扣'),
        48,
        325,
        17,
        '#c8d8f2',
        'left',
      );
    }
  }
  if (guarding()) guardHud();
  if (phase === 'cover') {
    const u = clamp(t / flight.d);
    box(490, 38, 460, 96, '#08162ff5', 13);
    txt(coverHit ? homeShort[3] + '扑出去了！' : '被拦回！按空格扑救', 720, 74, 27, yellow);
    box(529, 104, 382, 9, '#3e5068', 5);
    box(529, 104, 382 * (1 - u), 9, red, 5);
    const [x, y] = proj(coverX, 3.5);
    ring(x, y, 52, 16, yellow, 4);
  }
  if (phase === 'aim') {
    const left = Math.max(0, attackClock - t);
    const limited = Number.isFinite(left);
    const color = left < 0.75 ? red : left < 1.5 ? yellow : mint;
    box(27, 374, 265, 112, '#08172ef2', 14);
    txt('出手时间', 48, 404, 17, '#d5e2f8', 'left');
    txt(limited ? left.toFixed(1) + ' s' : '不限时', 270, 404, 21, color, 'right');
    box(48, 426, 222, 7, '#344962', 4);
    box(48, 426, 222 * (limited ? left / attackClock : 1), 7, color, 4);
    txt(limited ? '超时将托高球过网' : '看站位，找空当', 48, 459, 16, '#d5e2f8', 'left');
    if (marked >= 0 && previewAttack()) {
      const p = opp[marked + 3];
      const [u, v] = proj(p.x, p.y);
      ring(u, v, 39, 11, yellow, 3);
      tag(u, v + 27, rivalsShort[marked + 3] + ' · 守旧线', yellow);
    }
  }
  if (bannerTime > 0 && phase !== 'set' && phase !== 'result' && !counterActive()) {
    c.save();
    c.globalAlpha = clamp(bannerTime * 6);
    const bw = Math.max(342, banner.length * 24 + 46);
    box(720 - bw / 2, 24, bw, 60, '#0c172ef2', 9);
    txt(banner, 720, 55, 23, yellow);
    c.restore();
  }
  if (phase === 'result') {
    box(0, 0, W, H, '#06122745');
    let col = point ? mint : '#ff8d75';
    c.save();
    c.translate(720, 320);
    c.scale(0.92 + 0.08 * clamp(t * 6), 0.92 + 0.08 * clamp(t * 6));
    shape(
      [
        [-295, -65],
        [316, -65],
        [277, 68],
        [-331, 68],
      ],
      '#08172ff2',
    );
    shape(
      [
        [-295, -65],
        [316, -65],
        [311, -57],
        [-300, -57],
      ],
      col,
    );
    txt(
      defenseRally ? '训练   /   防反实战' : 'POINT   /   关键一分',
      0,
      -30,
      21,
      col,
    );
    txt(us + '  ∶  ' + them, 0, 23, 56, '#fff');
    c.restore();
  }
}
function draw() {
  if (serving()) return drawServe();
  c.save();
  if (incomingServe || phase === 'ready') frameReceivingCourt();
  if (shake) c.translate(Math.sin(time * 84) * shake, Math.cos(time * 73) * shake);
  c.drawImage(arena, 0, 0, W, H);
  if (focusLevel > 0.01) {
    c.save();
    c.globalAlpha = focusLevel;
    box(-160, -160, W + 320, H + 160, '#050f2966');
    const [x, y] = proj(team[3].x, team[3].y);
    const halo = c.createRadialGradient(x, y - 45, 0, x, y - 45, 230);
    halo.addColorStop(0, '#fff1a642');
    halo.addColorStop(1, '#fff1a600');
    box(0, 0, W, H, halo);
    c.restore();
  }
  if (phase === 'aim') {
    tile(-4.5, -9, 4.5, 0, '#00ffe81c', mint, 4);
    if (previewAttack())
      for (const [i, p] of opp.slice(3).entries()) {
        floorRing(p.x, p.y, backPlan[i].arm, '#ffbc3422', '#ffeb9166', 2);
      }
  }
  const composite = drawCourtPlayers();
  if (netPulse > 0) {
    const top = proj(0, 0, 2.43)[1],
      bt = top + 68;
    c.save();
    c.globalAlpha = clamp(netPulse);
    c.strokeStyle = '#9fffea';
    c.lineWidth = 3;
    for (let i = -7; i <= 7; i++) {
      const x = 720 + i * 51 + Math.sin(time * 34 + i) * netPulse * 9;
      line(x, top + 4, x + Math.sin(time * 42 + i) * netPulse * 12, bt, '#9fffea', 2.2);
    }
    c.restore();
  }
  if (phase === 'aim')
    for (let x of blocks) {
      if (Math.abs(x - routeX(chosen)) >= 1.04) continue;
      const [a, b] = proj(x, 0, 2.43);
      box(a - 35, b - 12, 70, 19, '#fb493b78', 5);
      line(a - 34, b - 4, a + 34, b - 4, '#ff5138', 5);
    }
  groundCue();
  relayCue(true);
  [...team].sort((a, b) => a.y - b.y).forEach(drawPlayer);
  if (composite) composite();
  if (guarding() && !serve?.practice) directionCue();
  relayCue(false);
  if (phase === 'aim') {
    const si = shotInfo(aim),
      col = !previewAttack()
        ? '#fff'
        : si.result === 'kill'
          ? mint
          : si.result === 'save'
            ? yellow
            : '#ff4b44';
    const [x, y] = proj(...aim);
    if (previewAttack() && si.result === 'save') {
      const p = opp[si.idx + 3];
      const [a, b] = proj(p.x, p.y),
        [px, py] = proj(...si.touch);
      c.setLineDash([6, 5]);
      line(a, b, px, py, '#ffdb56ce', 3);
      c.setLineDash([]);
      ring(px, py, 18, 7, yellow, 2);
    }
    arcPath(ball, [...aim, 0], si.arc, '#08142ada');
    c.save();
    c.translate(0, -2);
    arcPath(ball, [...aim, 0], si.arc, col);
    c.restore();
    ring(x, y, 24, 10, navy, 7);
    ring(x, y, 24, 10, col, 4);
    oval(x, y, 5, 5, col);
    if (previewAttack() && (si.result === 'block' || si.result === 'net')) {
      const [u, v] = proj(si.cross, 0, si.height);
      ring(u, v, 16, 16, '#ff4e39', 5);
    }
  }
  if (
    [
      'dig',
      'oppFlight',
      'spike',
      'toss',
      'receive',
      'cover',
      'miss',
      'counterPass',
      'counterSet',
      'counterHit',
      'counterDig',
      'counterBlock',
    ].includes(phase)
  )
    for (let i = 1; i < trail.length; i++) {
      let a = trail[i - 1],
        b = trail[i];
      line(a[0], a[1], b[0], b[1], 'rgba(255,250,189,' + i * 0.05 + ')', i * 1.85);
    }
  const [x, y, s] = proj(...ball),
    [bx, by] = proj(ball[0], ball[1]);
  if (phase !== 'ready') {
    const z = clamp(ball[2] / 3.5),
      r = 0.11 + 0.09 * z;
    floorRing(ball[0], ball[1], r * 1.38, '#10253d28');
    floorRing(ball[0], ball[1], r, 'rgba(11,26,45,' + (0.75 - 0.35 * z) + ')', '#ffffff78', 1.3);
  }
  const r = Math.max(14, s * 0.177);
  if (phase === 'ready' || phase === 'read' || phase === 'aim')
    ring(x, y, r + 6 + Math.sin(time * 5) * 2, r + 6 + Math.sin(time * 5) * 2, '#fff9', 2);
  if (focusLevel > 0.08) {
    c.save();
    c.globalAlpha = focusLevel;
    ring(x, y, r + 6, r + 6, '#fffada', 3);
    c.restore();
  }
  drawBall(
    x,
    y,
    r,
    phase === 'oppFlight'
      ? t * (incomingServe.drift ? 0.42 : 14)
      : time * (phase === 'aim' || phase === 'ready' || phase === 'oppToss' ? 0.6 : 6),
  );
  if (flash > 0) {
    c.save();
    c.globalAlpha = clamp(flash * 4);
    const [fxp, fyp] = proj(...(phase === 'aim' && aim ? aim : ball));
    ring(fxp, fyp, 48 + flash * 120, 18 + flash * 45, '#fff7c7', 4);
    c.restore();
  }
  for (let f of fx)
    line(
      f.x,
      f.y,
      f.x + f.u * 0.06,
      f.y + f.v * 0.06,
      'rgba(255,245,160,' + clamp(f.life * 6) + ')',
      4,
    );
  if (['aim', 'spike'].includes(phase)) speedLines(phase === 'aim' ? 0.38 : clamp(1 - t * 4));
  c.restore();
  hud();
}
newGame(ch);
updatePlayers(0.1);
// 改变窗口大小会清空画布。暂停时没有逐帧重绘，需要补画一次。
window.addEventListener('resize', () => {
  if (stopped) draw();
});
let last = performance.now();
function animate(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!stopped) {
    tick(dt);
    draw();
  }
  mixCrowd();
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
