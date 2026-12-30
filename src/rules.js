// 纯规则层。球场单位为米，屏幕坐标为逻辑像素。浏览器与 Node 测试共用这份实现。
const perspective = { originX: 720, originY: 316, width: 78, depth: 23.2, height: 70, slope: 0.033 };

function proj(x, y, z = 0) {
  const p = perspective;
  const divisor = 1 - y * p.slope;
  const scale = p.width / divisor;
  return [p.originX + x * scale, p.originY + (y * p.depth - z * p.height) / divisor, scale];
}

// 只能反解地面位置。空中球的高度不明，无法直接从像素反推出其纵深。
function floorXY(x, y) {
  const p = perspective;
  const dy = y - p.originY;
  const depth = dy / (p.depth + p.slope * dy);
  return [((x - p.originX) * (1 - p.slope * depth)) / p.width, depth];
}

// 0 漏接，1 离网，2 半到位，3 到位。触及半径含边界，品质阈值取严格小于。
function gradePass({ distance, radius, speed, dive, outside, limits }) {
  if (!(radius > 0 && distance >= 0 && distance <= radius)) return 0;
  if (dive) return !dive.extended && distance < 0.55 && dive.age < 0.49 ? 2 : 1;
  // 将移动速度折算为位置误差。经验系数单位为秒，鼓励提前到位后制动。
  const error = distance + 0.038 * speed;
  if (outside) {
    if (error < limits.perfect * 0.65 && speed < 1.1) return 3;
    return error < limits.good * 0.83 && speed < 3.6 ? 2 : 1;
  }
  return error < limits.perfect ? 3 : error < limits.good ? 2 : 1;
}

// 已经过滤掉不合法的路线。把 [0,1) 上的随机数映射到各候选项的权重区间。
// 随机源由调用者传入，便于重放和边界测试。
function pickWeighted(items, weight, random) {
  const weights = items.map(weight);
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (!Number.isFinite(total) || total <= 0 || weights.some((w) => w < 0))
    throw RangeError('候选权重需非负且总和为正');
  let roll = random() * total;
  let last;
  for (let i = 0; i < weights.length; i++) {
    if (!weights[i]) continue;
    last = items[i];
    if ((roll -= weights[i]) < 0) return last;
  }
  return last; // 浮点舍入时也不选择零权重项。
}

function canAttack({ route, grade, setter, primary = 4, decoy }) {
  if (!Number.isInteger(route) || route < 0 || route > 3 || !grade) return false;
  if (route === 1) return grade >= 2 && setter === primary && !decoy;
  if (route === 3) return grade === 3 && setter === primary;
  return true;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { proj, floorXY, gradePass, pickWeighted, canAttack };
}
