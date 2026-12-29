// 复现旧打法，同时把接球和攻击分开测，避免用“第一球更难”掩盖必胜落点。
const assert = require('node:assert/strict');
const { launch, entry } = require('../scripts/check-entry.cjs');
(async () => {
  const b = await launch();
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 810 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.addInitScript(() => (window.requestAnimationFrame = () => 0));
    await p.goto(entry);
    const rows = await p.evaluate(() => {
      on = false;
      const go = (...until) => {
        let n = 400;
        while (!until.includes(phase) && --n) tick(0.016);
        if (!n) throw Error('卡在 ' + phase);
      };
      const key = (k, down) =>
        window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k }));
      const press = (k) => {
        key(k, true);
        key(k, false);
      };
      return presets.map((preset, level) => {
        Object.assign(prefs, preset);
        const openings = {},
          fixed = {},
          perfect = {},
          saves = {},
          choices = {};
        const grid = new Map();
        let ready = 0;
        const add = (table, k) => (table[k] = (table[k] || 0) + 1);
        for (let i = 0; i < 300; i++) {
          const start = () => {
            seed = 3510 + 387 * i;
            newGame(0);
            press(' ');
          };
          start();
          key('w', true);
          go('result', 'set');
          key('w', false);
          add(openings, openingName);
          // W 按到接球结束。F 不可用时，A 只会传给东峰，不能算首攻得分。
          if (phase === 'set' && availableAttack(3)) {
            ready++;
            press('f');
            go('aim');
            press('a');
            go('cover', 'result', 'counterPass');
            if (phase === 'result' && won) add(fixed, 'FA');
          }
          for (const route of ['A', 'S', 'D', 'F']) {
            start();
            guard.dest = land;
            go('set');
            if (pass !== 3) throw Error('正确跑位仍无法到位 ' + openingName);
            press(route);
            go('aim');
            const before = seed;
            for (const [k, x] of [
              ['A', -3.8],
              ['S', 0],
              ['D', 3.8],
            ]) {
              const id = route + k;
              const result = shotInfo([x, -8.45]).result;
              perfect[id] ??= 0;
              if (result === 'kill') add(perfect, id);
              if (result === 'save') add(saves, id);
            }
            // 仅从进攻预览中找一个空当，测试有无主动选择的余地。
            if (
              [-4, -2, 0, 2, 4].some((x) =>
                [-8.6, -5.5, -3.3].some((y) => shotInfo([x, y]).result === 'kill'),
              )
            )
              add(choices, route);
            // 竞技档加测 21 × 20 个鼠标落点，排除只把必胜位置挪到角落的情况。
            if (level === 2 && i < 120) {
              for (const soft of [false, true]) {
                tip = soft;
                for (let a = 0; a < 21; a++)
                  for (let b = 0; b < 20; b++) {
                    const id = route + '-' + Number(soft) + '-' + a + '-' + b;
                    const result = shotInfo([-4.45 + a * 0.445, -8.95 + b * 0.45]).result;
                    grid.set(id, (grid.get(id) || 0) + Number(result === 'kill'));
                  }
              }
            }
            if (before !== seed) throw Error('预览消耗了随机数');
          }
        }
        return {
          level,
          openings,
          ready,
          fixed,
          perfect,
          saves,
          choices,
          gridCount: grid.size,
          gridMax: Math.max(0, ...grid.values()),
        };
      });
    });
    console.log(JSON.stringify(rows, null, 2));
    for (const row of rows) {
      assert.equal(Object.keys(row.openings).length, 6);
      assert.ok(row.ready > 0 && row.ready < 240);
      assert.ok((row.fixed.FA || 0) < row.ready);
      if (row.level === 2) {
        assert.equal(row.gridCount, 3360);
        assert.ok(row.gridMax < 120);
      }
      for (const score of Object.values(row.perfect)) assert.ok(score > 0 && score < 300);
      for (const id of ['FA', 'FD', 'AD', 'DA']) {
        assert.ok(row.perfect[id] > 0 && row.perfect[id] < 285 && row.saves[id] > 0, id);
      }
      for (const route of 'ASDF') {
        assert.ok(row.choices[route] > 150, route);
        assert.ok(
          ['A', 'S', 'D'].some((k) => row.perfect[route + k] > 0),
          route,
        );
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
