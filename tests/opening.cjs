const assert = require('node:assert/strict');
const { launch, entry, screenshot } = require('../scripts/check-entry.cjs');

(async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => (window.requestAnimationFrame = () => 0));
    await page.goto(entry);
    const press = (key) => page.keyboard.press(key);
    const action = (name) => page.locator('[data-do="' + name + '"]').click({ timeout: 2500 });
    const key = (k) => page.locator('[data-key="' + k + '"]');
    const snap = async (name) => {
      await page.evaluate(() => {
        for (let i = 0; i < 64; i++) tick(0.02);
        draw();
      });
      await page.waitForTimeout(160);
      await page.screenshot({ path: screenshot(name) });
    };
    await snap('opening');
    assert.deepEqual(await page.locator('#actions button').evaluateAll(
      (buttons) => buttons.map((b) => b.dataset.key)), ['R', 'E', 'T', 'F']);
    await press('Space');
    assert.ok(await page.evaluate(() => phase === 'ready' && seed === 7));
    await press('l');
    assert.equal(await page.locator('.rot-modes button').count(), 2);
    await action('rot-home-2');
    await action('rot-away-2');
    await action('rot-apply');
    await key('R').hover();
    await snap('opening-serve');
    assert.match(await key('R').innerText(), /日向发球 · 田中主防/);
    assert.match(await key('E').innerText(), /黑尾发球 · 西谷主防/);
    const before = await page.evaluate(() => team.find((p) => p.n === 5).x);
    await key('E').hover();
    const mid = await page.evaluate(() => {
      tick(0.05);
      return team.find((p) => p.n === 5).x;
    });
    await snap('opening-receive');
    const after = await page.evaluate(() => team.find((p) => p.n === 5).x);
    assert.ok(Math.abs(mid - after) > 0.01 && Math.abs(mid - before) > 0.01);
    assert.ok(await page.evaluate(() => preview.mode === 'receive' && team[3].lib &&
      !opp.some((p) => p.lib) && seed === 7 && selection.mode === 'serve'));
    await press('l');
    assert.equal(await page.locator('[data-do=rot-mode-receive]').getAttribute('aria-pressed'), 'true');
    await action('rot-home-5');
    await action('resume');
    await key('E').click();
    assert.ok(await page.evaluate(() => phase === 'oppToss' && incomingServe.name === '黑尾' &&
      homeSix.round === 2 && awaySix.round === 2));
    await press('Escape');
    await action('home');
    await key('R').focus();
    await press('Enter');
    assert.ok(await page.evaluate(() => phase === 'serveAim' && homeServer().n === 10));
    await press('Escape');
    await action('home');
    await press('t');
    await snap('opening-drills');
    assert.ok(await page.evaluate(() => $('panel').scrollHeight <= $('panel').clientHeight + 1));
    await action('lesson6');
    await press('Escape');
    await snap('opening-pause');
    await action('lessons');
    await action('lesson0');
    await press('Escape');
    await action('lessons');
    await action('lesson6');
    assert.ok(await page.evaluate(() => phase === 'read' && defenseRally && !drill &&
      homeSix.round === 2 && team[3].lib && awaySix.round === 2 && !document.querySelector('.score').hidden));
    await page.evaluate(() => {
      for (let i = 0; i < 250 && phase !== 'result'; i++) tick(0.02);
    });
    await press('Space');
    await action('home');
    assert.ok(await page.evaluate(() => phase === 'ready' && !defenseRally && us + them === 48));
    const checks = await page.evaluate(() => {
      let count = 0;
      const serialize = () => JSON.stringify([...team, ...opp].map((p) => [p.n, p.x, p.y]));
      const record = () => JSON.stringify({seed, selection, us, them, rallyLog, matchServes, stats});
      for (let home = 1; home <= 6; home++) {
        for (let away = 0; away <= 6; away++) {
          for (const mode of ['serve', 'receive']) {
            Object.assign(selection, {home, away});
            newGame(0);
            const initial = record();
            for (const m of ['receive', 'serve', mode]) {
              changePreview(m);
              tick(0.04);
            }
            for (let i = 0; i < 64; i++) tick(0.02);
            if (initial !== record()) throw Error('预览改变了比赛记录');
            const positions = serialize();
            const button = $('actions').querySelector('.previewing');
            const server = (mode === 'serve' ? homeSix : awaySix).positions[0];
            if (!button.textContent.includes(server.short + '发球') ||
              !button.textContent.includes(team[3].short + '主防')) throw Error('发球或防守提示错误');
            act(button.dataset.key);
            if (positions !== serialize()) throw Error([home, away, mode, '预览与实际站位不一致']);
            count++;
          }
        }
      }
      return count;
    });
    assert.equal(checks, 84);
    assert.deepEqual(errors, []);
    console.log('首页预览与实战一致', checks, '组，防反实战、换组、复盘通过');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
