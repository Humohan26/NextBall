const assert = require('node:assert/strict');
const { launch, entry, screenshot } = require('../scripts/check-entry.cjs');
const { rotation, lineups } = require('../src/rotation.js');

for (const side of ['home', 'away']) {
  const db = lineups[side];
  const servers = new Set();
  for (let r = 1; r <= 6; r++) {
    const next = rotation(side, (r % 6) + 1, true);
    const base = rotation(side, r, true);
    const recv = rotation(side, r, false);
    servers.add(base.slots[base.server].n);
    assert.equal(base.positions[0].n, db.order[r - 1]);
    assert.equal(base.positions[1].n, next.positions[0].n);
    assert.equal(recv.server, -1);
    for (const s of [base, recv]) {
      assert.equal(new Set([...s.slots.map((p) => p.n), s.bench]).size, 7);
      assert.equal(new Set(s.slots.map((p) => p.pos)).size, 6);
      assert.equal(
        s.slots.filter((p) => p.lib).length,
        s.serving && s.positions[0].role === '副攻' ? 0 : 1,
      );
      assert.equal(s.slots[s.setter].role, '二传');
      assert.equal(s.slots[1].role, '副攻');
      s.slots.forEach((p, i) => {
        assert.equal(p.front, i < 3);
        assert.equal(s.positions[p.pos - 1], p);
        assert.equal(p.lib ? s.bench : p.n, db.order[(r + p.pos - 2) % 6]);
        if (p.lib) assert.ok(!p.front && db.players[s.bench][2] === '副攻');
      });
    }
  }
  assert.equal(servers.size, 6);
}

