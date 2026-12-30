const test = require('node:test');
const assert = require('node:assert/strict');
const { proj, floorXY, gradePass, pickWeighted, canAttack } = require('../src/rules.js');

test('球场边线、纵深与界外追球的地面坐标可逆', () => {
  for (const x of [-5.2, -4.5, 0, 2.15, 4.5, 5.2]) {
    for (const y of [-9, -3, 0, 3, 9, 10]) {
      const [u, v] = proj(x, y);
      const [a, b] = floorXY(u, v);
      assert.ok(Math.hypot(a - x, b - y) < 1e-9);
    }
  }
  assert.deepEqual(floorXY(720, 316), [0, 0]);
  assert.ok(proj(0, 3, 2)[1] < proj(0, 3)[1]);
});

const grade = (options) =>
  gradePass({ distance: 0, radius: 1.2, speed: 0, limits: { perfect: 0.65, good: 0.99 }, ...options });
test('可触及边界计入救球，品质阈值本身归入下一档', () => {
  for (const [distance, expected] of [
    [0, 3],
    [0.649, 3],
    [0.65, 2],
    [0.99, 1],
    [1.2, 1],
    [1.201, 0],
    [-1, 0],
    [NaN, 0],
  ]) {
    assert.equal(grade({ distance }), expected);
  }
  assert.equal(grade({ radius: 0 }), 0);
});
test('同样的距离，提前制动能改善一传', () => {
  assert.equal(grade({ distance: 0.55 }), 3);
  assert.equal(grade({ distance: 0.55, speed: 4 }), 2);
});
test('场外救球的速度和误差限制更严格', () => {
  assert.equal(grade({ outside: true, distance: 0.3 }), 3);
  assert.equal(grade({ outside: true, distance: 0.5 }), 2);
  assert.equal(grade({ outside: true, speed: 1.1 }), 2);
  assert.equal(grade({ outside: true, speed: 3.6 }), 1);
});
test('鱼跃有时效，单手极限救球只能离网', () => {
  assert.equal(grade({ dive: { age: 0.48 }, distance: 0.54 }), 2);
  assert.equal(grade({ dive: { age: 0.49 } }), 1);
  assert.equal(grade({ dive: { age: 0.3 }, distance: 0.55 }), 1);
  assert.equal(grade({ dive: { age: 0.3, extended: true } }), 1);
  assert.equal(grade({ dive: { age: 0.3 }, radius: 0 }), 0);
});
const routes = (grade, setter = 4, decoy = false) =>
  [-1, 0, 1, 2, 3, 4].filter((route) => canAttack({ route, grade, setter, decoy }));
test('副攻佯攻后不能再打本次快攻，F 后攻需要主二传和到位球', () => {
  assert.deepEqual(routes(0), []);
  assert.deepEqual(routes(1), [0, 2]);
  assert.deepEqual(routes(2), [0, 1, 2]);
  assert.deepEqual(routes(3), [0, 1, 2, 3]);
  assert.deepEqual(routes(3, 4, true), [0, 2, 3]);
  for (const setter of [1, 5]) assert.deepEqual(routes(3, setter), [0, 2]);
});
test('加权抽样在区间边界换项，跳过所有零权重项', () => {
  const choose = (u) =>
    pickWeighted(
      ['A', 'B', 'C', 'D', 'E'],
      (_, i) => [0, 1, 0, 3, 0][i],
      () => u,
    );
  assert.deepEqual([0, 0.249, 0.25, 0.25, 0.999].map(choose), ['B', 'B', 'D', 'D', 'D']);
});
test('拒绝无候选、负权、非有限权或全零权重', () => {
  for (const weights of [[], [0, 0], [3, -1], [Infinity], [NaN, 1]]) {
    assert.throws(
      () =>
        pickWeighted(
          weights,
          (w) => w,
          () => 0,
        ),
      RangeError,
    );
  }
});
