const { launch, entry, screenshot } = require('../scripts/check-entry.cjs');
const assert = require('node:assert/strict');
(async () => {
  const b = await launch();
  try {
    const p = await b.newPage({ viewport: { width: 1152, height: 720 } }),
      errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      if (errors.length < 3) console.log(e.message);
    });
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    // 单文件应离线运行，验证不同窗口下画布和操作栏均在视口内。
    const external = [];
    p.on('request', (req) => {
      if (/^https?:/.test(req.url())) external.push(req.url());
    });
    await p.goto(entry);
    assert.ok((await p.title()).includes('单分篇 v' + require('../package.json').version));
    for (const [width, height] of [
      [1920, 1080],
      [1536, 640],
      [1024, 768],
      [1152, 720],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForFunction(
        () => {
          const rect = $('game').getBoundingClientRect();
          const actions = $('actions').getBoundingClientRect();
          const expected = Math.min(innerWidth, (innerHeight * 16) / 9);
          return (
            Math.abs(rect.width - expected) < 1 &&
            Math.abs(rect.width / rect.height - 16 / 9) < 0.001 &&
            rect.left >= -1 &&
            rect.top >= -1 &&
            actions.right <= innerWidth + 1 &&
            actions.bottom <= innerHeight + 1
          );
        },
        null,
        { timeout: 3000 },
      );
    }
    const snap = async (n) => {
      await p.waitForTimeout(240);
      await p.screenshot({ path: screenshot(n) });
    };
    const wait = (phase) => p.waitForFunction((v) => phase === v, phase, { timeout: 6000 });
    await snap('ready');
    await p.locator('#roster').click();
    await p.locator('[data-do=bio5]').click();
    await p.keyboard.press('Escape');
    await p.locator('[data-key=T]').click();
    await snap('defense-menu');
    await p.locator('[data-do=lesson6]').click();
    await wait('dig');
    const clickXY = async (x, y) => {
      const [u, v] = await p.evaluate(
        ([x, y]) => {
          const [a, b] = proj(x, y),
            r = canvas.getBoundingClientRect();
          return [r.left + (a * r.width) / W, r.top + (b * r.height) / H];
        },
        [x, y],
      );
      await p.mouse.click(u, v);
    };
    await clickXY(...(await p.evaluate(() => land)));
    await wait('set');
    assert.equal(await p.evaluate(() => pass), 3);
    await p.keyboard.press('q');
    await p.keyboard.press('d');
    await wait('aim');
    const pos = await p.evaluate(() => {
      for (let y = -8.8; y < 0; y += 0.2)
        for (let x = -4.4; x < 4.5; x += 0.2) if (shotInfo([x, y]).result === 'kill') return proj(x, y);
    });
    const rect = await p.evaluate(() =>
      document.querySelector('#court').getBoundingClientRect().toJSON(),
    );
    await p.mouse.click(
      rect.left + pos[0] * (rect.width / 1440),
      rect.top + pos[1] * (rect.height / 672),
    );
    await wait('result');
    await snap('result');
    assert.equal(await p.locator('#us').innerText(), '25');
    await p.keyboard.press('Escape');
    await snap('pause');
    await p.keyboard.press('Escape');
    await p.keyboard.press('Space');
    await p.locator('[data-do=restart]').click();
    await wait('read');
    assert.ok(await p.evaluate(() => defenseRally && us === 24 && them === 24));
    // 固定动画时钟，让真实按键和鼠标输入落在可重复的时间点。
    await p.addInitScript(() => {
      window.requestAnimationFrame = () => 0;
    });
    await p.reload();
    const runUntil = (phases, ratio = 0) =>
      p.evaluate(
        ({ phases, ratio }) => {
          let k = 600;
          while (!phases.includes(phase) && --k) tick(0.016);
          if (!k) throw Error('wait ' + phases + ' in ' + phase);
          const initial = phase;
          while (ratio && phase === initial && t / flight.d < ratio && --k) tick(0.016);
          if (!k || phase !== initial) throw Error('overshot ' + initial);
          draw();
          return phase;
        },
        { phases, ratio },
      );
    const clickKey = (k) => p.locator('#actions button[data-key="' + k + '"]').click();
    const opening = async () => {
      await p.evaluate(() => {
        on = false;
        prefs.tempo = 0;
        seed = 7; // 固定身前球，另由 balance.cjs 验证其他落点。
        newGame(0);
        draw();
      });
      await clickKey('T');
      await p.locator('[data-do=lesson6]').click();
      await p.keyboard.down('w');
      await advance(23);
      await p.keyboard.up('w');
      await runUntil(['set']);
      assert.equal(await p.evaluate(() => pass), 3);
    };
    const advance = (n) =>
      p.evaluate((n) => {
        for (let i = 0; i < n; i++) tick(0.016);
        draw();
      }, n);
    const aimAt = async (result) => {
      const xy = await p.evaluate((result) => {
        for (let y = -8.7; y < -0.35; y += 0.19)
          for (let x = -4.36; x < 4.4; x += 0.17) {
            if (shotInfo([x, y]).result !== result) continue;
            const [a, b] = proj(x, y),
              r = canvas.getBoundingClientRect();
            return [r.left + (a * r.width) / W, r.top + (b * r.height) / H];
          }
      }, result);
      assert.ok(xy);
      await p.mouse.click(...xy);
    };
    await opening();
    await clickKey('S');
    await runUntil(['aim']);
    await aimAt('block');
    await runUntil(['cover']);
    await p.keyboard.press('Space');
    await runUntil(['set']);
    assert.equal(await p.evaluate(() => pass === 1 && stats.saves === 2 && !canNegative()), true);
    assert.equal(await p.locator('[data-key=S]').isDisabled(), true);
    await clickKey('A');
    await runUntil(['aim']);
    await aimAt('kill');
    await runUntil(['result']);
    await opening();
    await p.keyboard.press('q');
    await clickKey('D');
    await runUntil(['aim']);
    await p.keyboard.press('w');
    assert.equal(
      await p.evaluate(() => tip && shotInfo(aim).duration > 0.9 && shotInfo(aim).plans.length === 3),
      true,
    );
    await p.evaluate(() => {
      startPlay();
      guard.dest = land;
    });
    await runUntil(['set']);
    await clickKey('S');
    assert.equal(await p.evaluate(() => quick && blockCount(1) === 0), true);
    // 佯攻后被拦回，保护成功的第二次组织不应沿用上一次佯攻。
    await opening();
    await p.keyboard.press('q');
    await clickKey('D');
    await runUntil(['aim']);
    await aimAt('block');
    await runUntil(['cover']);
    await p.keyboard.press('Space');
    await runUntil(['set']);
    assert.ok(await p.evaluate(() => coverHit && !decoy && !fooled()));
    await clickKey('D');
    assert.equal(await p.evaluate(() => blockCount(2)), 2);
    // 同一分内连续佯攻，前两次有效，第三次被识破，中断一次后恢复。
    const decoys = await p.evaluate(() => {
      newGame(0);
      startPlay();
      return [true, true, true, false, true].map((use) => {
        phaseTo('set');
        pass = 3;
        decoy = false;
        if (use) fake();
        read = 1.32;
        const result = fooled();
        choose(2);
        const actual = blocks.filter((x) => Math.abs(x - routeX(2)) < 1.04).length;
        if (fooled() !== result || blockCount(2) !== actual || actual !== (result ? 1 : 2))
          throw Error('拦网提示和实际拦网不一致');
        return result;
      });
    });
    assert.deepEqual(decoys, [true, true, false, false, true]);
    // 指定种子可重放，不指定时每次打开都不同。
    const firstSeed = async (url) => {
      const page = await b.newPage();
      await page.goto(url);
      const value = await page.evaluate(() => seed);
      await page.close();
      return value;
    };
    const plain = entry.split('#')[0];
    assert.equal(await firstSeed(plain + '#seed=42'), 42);
    assert.notEqual(await firstSeed(plain), await firstSeed(plain));
    await p.evaluate(() => {
      newGame(0);
      prefs.tempo = 3;
      startPlay();
    });
    await runUntil(['result']);
    assert.equal(await p.evaluate(() => won), false);
    await p.evaluate(() => {
      newGame(0);
      prefs.tempo = 0;
      seed = 7;
      startPlay();
    });
    await p.keyboard.down('a');
    await p.keyboard.down('w');
    await advance(12);
    assert.ok(
      await p.evaluate(() => {
        const x = team[3].x + 2.1,
          y = team[3].y - 5.85;
        return x < -0.32 && Math.abs(x - y) < 0.01;
      }),
    );
    await p.keyboard.press('Escape');
    await p.keyboard.up('a');
    await p.keyboard.up('w');
    await p.keyboard.press('Escape');
    assert.ok(await p.evaluate(() => !held.size && !guard.vx && !guard.vy));
    await p.evaluate(() => {
      newGame(0);
      seed = 7;
      startPlay();
    });
    await runUntil(['dig'], 0.81);
    await clickKey(' ');
    await advance(14);
    await snap('dive');
    assert.ok(
      await p.evaluate(() => guard.dive.age > 0.2 && team[3].dive > 0.75 && passQuality(land) > 0),
    );
    await runUntil(['set']);
    assert.ok(await p.evaluate(() => !guard.dive && pass > 0 && pass < 3));
    await opening();
    assert.ok(
      await p.evaluate(() =>
        [...document.querySelectorAll('#actions button')].every(
          (b) => b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 1,
        ),
      ),
    );
    await clickKey('F');
    await runUntil(['aim']);
    assert.ok(
      await p.evaluate(
        () =>
          team[5].jump > 0.85 &&
          team[5].y > 3 &&
          team[5].n === 5 &&
          team[1].n === 10 &&
          team[1].jump === 0,
      ),
    );
    console.log('live clock, mouse, keyboard, dive, cover, quick, tip, timeout, reset OK');
    const stats = await p.evaluate(function simulate(n) {
      const counts = {},
        outcomes = {},
        areas = {},
        grades = {},
        samples = {},
        failures = [],
        owners = {},
        saves = {},
        touches = {};
      const add = (o, k) => (o[k] = (o[k] || 0) + 1);
      const go = (...list) => {
        let j = 430;
        while (!list.includes(phase) && --j) tick(0.025);
        if (!j) throw Error('stuck ' + phase + ' -> ' + list);
      };
      let total = 0,
        chains = 0,
        backup = 0,
        over = 0,
        covered = 0,
        still = 0,
        walk = 0,
        prepared = 0,
        idleTests = 0,
        idleSaves = 0,
        attempts = 0;
      const verify = (v, why) => {
        if (!v && failures.length < 8) failures.push(why);
      };
      on = false;
      for (let i = 0; i < n; i++) {
        seed = 3510 + i * 387;
        newGame(0);
        prefs.tempo = 0;
        startPlay();
        guard.dest = land;
        go('set');
        prefs.tempo = Math.floor(i / 8) % 4;
        for (let j = 0; j < (i % 13 === 0 ? 4 : 1); j++) {
          const route = (i + j) % 4;
          choose(availableAttack(route) ? route : 0);
          go('aim');
          tip = !!(i % 8 >= 4);
          let dest;
          for (let k = 0; k < 320; k++) {
            const xy = [rand() * 9 - 4.5, -9 * rand()];
            if (shotInfo(xy).result === 'save') {
              dest = xy;
              break;
            }
          }
          if (!dest) break;
          smash(dest);
          go('counterPass');
          total++;
          const r = counter;
          verify(r.first !== r.passer, 'double contact');
          if (r.first === 4) {
            backup++;
            verify(r.passer === 2, 'wrong setter');
          }
          verify(!r.id, 'early reveal');
          const from = opp.map((p) => [p.x, p.y]);
          go('counterSet', 'counterHit');
          verify(
            opp.filter((p, k) => Math.hypot(p.x - from[k][0], p.y - from[k][1]) > 0.52).length >= 3,
            'missing runs',
          );
          verify(
            Math.hypot(opp[r.passer].x - r.setter[0], opp[r.passer].y - r.setter[1]) < 0.1,
            'setter late ' + r.id,
          );
          add(counts, r.id);
          add(grades, passGrade(r.quality));
          if (r.id === 'middle') verify(r.quality >= 0.62, 'bad quick');
          if (r.id === 'free') verify(r.quality < 0.22, 'bad free');
          if (r.id === 'kenma' || r.id === 'pipe')
            verify(r.contact[1] < -3, 'illegal back row attack');
          go('counterHit');
          verify(
            r.contacts.length === (r.id === 'kenma' ? 2 : 3) &&
              !r.contacts.some((k, i) => i && k === r.contacts[i - 1]),
            'contacts',
          );
          const p = opp[r.attacker];
          verify(Math.hypot(p.x - r.contact[0], p.y - r.contact[1]) < 0.15, 'attacker late ' + r.id);
          verify(!blockable() || p.jump > 0.8, 'jump ' + r.name);
          verify(flight.b[2] >= 2.43, 'under net ' + r.id);
          go('counterBlock', 'counterDig');
          if (r.touch) add(touches, r.id);
          if (phase === 'counterDig') {
            const [x, y] = r.target;
            if (!j) {
              over++;
              add(owners, r.owner);
              add(
                areas,
                x < 0 && y <= 3
                  ? 'leftShort'
                  : x < -1.5
                    ? 'leftDeep'
                    : x < 0
                      ? 'seam'
                      : x < 1.5
                        ? 'center'
                        : 'right',
              );
              if (r.owner === 3 && Math.hypot(team[3].x - x, team[3].y - y) <= assistedReach()) still++;
              if (r.owner === 3) prepared++;
              if (r.passer === 4 && r.owner === 3 && !r.touch) samples[r.id] ??= i;
              if (r.owner === 4) samples.backup ??= i;
              if (r.owner === 3 && r.short && r.id === 'kenma' && x < -2.6 && y < 1.75)
                samples.chase ??= i;
              if (r.owner === 3 && x < -3.41 && y > 7.27 && !r.touch) samples.corner ??= i;
            }
            if (r.owner === 3 && !j && i % 5 === 0) {
              idleTests++;
              go('receive', 'result');
              if (r.defense.kind === 'dig') idleSaves++;
            } else if (r.owner === 3) {
              if (!j) attempts++;
              // 模拟玩家看到过网后的落点，反应 0.25 秒，再通过方向键跑位。
              for (let k = 0; k < 10; k++) tick(0.025);
              while (phase === 'counterDig') {
                const dx = x - team[3].x,
                  dy = y - team[3].y;
                held.clear();
                if (Math.abs(dx) > 0.32) held.add(dx < 0 ? 'A' : 'D');
                if (Math.abs(dy) > 0.32) held.add(dy < 0 ? 'W' : 'S');
                tick(0.025);
              }
              if (!j && r.defense.kind === 'dig') walk++;
            }
          }
          go('receive', 'result');
          const k = r.defense.kind;
          add(outcomes, k);
          if (k === 'block' || k === 'kill') {
            verify(finished && won === (k === 'block') && us + them === 49, 'wrong score');
            break;
          }
          add(saves, receiveSlot);
          verify(
            receiveSlot !== setterSlot &&
              [1, 4, 5].includes(setterSlot) &&
              (!relay.stretch ? setterSlot === (receiveSlot === 4 ? 1 : 4) : pass === 1),
            'wrong setter',
          );
          verify(phase === 'receive' && stats.saves === j + 2, 'receive missing');
          go('set');
          verify(
            Math.hypot(team[setterSlot].x - ball[0], team[setterSlot].y - ball[1]) < 0.1,
            '乌野二传未到位',
          );
          if (setterSlot !== 4) {
            fake();
            choose(1);
            choose(3);
            verify(phase === 'set' && !decoy && !canNegative() && !canFake(), 'self set');
          }
          verify(chain === j + 2 && chosen === -1 && !decoy && !coverHit && pass > 0, 'stale');
          if (j >= 2) chains++;
        }
      }
      return {
        total,
        counts,
        outcomes,
        grades,
        areas,
        owners,
        saves,
        touches,
        over,
        samples,
        backup,
        chains,
        prepared,
        still,
        walk,
        attempts,
        idleTests,
        idleSaves,
        failures,
      };
    }, 1200);
    console.log(JSON.stringify(stats, null, 2));
    assert.deepEqual(stats.failures, []);
    for (const key of ['wing', 'middle', 'kenma', 'pipe', 'free'])
      assert.ok(stats.counts[key] > 0, key);
    assert.ok(
      stats.backup &&
        stats.chains &&
        stats.outcomes.block &&
        stats.outcomes.kill &&
        Object.keys(stats.touches).length,
    );
    assert.ok(stats.prepared / stats.over > 0.63 && stats.prepared / stats.over < 0.8);
    assert.ok(
      stats.walk / stats.attempts > stats.idleSaves / stats.idleTests + 0.3 &&
        stats.areas.leftDeep > stats.over * 0.2 &&
        stats.areas.leftShort > stats.over * 0.12 &&
        [3, 4, 5].every((i) => stats.saves[i]),
    );
    // 按固定种子重放首轮反击，保留真实传球、轨迹、走位和触手判定。
    const rally = async (i) =>
      p.evaluate((i) => {
        seed = 3510 + i * 387;
        newGame(0);
        prefs.tempo = 0;
        startPlay();
        guard.dest = land;
        const go = (target) => {
          let k = 500;
          while (phase !== target && --k) tick(0.025);
          if (!k) throw Error('stuck ' + phase);
        };
        go('set');
        choose(i % 4);
        go('aim');
        tip = !!(i % 8 >= 4);
        for (let k = 0; k < 320; k++) {
          const xy = [rand() * 9 - 4.5, -9 * rand()];
          if (shotInfo(xy).result === 'save') {
            smash(xy);
            break;
          }
        }
        go('counterPass');
        draw();
      }, i);
    await rally(stats.samples.middle);
    await runUntil(['counterPass'], 0.94);
    await snap('organize');
    await runUntil(['counterSet'], 0.83);
    await snap('wall');
    await runUntil(['counterDig'], 0.12);
    await snap('back');
    const target = await p.evaluate(() => counter.target);
    await clickXY(...target);
    await runUntil(['receive']);
    await runUntil(['set']);
    assert.ok(await p.evaluate(() => receiveSlot === 3 && stats.saves === 2 && chain === 2));
    await clickKey('A');
    await runUntil(['aim']);
    await aimAt('kill');
    await runUntil(['result']);
    await p.keyboard.press('Space');
    await snap('recap');
    assert.equal(
      await p.evaluate(() => document.querySelectorAll('.replay-item').length === rallyLog.length),
      true,
    );
    await p.locator('[data-do=home]').click();
    assert.ok(await p.evaluate(() => phase === 'ready' && counter === null && !rallyLog.length));
    await rally(stats.samples.chase);
    await runUntil(['counterPass'], 0.82);
    await snap('kenma');
    await runUntil(['counterDig'], 0.24);
    await snap('short');
    await p.keyboard.down('d');
    await advance(7);
    await p.keyboard.press('Space');
    await p.keyboard.up('d');
    await advance(19);
    await snap('side');
    await runUntil(['result']);
    assert.ok(await p.evaluate(() => !won));
    await rally(stats.samples.backup);
    await runUntil(['set']);
    await snap('backup');
    assert.ok(
      await p.evaluate(
        () =>
          receiveSlot === 4 &&
          setterSlot === 1 &&
          team[1].pose === 'set' &&
          $('actions').querySelectorAll('button:disabled').length === 3,
      ),
    );
    await rally(stats.samples.corner);
    await runUntil(['counterDig'], 0.57);
    await p.keyboard.press('Space');
    await advance(20);
    await snap('stretch');
    await runUntil(['receive', 'result']);
    assert.ok(await p.evaluate(() => phase === 'receive' && counter.defense.dive && receiveSlot === 3));
    await runUntil(['set']);
    assert.ok(await p.evaluate(() => !guard.dive && !held.size));
    await rally(stats.samples.chase);
    await runUntil(['counterDig'], 0.4);
    await p.keyboard.down('w');
    await advance(28);
    await p.keyboard.up('w');
    await p.keyboard.press('Space');
    await runUntil(['receive', 'result']);
    assert.ok(await p.evaluate(() => phase === 'receive' && counter.defense.dive && receiveSlot === 3));
    await p.evaluate(() => {
      newGame(0);
      prefs.tempo = 0;
      draw();
    });
    await p.keyboard.press('t');
    await snap('menu');
    for (let kind = 0; kind < 6; kind++) {
      if (kind > 0) await p.locator('[data-do=lessons]').click();
      await p.locator('[data-do=lesson' + kind + ']').click();
      assert.ok(
        await p.evaluate(
          (k) =>
            drill.kind === k &&
            tempoIndex() === (k === 4 ? 3 : 0) &&
            drill.no === 1 &&
            us === 24 &&
            them === 24,
          kind,
        ),
      );
      if (kind === 0) {
        await p.keyboard.press('Escape');
        await p.locator('[data-do=again]').click();
        await runUntil(['counterDig'], 0.22);
        await p.keyboard.down('a');
        await advance(32);
        await p.keyboard.up('a');
        await runUntil(['drillBreak']);
        assert.ok(await p.evaluate(() => drill.saved === 1 && drill.perfect === 1));
      }
      if (kind === 1) {
        await runUntil(['counterSet'], 0.74);
        await snap('zone');
        assert.ok(await p.evaluate(() => preZone() && targetNow() === null));
        await runUntil(['counterHit'], 0.55);
        await snap('forecast');
        assert.ok(await p.evaluate(() => playRate(0.1) < 0.6));
        await runUntil(['counterDig'], 0.2);
        await snap('target');
        await p.keyboard.down('w');
        await advance(41);
        await p.keyboard.up('w');
        await runUntil(['drillBreak']);
        assert.ok(await p.evaluate(() => drill.saved === 1));
      }
      if (kind === 2) {
        await runUntil(['counterDig']);
        await p.evaluate(() => {
          while (phase === 'counterDig' && secondsLeft() > 0.6) tick(0.01);
          draw();
        });
        await p.keyboard.press('Space');
        assert.ok(await p.evaluate(() => guard.queued && guard.queued.wait <= 0.2 && !guard.dive));
        await advance(11);
        assert.ok(await p.evaluate(() => !!guard.dive && !guard.queued));
        await runUntil(['drillBreak']);
        assert.ok(await p.evaluate(() => drill.dives === 1));
      }
      const result = await p.evaluate(() => {
        let left = 6000;
        while (phase !== 'drillDone' && --left) {
          if (drill.kind === 4 && guarding() && (!!targetNow() !== !!cue() || playRate(0.5) !== 1))
            throw Error('原速或接球点错误');
          if (drill.kind === 5 && phase === 'counterDig' && !counter.outside) throw Error('未变线');
          if (phase === 'counterDig' && counter.owner === 3 && !guard.dive && !guard.queued) {
            if (drill.kind === 2) {
              if (secondsLeft() < 0.47) dive();
            } else if (t > 0.14) guard.dest = counter.target;
          }
          tick(0.02);
          if (!(left % 105)) draw();
        }
        if (!left) throw Error('stuck ' + phase);
        return [
          drill.results.length,
          drill.saved,
          drill.results.filter((r) => r.main && r.slot === 3).length,
          drill.dives,
          us,
          them,
        ];
      });
      assert.equal(result[0], 10);
      assert.equal(result[2], 10);
      assert.equal(result[4] + result[5], 48);
      if (kind === 5) {
        assert.equal(result[1], 10);
        await snap('outside-summary');
      }
      if (kind === 2) {
        assert.ok(result[3] > 3);
        await snap('summary');
      }
      console.log('lesson', kind, result);
    }
    await p.locator('[data-do=home]').click();
    assert.ok(
      await p.evaluate(
        () =>
          !drill &&
          tempoIndex() === 0 &&
          phase === 'ready' &&
          !held.size &&
          !guard.dive &&
          !guard.queued,
      ),
    );
    await clickKey('T');
    await p.locator('[data-do=lesson4]').click();
    await p.keyboard.press('Escape');
    await p.locator('[data-do=home]').click();
    await opening();
    console.log('all six drills, return to match, buffer, assist switch OK');
    // 跨三档设置和不同帧率重复训练。移动出责任区也不应把球交给队友。
    const feeds = await p.evaluate(() => {
      const routes = new Set(),
        counts = { balls: 0, touches: 0, chases: 0, short: 0, deep: 0 };
      for (let mode = 0; mode < 3; mode++)
        for (let kind = 0; kind < 6; kind++)
          for (let round = 0; round < 5; round++) {
            seed = 907 + mode * 523 + kind * 43 + round;
            Object.assign(prefs, presets[mode]);
            closePanel();
            startDrill(kind);
            const dt = [1 / 60, 1 / 40, 1 / 30, 1 / 50, 1 / 20][round];
            let budget = 8000,
              seen = 0;
            while (phase !== 'drillDone' && --budget) {
              if (phase === 'counterBlock') throw Error('训练被拦死');
              if (phase === 'counterHit' || phase === 'counterDig') {
                const [x, y] = counter.target;
                if (
                  activeOwner() !== 3 ||
                  x >= -0.48 ||
                  x < -courtLimit.side ||
                  y > courtLimit.back ||
                  y < courtLimit.front ||
                  cue().partner
                )
                  throw Error('训练球离开西谷责任区 ' + [kind, phase, x, y]);
                if (phase === 'counterDig' && seen !== drill.no) {
                  seen = drill.no;
                  counts.balls++;
                  if (counter.touch) counts.touches++;
                  if (counter.outside) counts.chases++;
                  if (kind === 3 || kind === 4) {
                    routes.add(counter.id);
                    if (y <= 3) counts.short++;
                    if (y >= 6) counts.deep++;
                  }
                }
              }
              if (guarding()) {
                if (round === 0) guard.dest = [3.2, 5];
                else if (round > 1 && targetNow()) guard.dest = counter.target;
              }
              tick(dt);
            }
            if (
              !budget ||
              drill.results.length !== 10 ||
              drill.results.some((r) => r.slot !== 3 || !r.main) ||
              (round === 0 && drill.saved)
            )
              throw Error('训练分工或计分异常 ' + [mode, kind, round, drill.saved]);
          }
      return { ...counts, routes: [...routes] };
    });
    console.log('西谷专项', feeds);
    assert.equal(feeds.balls, 900);
    assert.equal(feeds.routes.length, 5);
    assert.ok(feeds.chases >= 150 && feeds.touches > 150 && feeds.short && feeds.deep);
    assert.deepEqual(external, []);
    assert.deepEqual(errors, []);
    console.log('OK');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