(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 810 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.addInitScript(() => (window.requestAnimationFrame = () => 0));
    await p.goto(entry);
    const snap = async (name) => {
      await p.evaluate(() => draw());
      await p.screenshot({ path: screenshot(name) });
    };
    const click = (id) => p.locator('[data-do="' + id + '"]').click({ timeout: 2400 });
    await snap('r13-home');
    await p.keyboard.press('l');
    await click('rot-mode-serve');
    await click('rot-home-2');
    await click('rot-away-3');
    assert.ok(
      await p.evaluate(
        () =>
          $('panel').textContent.includes('日向后排负节奏') &&
          $('panel').textContent.includes('主控 田中') &&
          $('panel').scrollHeight <= $('panel').clientHeight + 1,
      ),
    );
    await snap('r13-select');
    await click('rot-start');
    await snap('r13-serve');
    assert.ok(
      await p.evaluate(
        () => phase === 'serveAim' && homeServer().n === 10 && !team.some((p) => p.lib),
      ),
    );
    await p.locator('#rotation').click();
    assert.equal(await p.locator('.rot-options').count(), 0);
    await click('resume');
    // 从日向发球一路打到田中救球、月岛佯攻、日向后排进攻。
    const transition = await p.evaluate(() => {
      on = false;
      for (let k = 0; k < 100; k++) {
        seed = 7025 + k * 7823;
        beginServe();
        tossServe('keyboard');
        for (let j = 0; j < 53; j++) tick(0.02);
        releaseServe('keyboard');
        for (let j = 0; j < 500 && phase !== 'result' && phase !== 'set'; j++) {
          if (phase === 'counterHit' || phase === 'counterDig') guard.dest = counter.target;
          tick(0.02);
        }
        if (phase === 'set' && receiveSlot === 3 && pass === 3 && team[setterSlot].n === 9)
          return true;
      }
      return false;
    });
    assert.ok(transition);
    await p.keyboard.press('q');
    await p.evaluate(() => {
      for (let j = 0; j < 15; j++) tick(0.02);
    });
    await snap('r13-decoy');
    await p.keyboard.press('f');
    await p.evaluate(() => {
      for (let j = 0; j < 40 && phase !== 'aim'; j++) tick(0.02);
    });
    assert.ok(
      await p.evaluate(
        () =>
          phase === 'aim' &&
          negative &&
          decoy &&
          team[3].n === 5 &&
          team[1].n === 11 &&
          blockCount(3) === 0 &&
          team[5].n === 10 &&
          team[5].y > 3,
      ),
    );
    await snap('r13-negative');
    await p.keyboard.press('Escape');
    await click('home');
    await p.keyboard.press('l');
    await click('rot-mode-receive');
    await click('rot-start');
    assert.ok(
      await p.evaluate(
        () => phase === 'oppToss' && team[3].lib && opp[incomingServe.server].n === 2,
      ),
    );
    await p.keyboard.press('Escape');
    await click('home');
    await p.locator('#rotation').click();
    await click('rot-home-4');
    await click('rot-apply');
    await p.keyboard.press('t');
    await click('lesson6');
    await p.evaluate(() => {
      guard.dest = land;
      for (let k = 0; k < 300 && phase !== 'set'; k++) tick(0.02);
    });
    await snap('r13-set');
    await p.keyboard.press('d');
    await p.evaluate(() => {
      for (let k = 0; k < 150 && phase !== 'aim'; k++) tick(0.02);
    });
    assert.ok(
      await p.evaluate(
        () => phase === 'aim' && team[4].n === 1 && team[4].y > 3 && team[4].pose === 'hit',
      ),
    );
    await snap('r13-right');
    const stats = await p.evaluate(() => {
      on = false;
      const report = {
        combinations: 0,
        attacks: 0,
        serves: 0,
        receives: 0,
        counters: 0,
        partnerMiss: 0,
        types: {},
      };
      const check = (ok, msg) => {
        if (!ok) throw Error([selection.home, selection.away, phase, msg].join('/'));
      };
      const go = (...end) => {
        for (let i = 0; i < 500 && !end.includes(phase); i++) tick(0.02);
        check(end.includes(phase), 'timeout ' + end);
      };
      function order(players, away) {
        const pos = (n) => players.find((p) => p.pos === n);
        for (const row of [
          [4, 3, 2],
          [5, 6, 1],
        ]) {
          const xs = row.map((i) => pos(i).x * (away ? -1 : 1));
          check(xs[0] < xs[1] && xs[1] < xs[2], '轮转相对位置错误');
        }
        for (const [a, b] of [
          [4, 5],
          [3, 6],
          [2, 1],
        ])
          check(Math.abs(pos(a).y) < Math.abs(pos(b).y), '前后排重叠');
      }
      for (let h = 1; h <= 6; h++)
        for (let a = 1; a <= 6; a++) {
          Object.assign(selection, { home: h, away: a });
          for (const mode of ['serve', 'receive', 'defense']) {
            report.combinations++;
            for (let i = 0; i < 4; i++) {
              newGame(0, mode);
              // 从同一传球质量重放每条路线，验证触球者、球衣、出手位置与标签。
              receiveSlot = 3;
              pass = 3;
              ball = [team[3].x, team[3].y, 0.65];
              land = [...ball];
              setUp();
              go('set');
              check(team[setterSlot].n === 9, '二传');
              const hitter = team[attackerSlot(i)];
              check(availableAttack(i) && !hitter.lib && hitter.n !== 9, '自传或自由人进攻');
              check(
                $('actions')
                  .querySelector('[data-key="' + keys[i] + '"]')
                  .textContent.includes(hitter.short),
                '按键',
              );
              if (i === 3) {
                fake();
                check(!availableAttack(1), '佯攻后仍可快攻');
              }
              choose(i);
              go('aim');
              check(
                hitter.pose === 'hit' && hitter.jump > 0.8 && hitter.y > 3 === !hitter.front,
                '起跳',
              );
              check(Math.hypot(hitter.x - ball[0], hitter.y - ball[1]) < 0.12, '触球点');
              check(negative === (hitter.n === 10), '负节奏');
              check($('step').textContent.includes(hitter.name), '攻手姓名');
              report.attacks++;
            }
          }
          for (let k = 0; k < 16; k++) {
            seed = (h * 381 + a * 997 + k * 78713) >>> 0;
            beginIncomingServe();
            order(team, false);
            check(
              opp[incomingServe.server].pos === 1 && !opp[incomingServe.server].lib && team[3].lib,
              '音驹发球',
            );
            go('oppFlight');
            if (!incomingServe.fault) guard.dest = land;
            go('receive', 'miss', 'result');
            if (phase === 'miss' && incomingServe.owner !== 3) report.partnerMiss++;
            if (phase === 'receive') {
              check(setterSlot !== receiveSlot, '接发连击');
              go('set');
              check(availableAttack(0) && availableAttack(2), '缺少调整攻');
            }
            report.receives++;
            beginServe();
            order(opp, true);
            check(
              team[homeSix.server].pos === 1 && !homeServer().lib && team[homeSix.server].y > 9,
              '乌野发球',
            );
            selectServeType(k % 3);
            serve.target = [
              [0, -7.5],
              [2, -6],
              [-2, -6],
              [0, -3.5],
            ][k % 4];
            serve.release = serveTiming();
            serve.contact = serve.release + 0.095;
            strikeServe();
            report.serves++;
            go('counterPass', 'result');
            if (phase === 'result') continue;
            const r = counter;
            check(
              r.first !== r.passer && opp[r.passer].n === (opp[r.first].n === 5 ? 2 : 5),
              '音驹组织',
            );
            go('counterHit');
            const hitter = opp[r.attacker];
            check(!hitter.lib && (r.id === 'kenma' || r.attacker !== r.passer), '音驹连击');
            check(hitter.front || r.contact[1] < -3, '后排犯规');
            check(Math.hypot(hitter.x - ball[0], hitter.y - ball[1]) < 0.12, '音驹攻手未到位');
            check(
              (r.wall || []).every((b) => team[b.i].front),
              '后排拦网',
            );
            check(r.name.includes(hitter.short), '错误的反击人名');
            report.types[r.id] = (report.types[r.id] || 0) + 1;
            report.counters++;
            go('counterBlock', 'counterDig');
            if (phase === 'counterDig') guard.dest = r.target;
            go('set', 'result');
          }
        }
      return report;
    });
    console.log(stats);
    assert.equal(stats.combinations, 108);
    assert.equal(stats.attacks, 432);
    assert.equal(Object.keys(stats.types).length, 6);
    assert.equal(stats.partnerMiss, 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
