// 使用 V11 的原始过网球，在两个版本中重放完全相同的防守场景。
const { launch, entry } = require('../scripts/check-entry.cjs');
const { pathToFileURL } = require('node:url'),
  path = require('node:path');
const assert = require('node:assert/strict');
(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage();
    await p.addInitScript(() => (window.requestAnimationFrame = () => 0));
    const open = (file) => p.goto(pathToFileURL(path.resolve(__dirname, file)).href);
    await open('fixtures/v11.html');
    const samples = await p.evaluate(() => {
      const cases = [];
      on = false;
      const go = (...steps) => {
        let k = 600;
        while (!steps.includes(phase) && --k) tick(0.025);
        if (!k) throw Error(phase);
      };
      for (let i = 0; i < 1200; i++) {
        seed = 3510 + i * 387;
        newGame(0);
        assist = true;
        startPlay();
        guard.dest = land;
        go('set');
        choose(i % 4);
        go('aim');
        tip = i % 8 >= 4;
        for (let k = 0; k < 320; k++) {
          const xy = [rand() * 9 - 4.5, -9 * rand()];
          if (shotInfo(xy).result !== 'save') continue;
          smash(xy);
          go('counterDig', 'counterBlock');
          if (phase === 'counterDig' && counter.owner === 3)
            cases.push({ counter, flight, ball, team, opp });
          break;
        }
      }
      return cases;
    });
    const measure = () =>
      p.evaluate((samples) => {
        const rows = {};
        newGame(0);
        if (typeof prefs !== 'undefined') prefs.tempo = 0;
        else assist = true;
        on = false;
        for (const scene of samples) {
          for (const lag of [250, 450, 600, Infinity]) {
            const key = (scene.counter.short ? 'short' : 'deep') + ' ' + lag;
            const row = (rows[key] ??= { total: 0, saved: 0, perfect: 0 });
            resetGuard();
            counter = { ...scene.counter };
            flight = scene.flight;
            ball = scene.ball;
            // V11 没有球员能力字段。沿用旧场景和初始位置，补齐对应号码的速度和触球范围。
            team = scene.team.map(p => {
              if (typeof lineups === 'undefined') return {...p};
              const [, , , speed, reach] = lineups.home.players[p.n];
              return {...p, speed, reach};
            });
            opp = scene.opp.map((p) => ({ ...p }));
            phase = 'counterDig';
            t = 0;
            pass = 0;
            rallyLog = [];
            trail = [];
            let frames = 0;
            while (phase === 'counterDig' && frames < 400) {
              const [x, y] = counter.target,
                dx = x - team[3].x,
                dy = y - team[3].y;
              held.clear();
              if (frames * 10 >= lag) {
                if (Math.abs(dx) > 0.32) held.add(dx < 0 ? 'A' : 'D');
                if (Math.abs(dy) > 0.32) held.add(dy < 0 ? 'W' : 'S');
              }
              tick(0.01);
              frames++;
            }
            if (phase !== 'receive' && phase !== 'miss') throw Error(phase);
            row.total++;
            if (pass) row.saved++;
            if (pass === 3) row.perfect++;
          }
        }
        return rows;
      }, samples);
    const old = await measure();
    await p.goto(entry);
    const next = await measure();
    console.log(JSON.stringify({ n: samples.length, old, next }, null, 2));
    assert.ok(samples.length > 500 && next['short 600'].saved > old['short 600'].saved);
    assert.ok(next['short Infinity'].saved < next['short Infinity'].total * 0.1);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
