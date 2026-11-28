import { launchObsidianHost } from './obsidian-host.mjs';
import {mkdir,copyFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('..',import.meta.url)); const artifact='/tmp/gogoga-content-plugin';await mkdir(artifact,{recursive:true});
await copyFile(join(root,'dist/main.js'),join(artifact,'main.js'));for(const name of ['manifest.json','styles.css'])await copyFile(join(root,name),join(artifact,name));
const pluginsDir=process.env.MINDMAP_TEST_PLUGINS || '/Users/bytedance/Nutstore Files/我的坚果云/云笔记/.obsidian/plugins';
const fixture='# Tabs\n\n````tab\ntab: Short\nShort content\n\ntab: Long\n```shell\necho '+ 'long '.repeat(20)+'\n```\n````\n\n# TikZ\n\n```tikz\n\\begin{document}\n\\begin{tikzpicture}\n\\draw (0,0) circle (1);\n\\end{tikzpicture}\n\\end{document}\n```\n';
const host=await launchObsidianHost(fixture,[{id:'gogoga-mindmap',path:artifact},{id:'obsidian-code-tab',path:join(pluginsDir,'obsidian-code-tab')},{id:'obsidian-tikzjax',path:join(pluginsDir,'obsidian-tikzjax')}]);const errors=[];host.page.on('pageerror',e=>errors.push(String(e)));
try {
 await host.page.evaluate(async()=>{
  const win=require('@electron/remote').getCurrentWindow();win.show();win.focus();window.__handles=[];
  document.addEventListener('obsidian-code-tab-api',event=>{const api=event.detail.api;if(!api)return;event.detail.api={...api,render:async options=>{const handle=await api.render(options);__handles.push(handle);return handle;}};});
  const leaf=app.workspace.getLeaf(true);window.__contentView=leaf.view;await leaf.setViewState({type:'mindmap',state:{file:'Test.mindmap.md'},active:true});window.__contentView=leaf.view;
 });
 await host.page.waitForFunction(()=>__contentView.canvas?.layout?.placed?.size===2);
 await host.page.evaluate(()=>{__contentView.canvas.opts.noteCardFilter=()=> 'all';__contentView.canvas.setNotesExpanded(true);});
 await host.page.waitForFunction(()=>__handles.length===1);
 const before=await host.page.evaluate(()=>{const h=__handles[0],c=__contentView.canvas;h.selectTab(1);return{source:h.getSnapshot().source,active:h.getSnapshot().activeIndex,notes:c.noteEls.size};});
 await host.page.waitForFunction(()=>__contentView.contentEl.querySelector('.mm-note-card svg'));
 await host.page.evaluate(async()=>{const h=__handles[0];const s=h.getSnapshot();await h.apply([{type:'replace-tab',index:1,tab:{title:'Long',content:'Changed from OpenAPI'}}],{expectedRevision:s.revision});await __contentView.save();});
 await host.page.waitForFunction(()=>__contentView.data.includes('Changed from OpenAPI'));
 const report=await host.page.evaluate(async()=>{const view=__contentView,h=__handles[0];const disk=await app.vault.read(view.file);if(!disk.includes('````tab'))throw Error('Outer fence lost');if(!disk.includes('Changed from OpenAPI'))throw Error('Change not saved');view.undo();await view.save();if(!view.data.includes('echo long'))throw Error('No session undo');await view.canvas.prepareContent();return{before:disk,activeTab:h.getSnapshot().activeIndex,handleCount:__handles.length,tikz:!!view.contentEl.querySelector('.mm-note-card svg'),notes:view.canvas.noteEls.size};});
 await host.page.screenshot({path:'/tmp/gogoga-content-ui.png'});console.log(JSON.stringify({before,report,errors,directory:host.directory}));await writeFile('/tmp/gogoga-content-ui.json',JSON.stringify({before,report,errors,directory:host.directory},null,2));if(errors.length)throw Error(errors.join('\n'));
}finally{await host.close();}
