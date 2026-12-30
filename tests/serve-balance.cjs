// 与 v1.2.0 试玩后对照使用同一批站位、目标和种子。可传入历史 HTML。
const { launch, entry } = require('../scripts/check-entry.cjs');
const assert = require('node:assert/strict');
(async () => {
  const b = await launch();
  try {
    const page = await b.newPage();
    await page.addInitScript(() => (window.requestAnimationFrame = () => 0));
    await page.goto(entry);
    const data = await page.evaluate(() => {
      on = false;
      Object.assign(prefs, presets[1]);
      const rows = [];
      for (const [label, x, y] of [
        ['默认', 1.56, -6.35],
        ['中深', 0, -8],
        ['左短缝', -1.5, -3.2],
        ['左深缝', -1.5, -8.3],
        ['左中', -3, -7],
        ['左底角', -4.1, -8.5],
        ['右短缝', 1.5, -3.2],
      ])
        for (const power of [false, true]) {
          const row = {
            label,
            power,
            ace: 0,
            fault: 0,
            poor: 0,
            backup: 0,
            eligible: 0,
            middle: 0,
            free: 0,
            pin: 0,
            touch: 0,
            block: 0,
            front: 0,
          };
          for (let i = 0; i < 200; i++) {
            seed = 3510 + 387 * i;
            beginServe();
            serve.power = power;
            serve.target = [x, y];
            serve.release = serveBeat;
            serve.contact = serveBeat + 0.095;
            strikeServe();
            if (serve.result !== 'pass') {
              row[serve.result === 'ace' ? 'ace' : 'fault']++;
              continue;
            }
            const advance = () => {
              const prev = phase;
              for (let n = 0; n < 120 && phase === prev; n++) tick(0.02);
              if (prev === phase) throw Error(phase);
            };
            advance();
            if (phase !== 'counterPass') throw Error(phase);
            if (counter.quality < 0.47) row.poor++;
            if (counter.passer === 2) row.backup++;
            const quick =
              counter.pressure?.quick ?? (counter.quality >= 0.62 && counter.setter[1] > -3);
            if (quick) row.eligible++;
            if (counter.first < 3) row.front++;
            advance();
            if (counter.pressure?.pin) {
              row.pin++;
              if (Math.sign(team[1].x) !== counter.pressure.pin || Math.abs(team[1].x) < 1.5)
                throw Error('中拦未提前移动');
            }
            if (counter.id === 'middle') row.middle++;
            if (counter.id === 'free') row.free++;
            if (phase === 'counterSet') advance();
            if (phase !== 'counterHit') throw Error(phase);
            if (counter.pressure?.free && team.slice(0, 3).some((player) => player.y < 2))
              throw Error('机会球未退防');
            if (counter.fromServe && counter.id !== 'kenma') {
              const p = opp[counter.attacker];
              if (Math.hypot(p.x - counter.contact[0], p.y - counter.contact[1]) > 0.05)
                throw Error('攻手未到位 ' + counter.id);
            }
            advance();
            if (counter.touch) row.touch++;
            if (phase === 'counterBlock') row.block++;
          }
          rows.push(row);
        }
      return rows;
    });
    console.table(data);
    if (!process.argv[2]) {
      const [control, strong, center, centerPower, , short, , deep, , , , corner] = data;
      assert.ok(strong.poor > control.poor && strong.eligible < control.eligible);
      assert.equal(center.backup, 200);
      assert.ok(
        center.eligible > 0 && center.eligible < 100 && centerPower.eligible < center.eligible,
      );
      assert.ok(short.front > 0 && short.front < 200 && short.free + short.ace < 80);
      assert.ok(deep.pin > 0 && deep.poor > strong.poor);
      assert.ok(corner.fault > 0 && corner.ace < 60);
      for (const row of data) assert.ok(row.ace + row.free + row.block < 160, '单一落点收益过高');
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
