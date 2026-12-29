const { launch, entry, screenshot } = require('../scripts/check-entry.cjs');
const assert = require('node:assert/strict');

(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.addInitScript(() => (window.requestAnimationFrame = () => 0));
    await p.goto(entry);
    const snap = async (name) => {
      await p.evaluate(() => draw());
      await p.screenshot({ path: screenshot(name) });
    };
    const summary = await p.evaluate(() => {
      on = false;
      Object.assign(prefs, presets[1]);
      const go = (...stages) => {
        for (let n = 0; n < 500; n++) {
          if (stages.includes(phase)) return;
          tick(0.016);
        }
        throw Error('等待超时 ' + phase);
      };
      const setup = (s, i) => {
        seed = s;
        newGame(0);
        startPlay();
        guard.dest = land;
        go('set');
        choose(i);
        go('aim');
      };
      let saved = 0,
        dives = 0,
        chased = 0;
      const agents = new Set();
      let sample;
      for (let i = 0; i < 96; i++) {
        setup(710 + 151 * i, i % 4);
        const origin = opp.slice(3).map((p) => [p.x, p.y]);
        const soft = i % 8 >= 4;
        tip = soft;
        // 预览时来回移动鼠标，不能让对手在出手前追着光标跑。
        aim = [3.8, -8];
        tick(0.05);
        aim = [-3.8, -2.2];
        tick(0.05);
        if (opp.slice(3).some((p, j) => p.x !== origin[j][0] || p.y !== origin[j][1]))
          throw Error('提前读鼠标');
        let dest;
        for (let j = 0; j < 90; j++) {
          const xy = [(j % 10) * 0.94 - 4.22, -8.75 + Math.floor(j / 10) * 0.86];
          const r = shotInfo(xy);
          if (r.result === 'save' && r.dist > 1.1) {
            dest = xy;
            break;
          }
        }
        if (!dest) continue;
        smash(dest);
        const { idx, plans, touch } = shot;
        const who = opp[idx + 3],
          plan = plans[idx];
        const locked = JSON.stringify(shot);
        tick(0.05);
        if (who.x !== plan.from[0] || who.y !== plan.from[1]) throw Error('忽略反应延迟');
        while (phase === 'spike') {
          const x = who.x,
            y = who.y;
          tick(0.016);
          if (Math.hypot(who.x - x, who.y - y) > plan.pace * 0.016 + 1e-6) throw Error('防守瞬移');
        }
        if (phase !== 'counterPass' || counter.first !== idx + 3 || locked !== JSON.stringify(shot))
          throw Error('截球人或球路改变');
        if (
          Math.hypot(who.x - touch[0], who.y - touch[1]) > plan.arm + 1e-6 ||
          Math.abs(ball[2] - 0.65) > 1e-6
        )
          throw Error('手臂够不到球');
        agents.add(rivalsShort[idx + 3]);
        if (who.dive > 0) dives++;
        if (soft) chased++;
        saved++;
        if (!sample && shot.dist / shot.saveRadius > 0.84)
          sample = { s: 710 + 151 * i, route: i % 4, soft, dest };
      }
      // 固定随机序列，验证改变旧落点只会影响本分盯防，不会污染下一分。
      setup(7, 0);
      const again = seed;
      previousShot = null;
      prepareDefense(0);
      const unmarked = backPlan[0].y;
      seed = again;
      previousShot = [-4, -8.8];
      prepareDefense(0);
      if (marked !== 0 || backPlan[0].y >= unmarked) throw Error('盯防没有向旧落点移动');
      setup(7, 0);
      if (marked !== -1 || previousShot !== null) throw Error('盯防跨分残留');
      for (const route of [0, 1, 2, 3]) {
        setup(7, route);
        go('spike');
        if (!shot.late || shot.result !== 'save') throw Error('超时未安全回球');
        go('counterPass');
      }
      if (!sample) throw Error('没有扑救样本');
      setup(sample.s, sample.route);
      tip = sample.soft;
      aim = sample.dest;
      ui();
      return { saved, dives, chased, agents: [...agents], sample };
    });
    console.log('Attack checks', summary);
    assert.ok(summary.saved > 65 && summary.dives > 0 && summary.chased > 20);
    assert.equal(summary.agents.length, 3);
    await snap('attack');
    await p.evaluate(() => {
      smash(aim);
      while (t < flight.d * 0.87) tick(0.01);
    });
    await snap('pursuit');
    await p.evaluate(() => {
      newGame(0);
      seed = 7;
      startPlay();
      guard.dest = land;
      for (let i = 0; phase !== 'set' && i < 500; i++) tick(0.016);
      choose(3);
      for (let i = 0; phase !== 'aim' && i < 500; i++) tick(0.016);
      tick(0.32);
    });
    await p.keyboard.press('Escape');
    assert.ok(
      await p.evaluate(() => {
        const before = t;
        tick(10);
        return stopped && before === t && phase === 'aim';
      }),
    );
    await p.keyboard.press('Escape');
    await p.keyboard.press('g');
    await p.locator('[data-do="opt-clock-3"]').click();
    await snap('attack-settings');
    await p.locator('[data-do="resume"]').click();
    assert.ok(
      await p.evaluate(() => {
        tick(10);
        return phase === 'aim' && attackClock === Infinity;
      }),
    );
    await p.keyboard.press('g');
    await p.locator('[data-do="opt-clock-2"]').click();
    await p.locator('[data-do="resume"]').click();
    assert.ok(await p.evaluate(() => Number.isFinite(attackClock) && t === 0));
    await p.keyboard.press('a');
    assert.ok(await p.evaluate(() => phase === 'spike' && !shot.late));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
