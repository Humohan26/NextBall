const assert = require('node:assert/strict');
const { launch, entry, screenshot } = require('../scripts/check-entry.cjs');
(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    await p.addInitScript(() => (window.requestAnimationFrame = () => 0));
    await p.goto(entry);
    const step = (n) =>
      p.evaluate((n) => {
        for (let i = 0; i < n; i++) tick(1 / 60);
        draw();
        return phase;
      }, n);
    const press = (k) => p.keyboard.press(k);
    const click = (k) => p.locator('[data-key="' + k + '"]').click({ timeout: 2500 });
    const action = (k) => p.locator('[data-do="' + k + '"]').click({ timeout: 2500 });
    const snap = (name) => p.screenshot({ path: screenshot('service-' + name) });
    const checkLayout = async () =>
      assert.ok(
        await p.evaluate(
          () =>
            [
              ...document.querySelectorAll('#actions button,#panel:not([hidden]) .row button'),
            ].every(
              (b) => b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 1,
            ) &&
            ($('overlay').hidden || $('panel').scrollHeight <= $('panel').clientHeight + 1),
        ),
      );
    await step(0);
    await snap('home');
    await checkLayout();
    await click('F');
    await snap('menu');
    await checkLayout();
    await action('serviceTask0');
    await step(1);
    await snap('target');
    await checkLayout();
    await click('B');
    await action('resume');
    await p.keyboard.down('Space');
    await step(17);
    await press('Escape');
    await p.keyboard.up('Space');
    await action('resume');
    assert.equal(await step(1), 'serveAim');
    for (let group = 0; group < 3; group++) {
      if (group) {
        await action('serviceMenu');
        await action('serviceTask' + group);
      }
      for (let i = 0; i < 10; i++) {
        assert.equal(await step(1), 'serveAim');
        if (group === 1 && i === 0) await snap('float');
        if (group === 2 && [3, 6].includes(i)) await click('W');
        const pos = await p.evaluate((group) => {
          const [x, y] =
            serve.zone ||
            (group === 1
              ? [opp[4].x, Math.max(-8.55, opp[4].y - 1.1)]
              : [
                  [-1.5, -8.3],
                  [2, -4.1],
                  [-3.2, -7],
                  [0, -8.2],
                  [1.4, -7],
                  [-2, -4],
                  [2.8, -8],
                  [-2, -8],
                  [0, -5],
                  [0, -8],
                ][serve.practice.rows.length]);
          const r = canvas.getBoundingClientRect();
          return [
            r.left + ((1297 + x * 22) * r.width) / W,
            r.top + ((375 + y * 22) * r.height) / H,
          ];
        }, group);
        await p.mouse.click(...pos);
        await p.keyboard.down('Space');
        await step(i === 9 ? 26 : await p.evaluate(() => Math.round(serveTiming() * 60)));
        if (group === 1 && i === 0) await snap('timing');
        await p.keyboard.up('Space');
        assert.equal(await step(220), 'serviceReview');
        assert.ok(
          await p.evaluate(
            ([group, i]) =>
              serve.practice.rows.length === i + 1 &&
              us === 24 &&
              them === 24 &&
              !matchServes.length &&
              (i === 9
                ? !serve.record.hit && serve.result === 'net'
                : group === 0
                  ? serve.record.hit
                  : group === 1
                    ? serve.record.hit === (counter?.first === 4)
                    : serve.record.hit === (serve.record.restricted || serve.record.ace)),
            [group, i],
          ),
        );
        if (i === 0) {
          await snap('feedback' + group);
          await checkLayout();
          await click('B');
          await action('resume');
          assert.equal(await step(3), 'serviceReview');
        }
        if (i === 0) await click(' ');
        else await press('Space');
      }
      await checkLayout();
      console.log('group', group, await p.evaluate(() => serviceHits(serve.practice.rows)));
      if (group === 1) assert.ok(await p.evaluate(() => serviceHits(serve.practice.rows) >= 7));
      assert.equal(await p.locator('.serve-log > div').count(), 10);
      if (group === 2) await snap('report');
    }
    await action('serveAgain');
    assert.ok(
      await p.evaluate(() => serve.practice.rows.length === 0 && serve.practice.kind === 2),
    );
    await press('Escape');
    await action('home');
    assert.ok(
      await p.evaluate(
        () =>
          phase === 'ready' &&
          $('practiceScore').hidden &&
          !document.querySelector('.score').hidden,
      ),
    );
    await press('r');
    await press('w');
    await press('w');
    assert.equal(await p.evaluate(() => serveStyle()), '跳飘球');
    await p.keyboard.down('Space');
    await step(53);
    await p.keyboard.up('Space');
    assert.equal(await step(74), 'counterPass');
    await step(420);
    assert.ok(
      await p.evaluate(
        () => matchServes.length === 1 && matchServes[0].style === '跳飘球' && !serve.practice,
      ),
    );
    await press('Escape');
    await action('home');
    await press('b');
    assert.equal(await p.locator('.serve-log > div').count(), 1);
    await action('resume');
    const result = await p.evaluate(() => {
      const counts = { left: 0, right: 0, pass: 0, net: 0, ace: 0, out: 0, restricted: 0 };
      for (let i = 0; i < 600; i++) {
        seed = 1357 + i * 7927;
        beginServe();
        selectServeType(2);
        serve.target = [
          [0, -8],
          [1.5, -6],
          [-4.36, -8],
          [-1.5, -3.4],
          [3, -5],
          [-1.5, -8.2],
        ][i % 6];
        serve.release = serveTiming() + (i % 7 === 0 ? -0.45 : i % 7 === 1 ? 0.35 : 0);
        serve.contact = serve.release + 0.095;
        strikeServe();
        const s = serve;
        counts[s.result]++;
        counts[s.drift < 0 ? 'left' : 'right']++;
        if (floatOffset(s.cross) !== 0 || Math.abs(floatOffset(1) - s.drift) > 1e-7)
          throw Error('飘移起止点错误');
        const initial = seed;
        if (i % 30 === 0) draw();
        if (seed !== initial) throw Error('绘制改变球路');
        for (let j = 0; phase === 'serveFlight' && j < 100; j++) {
          tick(0.02);
          if (
            phase === 'serveFlight' &&
            ball[1] >= 0 &&
            Math.abs(ball[0] - lerp(-0.55, s.straightX, (8.53 - ball[1]) / (8.53 - s.landing[1]))) >
              1e-6
          )
            throw Error('网前提前飘移');
        }
        if (!s.record) throw Error('发球漏记');
        if (s.result === 'pass') {
          if (
            phase !== 'counterPass' ||
            Math.hypot(ball[0] - shot.touch[0], ball[1] - shot.touch[1], ball[2] - 0.65) > 0.001
          )
            throw Error('飘移错位');
          const p = opp[shot.idx];
          if (Math.hypot(p.x - ball[0], p.y - ball[1]) > shot.plans[shot.idx].arm + 0.001)
            throw Error('隔空接飘球');
          if (counter.pressure.restricted) counts.restricted++;
        } else if (phase !== 'result') throw Error('未正确结算');
      }
      if (matchServes.length !== 100) throw Error('统计上限');
      return counts;
    });
    console.log('Service practice: 3 × 10, jump floats:', result);
    assert.ok(
      result.left > 200 &&
        result.right > 200 &&
        result.pass > 0 &&
        result.restricted > 0 &&
        result.out > 0 &&
        result.net > 0,
    );
    // 三个球种面对相同站位。检验跳飘球在接缝处的收益与压边线的风险。
    const groups = await p.evaluate(() => {
      const rows = [];
      Object.assign(prefs, presets[1]);
      for (const target of [
        [1.5, -6.35],
        [-1.5, -8.3],
        [-4.1, -8.5],
      ]) {
        for (let style = 0; style < 3; style++) {
          const row = {
            target: target.join(','),
            style: serveStyles[style],
            fault: 0,
            ace: 0,
            poor: 0,
            backup: 0,
          };
          for (let i = 0; i < 200; i++) {
            seed = 3510 + i * 387;
            beginServe();
            selectServeType(style);
            serve.target = target;
            serve.release = serveTiming();
            serve.contact = serve.release + 0.095;
            strikeServe();
            if (serve.result !== 'pass') row[serve.result === 'ace' ? 'ace' : 'fault']++;
            else {
              if (shot.idx === 4) row.backup++;
              if (serve.quality < 0.47) row.poor++;
            }
          }
          rows.push(row);
        }
      }
      return rows;
    });
    console.table(groups);
    assert.ok(groups[2].backup > groups[0].backup && groups[2].backup > groups[1].backup);
    assert.ok(groups[5].poor > groups[3].poor && groups[5].poor < groups[4].poor);
    assert.ok(groups[8].fault > groups[6].fault);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
