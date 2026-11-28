import { launchObsidianHost } from './obsidian-host.mjs';
import { mkdir, copyFile, writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url)), artifact = '/tmp/gogoga-footnote-plugin';
await mkdir(artifact, { recursive: true });
await copyFile(join(root, 'dist/main.js'), join(artifact, 'main.js'));
for (const name of ['manifest.json', 'styles.css']) await copyFile(join(root, name), join(artifact, name));
const source = '# A[^b]\n\n# B\n%%fold:1%%\n\n## Definition\n\n[^b]: **Cross-tree note**\n  Second line\n';
const pluginId = JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8')).id;
const host = await launchObsidianHost(source, [{ id: pluginId, path: artifact }]);
const errors = []; host.page.on('pageerror', error => errors.push(String(error)));
try {
  await host.page.evaluate(async pluginId => {
    const win = require('@electron/remote').getCurrentWindow(); win.show(); win.focus();
    const leaf = app.workspace.getLeaf(true);
    await app.plugins.plugins[pluginId].openAsMindMap(app.vault.getAbstractFileByPath('Test.mindmap.md'), leaf);
    window.__footnoteView = leaf.view;
 }, pluginId);
  await host.page.waitForFunction(() => __footnoteView.canvas?.layout?.placed.size === 2);
  const badge = host.page.locator('.mm-footnote').first();
  if (await badge.innerText() !== '1') throw Error('Footnote number did not match document reference order');
  await badge.hover();
  await host.page.waitForFunction(() => [...document.querySelectorAll('.mm-footnote-preview strong')].some(el => el.textContent === 'Cross-tree note'));
  const before = await host.page.evaluate(async () => app.vault.read(__footnoteView.file));
  if (before !== source) throw Error('Hover changed Markdown');
  await host.page.screenshot({ path: '/tmp/gogoga-footnote-ui.png' });
  await badge.click();
  await host.page.waitForFunction(() => __footnoteView.canvas?.layout?.placed.size === 3 && __footnoteView.canvas.getPrimary()?.text === 'Definition');
  const report = await host.page.evaluate(async () => {
    await __footnoteView.save();
    return { selected: __footnoteView.canvas.getPrimary().text, text: await app.vault.read(__footnoteView.file), crossTreeJump: true, richHover: true, hoverZeroWrite: true };
  });
  if (errors.length) throw Error(errors.join('\n'));
  await writeFile('/tmp/gogoga-footnote-ui.json', JSON.stringify({ report, errors, directory: host.directory }, null, 2));
  console.log(JSON.stringify({ report, errors, directory: host.directory }));
} catch(error) {
  console.error('footnote-state', await host.page.evaluate(()=>({visibility:document.visibilityState,html:document.querySelector('.mm-footnote-preview')?.innerHTML,errors:app.plugins.plugins['mindmap-studio']?null:'unloaded'})).catch(()=>null));
  await host.page.screenshot({path:'/tmp/gogoga-footnote-failure.png'}).catch(()=>{});throw error;
} finally { await host.close(); }
