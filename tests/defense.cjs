const { launch, entry, screenshot } = require('../scripts/check-entry.cjs');
const assert = require('node:assert/strict');
(async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } }),
      errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => (window.requestAnimationFrame = () => 0));
    await page.goto(entry);
    const capture = async (name) => {
      await page.evaluate(() => draw());
      await page.screenshot({ path: screenshot(name) });
    };
    // 同一开局验证未到位、完美、跑过头。只看接球圈时也必须保留这两种标记。
    for (const hints of [0, 2]) {
      await page.evaluate((h) => {
        newGame(0);
        seed = 7;
        prefs.hints = h;
        startPlay();
      }, hints);
      assert.ok(
        await page.evaluate(() => cue().col === approach && cue().ready === 0 && !cue().perfect),
      );
      if (!hints) await capture('cue-approach');
      await page.keyboard.down('w');
      await page.evaluate(() => {
        for (let i = 0; i < 50; i++) tick(0.01);
      });
      await page.keyboard.up('w');
      assert.ok(
        await page.evaluate(() => cue().perfect && cue().col === perfectGold && cue().ready === 3),
      );
      if (!hints) await capture('cue-perfect');
      await page.keyboard.down('a');
      await page.evaluate(() => {
        for (let i = 0; i < 40; i++) tick(0.01);
      });
      await page.keyboard.up('a');
      assert.ok(await page.evaluate(() => !cue().perfect && cue().ready === 0));
    }
    await page.evaluate(() => {
      newGame(0);
      prefs.hints = 0;
      draw();
    });
    const click = (name) => page.locator('[data-do="' + name + '"]').click();
    // 提前按住 W，进入防守后应当起跑。离开防守后仍按着，不应触发传球。
    await page.evaluate(() => {
      startPlay();
      phaseTo('spike');
    });
    await page.keyboard.down('w');
    assert.equal(await page.evaluate(() => held.size), 0);
    await page.keyboard.down('a');
    await page.evaluate(() => phaseTo('read'));
    assert.ok(await page.evaluate(() => held.has('W') && held.has('A')));
    await page.keyboard.up('a');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => held.size), 0);
    await page.keyboard.press('Escape');
    assert.ok(await page.evaluate(() => held.has('W')));
    await page.keyboard.up('w');
    await page.keyboard.down('s');
    await page.evaluate(() => {
      pass = 3;
      phaseTo('set');
    });
    await page.keyboard.down('s');
    assert.ok(await page.evaluate(() => phase === 'set' && chosen === -1 && !held.size));
    await page.keyboard.up('s');
    // 暂停时改变窗口大小，球场画面应当保留。
    await page.evaluate(() => {
      newGame(0);
      pause();
    });
    await page.setViewportSize({ width: 1100, height: 700 });
    await page.waitForFunction(
      () => Math.abs($('game').getBoundingClientRect().width - 1100) < 1,
      null,
      { polling: 25, timeout: 3000 },
    );
    assert.ok(
      await page.evaluate(() => c.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3] > 0),
    );
    await page.setViewportSize({ width: 1366, height: 768 });
    await click('resume');
    await page.locator('#settings').click();
    for (const i of [0, 1, 2]) {
      await click('opt-preset-' + i);
      assert.ok(
        await page.evaluate((i) => Object.keys(prefs).every((k) => prefs[k] === presets[i][k]), i),
      );
    }
    await click('opt-control-0');
    await click('opt-tempo-3');
    await capture('settings');
    await click('resume');
    await page.reload();
    assert.ok(
      await page.evaluate(
        () =>
          prefs.control === 0 &&
          prefs.ai === 2 &&
          prefs.tempo === 3 &&
          prefs.hints === 2 &&
          !previewAttack(),
      ),
    );
    await page.keyboard.press('t');
    await click('lesson5');
    const until = (ph, ratio = 0) =>
      page.evaluate(
        ([ph, ratio]) => {
          let n = 900;
          while ((phase !== ph || (ratio && t < ratio * flight.d)) && --n) tick(0.01);
          if (!n) throw Error(phase + ' -> ' + ph);
          draw();
        },
        [ph, ratio],
      );
    await until('counterHit', 0.3);
    assert.ok(await page.evaluate(() => cue() && !cue().show && playRate(0.1) === 1));
    await until('counterDig', 0.09);
    await capture('deflect');
    assert.ok(
      await page.evaluate(
        () => counter.touch && counter.outside && cue() && !cue().show && playRate(0.4) === 1,
      ),
    );
    const xy = await page.evaluate(() => {
      const [x, y] = proj(...counter.target.slice(0, 2)),
        r = canvas.getBoundingClientRect();
      return [r.left + (x * r.width) / W, r.top + (y * r.height) / H];
    });
    await page.mouse.click(...xy);
    assert.ok(await page.evaluate(() => guard.dest[0] < -4.5));
    await until('counterDig', 0.77);
    await capture('sideline');
    await until('receive', 0.4);
    assert.ok(await page.evaluate(() => pass === 3 && relay.wide && !relay.stretch && setterSlot === 4));
    await page.keyboard.press('Escape');
    await click('home');
    await page.keyboard.press('g');
    await click('default');
    await click('resume');
    const summary = await page.evaluate(() => {
      on = false;
      const verify = (v, k) => {
        if (!v) throw Error(k);
      };
      for (const x of [-5.8, -2.1, 0, 4.5])
        for (const y of [0.7, 3, 5.85, 9.5])
          for (const [dx, dy] of unitCircle) {
            const [a, b] = floorXY(...proj(x + dx * 1.2, y + dy * 1.2));
            verify(Math.abs(Math.hypot(a - x, b - y) - 1.2) < 1e-10, 'projection');
          }
      const go = (...states) => {
        let n = 700;
        while (!states.includes(phase) && --n) tick(0.016);
        verify(n, 'stuck ' + phase);
      };
      const found = {},
        modes = [],
        styles = {};
      for (let mode = 0; mode < 3; mode++) {
        const totals = { outside: 0, saved: 0, blocks: 0 };
        for (let i = 0; i < 180; i++) {
          seed = 710 + i * 151;
          newGame(0);
          Object.assign(prefs, presets[mode]);
          startPlay();
          guard.dest = land;
          go('set');
          choose(i % 4);
          go('aim');
          tip = !!(i % 2);
          let dest;
          for (let k = 0; k < 480; k++) {
            const xy = [rand() * 9 - 4.5, -9 * rand()];
            if (shotInfo(xy).result === 'save') {
              dest = xy;
              break;
            }
          }
          if (!dest) continue;
          smash(dest);
          go('counterHit');
          verify(cue() && targetNow() === counter.target, 'forecast');
          const locked = [...counter.target];
          held.add('W');
          tick(0.02);
          held.clear();
          verify(
            counter.target.every((v, k) => v === locked[k]),
            'retarget during flight',
          );
          go('counterDig', 'counterBlock');
          if (phase === 'counterBlock') {
            totals.blocks++;
            continue;
          }
          verify(cue() && cue().a === counter.target, 'marker');
          if (!counter.outside) continue;
          verify(counter.touch && counter.owner === 3, 'outside without block');
          totals.outside++;
          if (totals.outside % 2) guard.dest = counter.target;
          else {
            while (phase === 'counterDig' && secondsLeft() > 0.46) tick(0.01);
            dive();
          }
          go('receive', 'result');
          if (phase === 'result') continue;
          totals.saved++;
          verify(relay.wide && setterSlot !== receiveSlot, 'relay');
          go('set');
          verify(
            !guard.dive && Math.hypot(team[setterSlot].x - ball[0], team[setterSlot].y - ball[1]) < 0.1,
            'setter arrival',
          );
          const key = setterSlot + '-' + pass;
          found[key] = (found[key] || 0) + 1;
          if (relay.stretch)
            verify(
              !availableAttack(1) && !availableAttack(3) && availableAttack(0) && availableAttack(2),
              'invalid attack',
            );
          choose(2);
          go('aim');
          verify(team[2].jump > 0.8, 'next attack');
        }
        modes.push(totals);
      }
      Object.assign(prefs, presets[0], { ai: 1 });
      for (const [dx, dy] of [
        [0, -0.97],
        [0.91, 0],
        [0, 0.9],
      ]) {
        newGame(0);
        startPlay();
        go('dig');
        team[3].x = land[0] - dx;
        team[3].y = land[1] - dy;
        while (phase === 'dig' && t / flight.d < 0.94) tick(0.01);
        const p = team[3];
        styles[saveMove(land)] = [p.kneel, p.backstep, p.lunge];
        verify(passQuality(land) > 0, 'step');
      }
      return { found, modes, styles };
    });
    console.log(JSON.stringify(summary));
    assert.ok(summary.modes.every((m) => m.outside > 0 && m.saved > 0));
    assert.ok(
      summary.styles['单膝垫起'][0] > 0.75 &&
        summary.styles['跨步侧垫'][2] > 0.28 &&
        summary.styles['后撤垫起'][1] > 0.75,
    );
    const scene = async (index, distance) =>
      page.evaluate(
        ([index, distance]) => {
          startDrill(5);
          drill.no = index;
          serveDrill();
          let n = 600;
          while (phase !== 'counterDig' && --n) tick(0.01);
          if (!n) throw Error('missing chase');
          const [x, y] = counter.target;
          const p = team[3],
            d = Math.hypot(p.x - x, p.y - y);
          guard.dest = [x + ((p.x - x) * distance) / d, y + ((p.y - y) * distance) / d];
          while (phase === 'counterDig' && secondsLeft() > 0.44) tick(0.01);
          dive();
          for (let k = 0; k < 30; k++) tick(0.01);
          draw();
        },
        [index, distance],
      );
    await scene(0, 3.12);
    await capture('one-hand');
    await until('receive', 0.38);
    await capture('relay');
    assert.ok(await page.evaluate(() => relay.stretch && guard.dive.extended && pass === 1));
    await scene(1, 3.14);
    await until('receive', 0.52);
    await capture('backup-chase');
    assert.ok(await page.evaluate(() => setterSlot === 5 && relay.stretch));
    await until('drillBreak');
    assert.ok(
      await page.evaluate(() => drill.dives === 1 && drill.results.at(-1).note.includes('日向补传')),
    );
    await page.evaluate(() => {
      newGame(0);
      seed = 7;
      startPlay();
      team[3].y = land[1] + 1.01;
    });
    await until('dig', 0.95);
    await capture('knee');
    // 把训练中相同的触手球接入比赛分支，检查补传人不会接着扣第三球。
    for (const i of [1, 5]) {
      await scene(i, 3.12);
      await page.evaluate(() => {
        stopDrill();
      });
      await until('set');
      const backup = await page.evaluate(() => [
        setterSlot,
        pass,
        availableAttack(1),
        availableAttack(3),
        Math.hypot(team[setterSlot].x - ball[0], team[setterSlot].y - ball[1]),
      ]);
      console.log('relay path', i, backup);
      assert.equal(backup[1], 1);
      assert.ok(!backup[2] && !backup[3] && backup[4] < 0.1);
      assert.equal(backup[0], i === 1 ? 5 : 1);
      await page.keyboard.press('a');
      await until('aim');
      await page.keyboard.press('w');
      await page.keyboard.press('d');
      await until('spike');
    }
    assert.deepEqual(errors, []);
    console.log('Defense tests OK');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
