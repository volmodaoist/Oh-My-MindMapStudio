import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir,copyFile,writeFile } from 'node:fs/promises';
const root = new URL("..", import.meta.url).pathname;
const artifact='/tmp/gogoga-session-plugin'; await mkdir(artifact,{recursive:true});
await copyFile(root+'/dist/main.js',artifact+'/main.js'); for(const name of ['manifest.json','styles.css']) await copyFile(root+'/'+name,artifact+'/'+name);
const fixture='# A\n\n## One\n\n# B\n\n## Two\n';
const host=await launchObsidianHost(fixture,[{id:'gogoga-mindmap',path:artifact}]); const errors=[]; host.page.on('pageerror',e=>errors.push(String(e)));
try {
 await host.page.evaluate(async()=>{const win=require('@electron/remote').getCurrentWindow();win.show();win.focus(); const file=app.vault.getAbstractFileByPath('Test.mindmap.md'); const leaves=[]; for(let i=0;i<2;i++){ const leaf=i ? app.workspace.getLeaf("split", "vertical") : app.workspace.getLeaf(true); await leaf.setViewState({type:'mindmap',state:{file:file.path},active:true});leaves.push(leaf); }window.__views=leaves.map(l=>l.view); });
 await host.page.waitForFunction(()=>window.__views.every(v=>v.canvas?.layout?.placed?.size===4));
 const report=await host.page.evaluate(async()=>{const [a,b]=window.__views;const initial=await app.vault.read(a.file); if(a.session!==b.session)throw Error('Separate sessions'); const node=a.canvas.doc.root.children[0].children[0]; node.text='Edited'; a.canvas.notify(); if(!b.data.includes('Edited'))throw Error('No broadcast'); await a.save(); const saved=await app.vault.read(a.file); b.undo(); if(!a.data.includes('One'))throw Error('No shared undo');await b.save(); b.redo();await b.save();await app.vault.rename(a.file,'Renamed.md');if(!a.data.startsWith('# A'))throw Error('Rename changed root'); const outside=a.data.replace('Edited','External');await app.vault.modify(a.file,outside);return{initial,saved,shared:true,outside};});
 await host.page.waitForFunction(()=>window.__views.every(v=>v.data.includes('External')));
 await host.page.evaluate(async()=>{const [a,b]=window.__views;a.canvas.doc.root.children[0].children[0].text='Final';a.canvas.notify();await b.leaf.detach();await a.save();if(!(await app.vault.read(a.file)).includes('Final'))throw Error('Close lost draft');});
 const navigation=await host.page.evaluate(async()=>{
  const a=window.__views[0], workspace=app.workspace;
  await workspace.rightSplit.expand();
  const native=await workspace.ensureSideLeaf('outline','right',{active:false,reveal:true});
  workspace.setActiveLeaf(a.leaf,{focus:true});
  app.plugins.plugins['gogoga-mindmap'].outlineSidebar.refresh();
  if(!native.view.contentEl.querySelector('.mm-sidebar-outline')) throw Error('Outline not borrowed');
  if(a.contentEl.querySelector('.mm-outline-host'))throw Error('Old internal outline');
  a.toggleMiniMap();
  a.rememberViewportNow();
  const navigator=a.contentEl.querySelector('.mm-minimap');
  if(!navigator)throw Error('No minimap');
  a.canvas.zoomBy(2);
  const box=navigator.querySelector('.mm-minimap-viewport');
  const fits=box.offsetLeft>=0&&box.offsetTop>=0&&box.offsetLeft+box.offsetWidth<=navigator.clientWidth+1&&box.offsetTop+box.offsetHeight<=navigator.clientHeight+1;
  if(!fits)throw Error('Minimap viewport overflow');
  const markdown=workspace.getLeaf(true);await markdown.openFile(a.file);await markdown.setViewState({type:'markdown',state:{file:a.file.path},active:true});
  workspace.setActiveLeaf(markdown,{focus:true});app.plugins.plugins['gogoga-mindmap'].outlineSidebar.refresh();
  if(native.view.contentEl.querySelector('.mm-sidebar-outline')||native.view.contentEl.hasClass('mm-sidebar-outline-content'))throw Error('Outline not restored');
  workspace.setActiveLeaf(a.leaf,{focus:true});app.plugins.plugins['gogoga-mindmap'].outlineSidebar.refresh();
  return{nativeOutlineBorrowed:true,nativeOutlineRestored:true,minimap:true,minimapViewportFits:fits};
 });
 await host.page.screenshot({path:'/tmp/gogoga-session-ui.png'});await writeFile('/tmp/gogoga-session-ui.json',JSON.stringify({report,navigation,errors,directory:host.directory},null,2));console.log(JSON.stringify({report,navigation,errors,directory:host.directory}));if(errors.length)throw Error(errors.join('\n'));
} finally {await host.close();}
