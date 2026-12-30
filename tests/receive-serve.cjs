const assert = require('node:assert/strict');
const { launch, entry, screenshot } = require('../scripts/check-entry.cjs');
(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    p.on('pageerror', (err) => {
      errors.push(err.message);
      console.log(err.message);
    });
    await p.addInitScript(() => (window.requestAnimationFrame = () => 0));
    await p.goto(entry);
    const step = (n) =>
      p.evaluate((n) => {
        for (let i = 0; i < n; i++) tick(1 / 60);
        draw();
        return phase;
      }, n);
    const snap = (name) => p.screenshot({ path: screenshot('receive-serve-' + name) });
    const key = (k) => p.keyboard.press(k);
    const click = (k) => p.locator('[data-key="' + k + '"]').click({ timeout: 2300 });
    const action = (k) => p.locator('[data-do="' + k + '"]').click({ timeout: 2300 });
    const marker = () =>
      p.evaluate(() => {
        const [x, y] = proj(...targetNow()),
          a = receivingCamera(),
          r = canvas.getBoundingClientRect();
        return [
          r.left + ((a.x + a.scale * x) * r.width) / W,
          r.top + ((a.y + a.scale * y) * r.height) / H,
        ];
      });
    await step(0);
    await snap('ready');
    assert.ok(
      await p.evaluate(() =>
        [...$('actions').children].every((b) => b.clientWidth >= b.scrollWidth - 1),
      ),
    );
    await click('E');
    assert.equal(await step(16), 'oppToss');
    await p.keyboard.down('a');
    await step(7);
    await p.keyboard.up('a');
    assert.ok(await p.evaluate(() => team[3].x < -2 && !targetNow()));
    await key('Escape');
    await step(30);
    assert.ok(await p.evaluate(() => stopped && phase === 'oppToss' && t < 0.42));
    await action('restart');
    assert.equal(await step(1), 'oppToss');
    await key('Escape');
    await action('home');
    assert.ok(await p.evaluate(() => phase === 'ready' && incomingServe === null));
    const samples = await p.evaluate(() => {
      const samples = {};
      for (let i = 0; i < 900; i++) {
        seed = 51 + 98451 * i;
        const init = seed;
        beginIncomingServe();
        tick(incomingServe.wind);
        const s = incomingServe;
        if (s.fault) samples[s.fault] ??= init;
        else if (s.owner !== 3) samples.partner ??= init;
        else if (s.zone === '左前短球' || s.zone === '边线深球') {
          samples[s.style] ??= init;
          if (s.drift && Math.abs(s.drift) > 0.7) samples.drift ??= init;
        }
        if (Object.keys(samples).length === 7) break;
      }
      newGame(0);
      return samples;
    });
    console.log(samples);
    assert.equal(Object.keys(samples).length, 7);
    const openSample = async (id) => {
      await p.evaluate((value) => {
        newGame(0);
        seed = value;
      }, samples[id]);
      await key('e');
      const wind = await p.evaluate(() => incomingServe.wind);
      await step(Math.round(0.76 * wind * 60));
      if (id === 1) await snap('toss');
      assert.equal(
        await step(Math.ceil(wind * 60) - Math.round(0.76 * wind * 60) + 3),
        'oppFlight',
      );
    };
    for (const id of [1, 'drift']) {
      await openSample(id);
      await step(11);
      if (id === 1) await snap('read');
      await p.mouse.click(...(await marker()));
      assert.ok(
        await p.evaluate(
          () => Math.hypot(guard.dest[0] - targetNow()[0], guard.dest[1] - targetNow()[1]) < 0.07,
        ),
      );
      await p.evaluate(() => {
        for (let i = 0; i < 110 && phase === 'oppFlight' && !incomingServe.read; i++) tick(1 / 60);
        draw();
      });
      assert.equal(await step(0), 'oppFlight');
      if (id === 'drift') {
        await snap('drift');
        await p.mouse.click(...(await marker()));
      }
      await p.evaluate(() => {
        for (let j = 0; j < 100 && phase === 'oppFlight'; j++) tick(1 / 60);
      });
      assert.equal(await step(0), 'receive');
      assert.equal(await step(90), 'set');
      assert.ok(
        await p.evaluate(
          () =>
            pass &&
            setterSlot === 4 &&
            receiveSlot === 3 &&
            !counter &&
            !serve &&
            !drill &&
            rallyLog[0].text.includes(incomingServe.name),
        ),
      );
      if (id === 1) {
        assert.equal(await p.evaluate(() => pass), 3);
        await key('f');
        assert.equal(await step(59), 'aim');
        await key('a');
        await step(85);
        assert.ok(await p.evaluate(() => chosen === 3 || !!counter));
      }
    }
    await openSample('partner');
    await step(17);
    await snap('partner');
    assert.ok(await p.evaluate(() => cue().partner && cue().col === sky));
    assert.equal(await step(150), 'set');
    assert.ok(
      await p.evaluate(
        () =>
          [0, 1, 2, 4, 5].includes(receiveSlot) &&
          setterSlot === (receiveSlot === 4 ? 1 : 4) &&
          pass > 0,
      ),
    );
    for (const id of ['下网', '出界', 0]) {
      await openSample(id);
      await step(135);
      assert.ok(
        await p.evaluate(
          (ok) => phase === 'result' && won === ok && us + them === 49 && !matchServes.length,
          id !== 0,
        ),
      );
      await click('E');
      assert.equal(await step(1), 'oppToss');
    }
    await openSample(1);
    await step(165);
    await key('Space');
    assert.ok(
      await p.evaluate(
        () =>
          stopped &&
          $('panel').textContent.includes('音驹') &&
          $('panel').textContent.includes('福永'),
      ),
    );
    await action('restart');
    assert.equal(await step(1), 'oppToss');
    await key('Escape');
    await action('home');
    await key('Space');
    assert.equal(await step(1), 'ready');
    await key('t');
    await action('lesson6');
    assert.equal(await step(1), 'read');
    const data = await p.evaluate(() => {
      on = false;
      Object.assign(prefs, presets[1]);
      const rows = [];
      for (const reaction of [Infinity, 0.35, 0.6, 0.8]) {
        const row = {
          reaction: String(reaction),
          solo: 0,
          perfect: 0,
          partial: 0,
          poor: 0,
          miss: 0,
          partners: 0,
          partnerMiss: 0,
          net: 0,
          out: 0,
          drift: 0,
        };
        const zones = new Set(),
          styles = new Set();
        for (let i = 0; i < 360; i++) {
          seed = 51 + 98451 * i;
          beginIncomingServe();
          const s = incomingServe,
            dt = 1 / 50;
          const advance = () => {
            tick(dt);
            const a = receivingCamera(),
              [x, y] = proj(...ball);
            if (a.y + y * a.scale < 13) throw Error('发球超出镜头 ' + y);
          };
          for (let k = 0; k < 100 && phase === 'oppToss'; k++) advance();
          if (phase !== 'oppFlight' || land[1] < -0.01 || ![3, 4].includes(s.server))
            throw Error('发球异常');
          if (i % 40 === 0) {
            const before = seed;
            draw();
            if (before !== seed) throw Error('绘制消耗随机数');
          }
          zones.add(s.zone);
          styles.add(s.style);
          if (s.drift) row.drift++;
          if (!s.fault && Math.abs(land[2] - 0.65) > 0.001) throw Error('触球高度错误');
          if (!s.fault && s.start[2] * (1 - s.cross) + 4 * s.arc * s.cross * (1 - s.cross) < 2.54)
            throw Error('穿网');
          let elapsed = 0;
          for (let k = 0; k < 120 && phase === 'oppFlight'; k++) {
            if (s.owner === 3 && elapsed >= reaction && s.marker) guard.dest = [...s.marker];
            elapsed += dt;
            advance();
          }
          if (s.fault) {
            if (phase !== 'result' || !won) throw Error('对方失误应得分');
            row[s.fault === '下网' ? 'net' : 'out']++;
            continue;
          }
          if (s.owner !== 3) {
            row.partners++;
            if (!s.grade) row.partnerMiss++;
          } else {
            row.solo++;
            row[['miss', 'poor', 'partial', 'perfect'][s.grade]]++;
          }
          if (s.grade) {
            if (
              phase !== 'receive' ||
              pass !== s.grade ||
              receiveSlot !== s.owner ||
              setterSlot === receiveSlot
            )
              throw Error('接球与组织者不匹配');
            if (Math.hypot(flight.a[0] - land[0], flight.a[1] - land[1]) > 0.001)
              throw Error('球路断开');
            if (
              availableAttack(1) !== (pass >= 2 && setterSlot === 4) ||
              availableAttack(3) !== (pass === 3 && setterSlot === 4)
            )
              throw Error('一传战术不匹配');
          } else if (phase !== 'miss') throw Error('未接起时应落地');
        }
        if (zones.size !== 7 || styles.size !== 3) throw Error('覆盖不足');
        rows.push(row);
      }
      return rows;
    });
    console.table(data);
    assert.ok(
      data[0].solo > 260 &&
        data[0].partners > 20 &&
        data[0].net + data[0].out > 0 &&
        !data[0].partnerMiss,
    );
    assert.ok(
      data[0].miss > data[0].solo * 0.75 &&
        data[1].perfect > data[1].solo * 0.68 &&
        data[2].perfect < data[1].perfect,
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
