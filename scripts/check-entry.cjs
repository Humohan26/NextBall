// 测试入口可单独指定，例如 node tests/browser.cjs path/to/index.html。
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
// 固定随机种子，让每次测试走同一局。
const entry = pathToFileURL(path.resolve(process.argv[2] || path.join(root, 'index.html'))).href + '#seed=7';
const output = path.join(root, 'test-results');
fs.mkdirSync(output, { recursive: true });
const screenshot = (name) => path.join(output, name + '.png');
function launch() {
  const channel = process.env.NEXTBALL_BROWSER || 'msedge';
  return chromium.launch({ headless: true, ...(channel === 'chromium' ? {} : { channel }) });
}
module.exports = { entry, screenshot, launch };
