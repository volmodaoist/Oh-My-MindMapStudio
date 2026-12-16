/** 真实鼠标双击：单树、多树和无 H1；位置、取消、保存与撤销，以及背景控件隔离。 */
import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile } from "node:fs/promises";
import { join } from "node:path";
const artifact = "/tmp/mindmap-blank-topic-plugin";
await mkdir(artifact, { recursive: true });
await copyFile("dist/main.js", join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(name, join(artifact, name));
}
const host = await launchObsidianHost("# One\n\n## Child\n", [
  { id: "oh-my-mindmap-studio", path: artifact },
]);
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
try {
  const report = [];
  for (const [index, source, count] of [
    [0, "# One\n\n## Child\n", 1],
    [1, "# One\n\n# Two\n", 2],
    [2, "Text without a heading.\n", 0],
  ]) {
    await host.page.evaluate(
      async ({ index, source }) => {
        const win = require("@electron/remote").getCurrentWindow();
        win.show();
        win.focus();
        if (window.__blankLeaf) {
          __blankLeaf.detach();
        }
        const file =
          index === 0
            ? app.vault.getAbstractFileByPath("Test.mindmap.md")
            : await app.vault.create(`Case${index}.mindmap.md`, source);
        const leaf = app.workspace.getLeaf(true);
        await leaf.setViewState({ type: "mindmap-view", state: { file: file.path }, active: true });
        window.__blankLeaf = leaf;
      },
      { index, source },
    );
    await host.page.waitForFunction(() => __blankLeaf.view.canvas?.layout);
    const before = await host.page.evaluate(() => {
      const c = __blankLeaf.view.canvas;
      // 固定缩放与平移，检查事件坐标转换而非只在 100% 视图下碰巧正确。
      c.setViewState({ tx: 450, ty: 300, k: 0.8 });
      const box = c.el.getBoundingClientRect();
      return {
        x: box.left + 110,
        y: box.top + 130,
        world: c.toWorld(box.left + 110, box.top + 130),
      };
    });
    await host.page.mouse.dblclick(before.x, before.y);
    await host.page.waitForFunction(() => __blankLeaf.view.canvas.editingIsNew);
    await host.page.keyboard.insertText(`New ${index}`);
    await host.page.keyboard.press("Enter");
    await host.page.keyboard.press("Enter");
    const result = await host.page.evaluate(
      async ({ index, count, before }) => {
        const v = __blankLeaf.view;
        const c = v.canvas;
        const roots = c.doc.root.virtual ? c.doc.root.children : [c.doc.root];
        const node = roots.find((n) => n.text === `New ${index}`);
        if (roots.length !== count + 1 || !node || node.level !== 1) {
          throw Error("Not an independent H1");
        }
        const p = c.layout.placed.get(node.id);
        if (
          Math.abs(p.x + p.w / 2 - before.world.x) > 1 ||
          Math.abs(p.y + p.h / 2 - before.world.y) > 1
        ) {
          throw Error("Topic moved away from the double click");
        }
        await v.save();
        const saved = await app.vault.read(v.file);
        if (!saved.includes(`# New ${index} %%pos:`)) {
          throw Error("Position was not saved inline");
        }
        v.undo();
        await v.save();
        if (v.data.includes(`# New ${index}`)) {
          throw Error("Creation undo failed");
        }
        v.redo();
        await v.save();
        if (!v.data.includes(`# New ${index}`)) {
          throw Error("Creation redo failed");
        }
        return { roots: roots.length, savedPosition: node.float, undo: true, redo: true };
      },
      { index, count, before },
    );
    // 空主题取消，不应创建写盘/撤销快照。
    const savedBeforeCancel = await host.page.evaluate(() => __blankLeaf.view.data);
    await host.page.mouse.dblclick(before.x + 25, before.y + 80);
    await host.page.waitForFunction(() => __blankLeaf.view.canvas.editingIsNew);
    await host.page.keyboard.press("Escape");
    await host.page.evaluate(async (expected) => {
      const v = __blankLeaf.view;
      await v.save();
      if ((await app.vault.read(v.file)) !== expected) {
        throw Error("Cancel changed Markdown");
      }
      const c = v.canvas;
      const fake = document.createElement("button");
      c.overlay.append(fake);
      fake.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      fake.remove();
      if (c.editing) {
        throw Error("Control double click created a topic");
      }
      c.opts.editable = false;
      c.el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      c.opts.editable = true;
      if (c.editing) {
        throw Error("Read-only double click created a topic");
      }
      c.el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, metaKey: true }));
      if (c.editing) {
        throw Error("Modified double click created a topic");
      }
    }, savedBeforeCancel);
    report.push({ ...result, cancel: true, controlsIsolated: true });
  }
  await host.page.screenshot({ path: "/tmp/mindmap-blank-topic.png" });
  console.log(JSON.stringify({ report, errors }));
  if (errors.length) {
    throw Error(errors.join("\n"));
  }
} finally {
  await host.close();
}
