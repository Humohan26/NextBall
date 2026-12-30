// 按初始化顺序拼成单个本地页面。比赛时没有服务器、模块加载器或网络依赖。
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r\n/g, '\n');
const version = JSON.parse(read('package.json')).version;
const modules = [
  'rules',
  'arena',
  'settings',
  'attack',
  'rotation',
  'game',
  'libero',
  'relay',
  'counter',
  'drill',
  'reception',
  'serve',
  'serve-view',
  'service-practice',
  'receive-serve',
  'opening',
  'rotation-panel',
  'controls',
  'squad',
  'portrait',
  'view',
];
const source = modules
  .map((name) => '// ── src/' + name + '.js ──\n' + read('src/' + name + '.js'))
  .join('\n');
const template = read('src/template.html');
if (template.split('/* STYLE */').length !== 2 || template.split('{{VERSION}}').length !== 2)
  throw Error('样式和版本号需要各一个插入点');
if (template.split('// SOURCE').length !== 2) throw Error('页面中需要一个脚本插入点');
const script = "const edition = '单分篇 v" + version + "';\n" + source;
new Function("'use strict';\n" + script);
const html = template
  .replace('/* STYLE */', () => read('src/style.css'))
  .replace('{{VERSION}}', version)
  .replace('// SOURCE', () => script);
const output = path.join(root, 'index.html');
if (process.argv.includes('--check')) {
  if (read('index.html') !== html) throw Error('入口与源码不一致，请先运行 npm run build');
} else {
  fs.writeFileSync(output, html);
}
