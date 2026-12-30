// 预览与实战使用同一套排阵和随机序列，只有实战会消耗随机数。
let preview;
function preparePreview(mode) {
  const random = previewRandom();
  const receiving = mode === 'receive';
  const away = receiving ? incomingRound(selection.away, random) : selection.away || 1;
  arrange(mode, selection.home, away);
  const home = guys(near, false), rivals = guys(far, true);
  if (receiving) placeReception(home, rivals, incomingOpening(random));
  else placeService(home, rivals, random);
  preview = { mode, home, rivals, camera: receiving ? 1 : 0 };
}
function changePreview(mode) {
  if (phase !== 'ready' || stopped || mode === preview.mode) return;
  const camera = preview.camera;
  preparePreview(mode);
  preview.camera = camera;
  // 保留同一球员的起点。换人时从场边跑入，避免交换球衣号。
  const from = (old, targets) => targets.map((target) => {
    const start = old.find((p) => p.n === target.n);
    return { ...target, x: start?.x ?? -5.1, y: start?.y ?? (target.away ? -6 : 6) };
  });
  team = from(team, preview.home);
  opp = from(opp, preview.rivals);
  setterSlot = homeSix.setter;
  updatePreview(0);
  previewCaption();
}
function updatePreview(dt, instant = false) {
  const receiving = preview.mode === 'receive';
  const amount = instant ? 1 : 1 - Math.exp(-dt * 8);
  preview.camera = lerp(preview.camera, receiving ? 1 : 0, amount);
  function shift(p, to) {
    const settled = instant || Math.hypot(p.x - to.x, p.y - to.y) < 0.005;
    p.x = settled ? to.x : lerp(p.x, to.x, amount);
    p.y = settled ? to.y : lerp(p.y, to.y, amount);
    const running = Math.hypot(p.x - to.x, p.y - to.y) > 0.06;
    p.step = running ? Math.sin(time * 20) : 0;
    p.lean = clamp((to.x - p.x) * 0.3, -0.6, 0.6);
    p.crouch = (p.away === receiving ? 0.26 : p.front ? 0.4 : 0.72)
      + 0.045 * Math.sin(time * 3 + p.n);
  }
  team.forEach((p, i) => shift(p, preview.home[i]));
  opp.forEach((p, i) => shift(p, preview.rivals[i]));
  const server = receiving ? opp[awaySix.server] : team[homeSix.server];
  Object.assign(server, { pose: 'serve', lift: 0, load: 0, crouch: 0.08 });
  ball = receiving
    ? [server.x - 0.36, server.y, 1.24]
    : [server.x - 0.53, server.y - 0.24, 1.12];
}
function previewCaption() {
  const receiving = preview.mode === 'receive';
  $('step').textContent = '乌野 R' + homeSix.round + '  /  ' + homeShort[1] + '前排  ·  ' + homeShort[3] + '主防';
  $('hint').textContent = '悬停预览阵型，点击开球。按 L 调整双方轮次。';
  for (const b of $('actions').querySelectorAll('.opening'))
    b.classList.toggle('previewing', b.dataset.key === (receiving ? 'E' : 'R'));
}
function openingUI() {
  const servingSix = rotation('home', selection.home, true);
  const awayRound = incomingRound(selection.away, previewRandom());
  const receiver = rotation('home', selection.home, false).slots[3];
  const awayServer = rotation('away', awayRound, true).positions[0];
  info(
    '', chapters[ch].name, '',
    btn('R', '乌野发球', servingSix.positions[0].short + '发球 · ' + servingSix.slots[3].short + '主防', 'opening') +
      btn('E', '乌野接发', awayServer.short + '发球 · ' + receiver.short + '主防', 'opening') +
      btn('T', '防守专项', '7 组训练', 'training') +
      btn('F', '发球专项', '3 组训练', 'training'),
  );
  previewCaption();
}
for (const event of ['pointerover', 'focusin']) {
  $('actions').addEventListener(event, (e) => {
    const key = e.target.closest('.opening')?.dataset.key;
    if (key) changePreview(key === 'R' ? 'serve' : 'receive');
  });
}
