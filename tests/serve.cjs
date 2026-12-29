const assert = require('node:assert/strict');
const { launch, entry, screenshot } = require('../scripts/check-entry.cjs');

(async () => {
  const b = await launch();
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }),
      errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.addInitScript(() => (window.requestAnimationFrame = () => 0));
    await p.goto(entry);
    const step = (n) =>
      p.evaluate((n) => {
        for (let i = 0; i < n; i++) tick(1 / 60);
        draw();
        return phase;
      }, n);
    const snap = (name) => p.screenshot({ path: screenshot('serve-' + name) });
    const click = (key) => p.locator('#actions button[data-key="' + key + '"]').click();
    const press = (k) => p.keyboard.press(k);
    const xy = (x, y) =>
      p.evaluate(
        ([x, y]) => {
          const r = canvas.getBoundingClientRect();
          return [r.left + (x * r.width) / W, r.top + (y * r.height) / H];
        },
        [x, y],
      );
    await step(0);
    await click('R');
    assert.equal(await step(18), 'serveAim');
    assert.ok(await p.evaluate(() => opp.every((o) => !o.jump) && team[4].n === 9));
    await snap('first');
    const fpAim = await p.evaluate(() => serveProjection()(1.66, -7));
    await p.mouse.move(...(await xy(...fpAim)));
    assert.ok(
      await p.evaluate(
        () => Math.abs(serve.target[0] - 1.66) < 0.05 && Math.abs(serve.target[1] + 7) < 0.1,
      ),
    );
    await step(65);
    assert.ok(await p.evaluate(() => serve.first && serve.camera === 0));
    await press('v');
    await step(30);
    await snap('shoulder');
    const aim = await p.evaluate(() => serveProjection()(-1.2, -6.3));
    await p.mouse.move(...(await xy(...aim)));
    assert.ok(
      await p.evaluate(
        () => Math.abs(serve.target[0] + 1.2) < 0.05 && Math.abs(serve.target[1] + 6.3) < 0.05,
      ),
    );
    await p.mouse.click(...(await xy(1297, 210)));
    assert.equal(await step(1), 'serveAim');
    await press('v');
    await step(30);
    assert.ok(
      await p.evaluate(() => serve.first && serve.camera === 0 && Math.abs(serve.target[0]) < 0.05),
    );
    await p.keyboard.down('Space');
    await step(28);
    await press('Escape');
    await p.keyboard.up('Space');
    await press('Escape');
    assert.equal(await step(1), 'serveAim');
    await click('W');
    await p.mouse.move(...(await xy(665, 575)));
    await p.mouse.down();
    await step(63);
    await snap('first-toss');
    await p.mouse.up();
    assert.equal(await step(8), 'serveFlight');
    await snap('first-hit');
    assert.ok(await p.evaluate(() => serve.power && serve.result === 'pass' && shot.idx === 4));
    assert.equal(await step(49), 'counterPass');
    assert.ok(
      await p.evaluate(() => counter.first === 4 && counter.passer === 1 && counter.fromServe),
    );
    await press('Escape');
    await p.locator('[data-do=restart]').click();
    await press('v');
    await step(32);
    await click(' ');
    await step(62);
    await snap('toss');
    await click(' ');
    assert.equal(await step(7), 'serveFlight');
    await snap('hit');
    await step(35);
    await press('Escape');
    await p.locator('[data-do=restart]').click();
    await p.keyboard.down('Space');
    await step(28);
    await p.keyboard.up('Space');
    await step(95);
    assert.ok(await p.evaluate(() => phase === 'result' && serve.result === 'net' && them === 25));
    await press('r');
    await step(1);
    assert.ok(await p.evaluate(() => serve.power && phase === 'serveAim' && them === 24));
    await press('Escape');
    await p.locator('[data-do=home]').click();
    assert.ok(await p.evaluate(() => serve === null && phase === 'ready'));
    // 同一种子和站位下，金圈中央的发球应更快，落点误差更小。
    assert.ok(
      await p.evaluate(() => {
        function hit(offset) {
          seed = 5171;
          beginServe();
          serve.power = true;
          serve.release = serveBeat + offset * serveWindow();
          strikeServe();
          return [
            shot.duration,
            Math.hypot(serve.target[0] - serve.landing[0], serve.target[1] - serve.landing[1]),
          ];
        }
        const center = hit(0),
          edge = hit(0.96);
        return center[0] < edge[0] && center[1] < edge[1];
      }),
    );
    const matrix = await p.evaluate(() => {
      on = false;
      const totals = { pass: 0, out: 0, net: 0, ace: 0 },
        first = new Set(),
        routes = new Set(),
        grades = new Set();
      let defended = 0;
      const advance = (until) => {
        let n = 300;
        while (!until.includes(phase) && --n) tick(0.025);
        if (!n) throw Error(phase);
      };
      for (const speed of [false, true])
        for (const x of [-4.2, -3, -1.5, 0, 1.5, 3, 4.2])
          for (const y of [-2.8, -5, -7, -8.9])
            for (const when of [0.47, 1.06, 1.65])
              for (let i = 0; i < 6; i++) {
                beginServe();
                serve.target = [x, y];
                serve.power = speed;
                tossServe('keyboard');
                for (let k = 0; k < Math.round(when * 60); k++) tick(1 / 60);
                releaseServe('keyboard');
                advance(['serveFlight']);
                const s = serve,
                  locked = JSON.stringify(s.landing);
                totals[s.result]++;
                const before = seed;
                if (i === 0) draw();
                if (before !== seed) throw Error('绘制消耗了随机数');
                advance(['counterPass', 'result']);
                if (locked !== JSON.stringify(s.landing)) throw Error('出手后改变了球路');
                if (s.result !== 'pass') {
                  if (phase !== 'result' || won !== (s.result === 'ace')) throw Error('得分错误');
                  continue;
                }
                if (Math.abs(flight.a[2] - 0.65) > 0.001 || counter.first === counter.passer)
                  throw Error('接发异常');
                const receiver = opp[counter.first];
                if (
                  Math.hypot(receiver.x - flight.a[0], receiver.y - flight.a[1]) >
                  shot.plans[shot.idx].arm + 0.001
                )
                  throw Error('隔空接球');
                first.add(counter.first);
                grades.add(passGrade(counter.quality));
                advance(['counterSet', 'counterHit']);
                routes.add(counter.id);
                const { pressure, first: receiverId, passer, id } = counter;
                if (!pressure.options.includes(id)) throw Error('选择了不可用的攻手');
                if (
                  passer === 1 &&
                  (id === 'kenma' || id === 'fukunaga' || (id === 'lev' && counter.quality < 0.78))
                )
                  throw Error('补传越权');
                if (receiverId === 3 && id === 'fukunaga') throw Error('后排接发后未完成助跑');
                if (pressure.pin && Math.sign(team[1].x) !== pressure.pin)
                  throw Error('月岛提前并拦方向错误');
                if (pressure.free && counter.wall?.length) throw Error('机会球不该拦网');
                if (
                  counter.quality < 0.47 &&
                  !['free', 'yamamoto', 'rightHigh'].includes(counter.id)
                )
                  throw Error('离网分配错误');
                if (counter.quality < 0.22 && counter.id !== 'free')
                  throw Error('极限救球分配错误');
                if (i === 0) {
                  advance(['counterDig', 'counterBlock']);
                  if (phase === 'counterDig') {
                    if (counter.owner === 3) guard.dest = counter.target;
                    advance(['result', 'set']);
                    if (phase === 'set') {
                      defended++;
                      choose(0);
                      advance(['aim']);
                      smash([2, -7]);
                      advance(['result', 'counterPass', 'cover']);
                    }
                  }
                }
              }
      return {
        totals,
        first: [...first].sort(),
        routes: [...routes],
        grades: [...grades],
        defended,
      };
    });
    assert.deepEqual(matrix.first, [0, 1, 2, 3, 4, 5]);
    assert.equal(matrix.grades.length, 4);
    assert.equal(matrix.routes.length, 6);
    assert.ok(Object.values(matrix.totals).every((v) => v > 0) && matrix.defended > 0);
    assert.deepEqual(errors, []);
    console.log('Serve checks', matrix);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
