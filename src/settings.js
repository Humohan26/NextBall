// 提示、容错、时间与对手各自独立。空间标记不受设置影响。
const tuning = [
  { angle: 20, buffer: 0.2, brake: 65, perfect: 0.65, good: 0.99 },
  { angle: 12, buffer: 0.12, brake: 58, perfect: 0.6, good: 0.95 },
  { angle: 5, buffer: 0.06, brake: 50, perfect: 0.54, good: 0.9 },
];
const presets = [
  { control: 0, tempo: 0, clock: 0, ai: 0, hints: 0, attack: 0, cover: 0 },
  { control: 1, tempo: 1, clock: 1, ai: 1, hints: 1, attack: 0, cover: 1 },
  { control: 2, tempo: 2, clock: 2, ai: 2, hints: 2, attack: 1, cover: 1 },
];
const options = [
  ['control', '操作容错', ['宽松', '适中', '精细']],
  ['tempo', '防守节奏', ['舒缓', '适中', '紧凑', '原速']],
  ['clock', '出手时间', ['从容', '标准', '快速', '不限时']],
  ['ai', '音驹战术', ['基础', '均衡', '找空当']],
  ['hints', '跑位提示', ['箭头和按键', '紧急时提示', '只看接球圈']],
  ['attack', '进攻预览', ['标出空当', '仅看球路']],
  ['cover', '拦回保护', ['等我按下', '限时扑救']],
];
const prefs = { ...presets[0], ai: 1 };
try {
  const saved = JSON.parse(localStorage.getItem('nextball-v13') || '{}');
  for (const [k, , labels] of options)
    if (Number.isInteger(saved[k]) && labels[saved[k]]) prefs[k] = saved[k];
} catch {}
const tuningNow = () => tuning[prefs.control];
const tempoIndex = () => (drill?.kind === 4 ? 3 : prefs.tempo);
const tempoFactor = () => [1, 2 / 3, 1 / 3, 0][tempoIndex()];
const previewAttack = () => !prefs.attack;
function settings() {
  const buttons = (name, labels, active) =>
    labels
      .map(
        (label, i) =>
          '<button data-do="opt-' +
          name +
          '-' +
          i +
          '" aria-pressed="' +
          (i === active) +
          '">' +
          label +
          '</button>',
      )
      .join('');
  const selected = presets.findIndex((p) => Object.keys(p).every((k) => prefs[k] === p[k]));
  const lines = options
    .map(
      ([k, label, labels]) =>
        '<div class="setting"><b>' + label + '</b>' + buttons(k, labels, prefs[k]) + '</div>',
    )
    .join('');
  const a = tuningNow();
  panel(
    '比赛设置',
    '<div class="presets">' +
      buttons('preset', ['休闲', '标准', '竞技'], selected) +
      '</div>' +
      lines +
      '<div class="explain">方向修正 ' +
      a.angle +
      '°　鱼跃缓冲 ' +
      Math.round(a.buffer * 1000) +
      ' ms　·　' +
      (drill?.kind === 4
        ? '本组固定原速，节奏设置在退出后生效。'
        : '接球点、触球范围和队友分工始终显示。') +
      '</div>',
    [
      ['resume', phase === 'ready' ? '回到主场' : '继续'],
      ['default', '恢复默认'],
    ],
  );
}
function changeSetting(key) {
  const oldClock = prefs.clock;
  if (key === 'default') Object.assign(prefs, presets[0], { ai: 1 });
  else {
    const [, name, i] = key.split('-');
    if (name === 'preset') Object.assign(prefs, presets[i]);
    else prefs[name] = Number(i);
  }
  if (oldClock !== prefs.clock && ['toss', 'aim'].includes(phase)) {
    const next = windowSeconds(chosen, pass, prefs.clock);
    // 设置中改档保留已用的时间比例，暂停不会重置倒计时。
    if (phase === 'aim') t = Number.isFinite(next) ? next * (t / attackClock) : 0;
    attackClock = next;
  }
  try {
    localStorage.setItem('nextball-v13', JSON.stringify(prefs));
  } catch {}
  settings();
}
