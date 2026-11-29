/** Real Obsidian: independent body cards, inline annotation editing, save/undo and stale drafts. */
import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile, writeFile, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const root = fileURLToPath(new URL("..", import.meta.url));
const artifact = "/tmp/gogoga-annotation-plugin";
await mkdir(artifact, { recursive: true });
await copyFile(join(root, "dist/main.js"), join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(join(root, name), join(artifact, name));
}
const source =
  '# Topic[^b] %%note:"**Independent annotation**"%%\n\nBody content[^b]\n\n# Definitions\n\n[^b]: **Footnote body**\n';
const pluginId = JSON.parse(await readFile(join(root, "manifest.json"), "utf8")).id;
const host = await launchObsidianHost(source, [{ id: pluginId, path: artifact }]);
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
try {
  await host.page.evaluate(async (pluginId) => {
    const win = require("@electron/remote").getCurrentWindow();
    win.show();
    win.focus();
    const leaf = app.workspace.getLeaf(true);
    await app.plugins.plugins[pluginId].openAsMindMap(
      app.vault.getAbstractFileByPath("Test.mindmap.md"),
      leaf,
    );
    window.__annotationView = leaf.view;
  }, pluginId);
  await host.page.waitForFunction(() => __annotationView.canvas?.layout?.placed.size === 2);
  // 点击/编辑标题不能隐藏已渲染批注，尤其不能令整个节点突然变矮。
  await host.page.evaluate(() => {
    const c = __annotationView.canvas;
    c.select(c.doc.root.children[0]);
  });
  await host.page.waitForFunction(
    () => document.querySelector(".mm-annotation-text")?.textContent === "Independent annotation",
  );
  await host.page.evaluate(() => {
    const c = __annotationView.canvas;
    window.__stableNote = document.querySelector(".mm-annotation-text");
    c.startEdit(c.doc.root.children[0]);
  });
  await host.page.waitForFunction(() => __annotationView.canvas.nodeEditor?.view.hasFocus);
  await host.page.evaluate(() => {
    const note = document.querySelector(".mm-annotation-text");
    if (
      note !== __stableNote ||
      note?.textContent !== "Independent annotation" ||
      __annotationView.canvas.nodeEditor.hasAnnotation
    ) {
      throw Error("Title editing removed/replaced the existing annotation");
    }
    const c = __annotationView.canvas;
    c.nodeEditor.setText("Draft title", 0);
    c.editAnnotation(c.editing);
    if (!c.nodeEditor.hasAnnotation || c.nodeEditor.text !== "Draft title") {
      throw Error("Title and annotation did not share the inline editor");
    }
    c.nodeEditor.activeEditor.setText("Draft annotation", 0);
    c.commitEdit(true);
  });
  const badge = host.page.locator(".mm-annotation-text").first();
  if ((await badge.innerText()) !== "Independent annotation") {
    throw Error("Explicit annotation is not visible");
  }
  if (await host.page.locator(".mm-note-card").count()) {
    throw Error("Annotation hover expanded body");
  }
  const before = await host.page.evaluate(async () => {
    await __annotationView.save();
    return app.vault.read(__annotationView.file);
  });
  if (before !== source) {
    throw Error("Hover wrote Markdown");
  }
  await host.page.evaluate(() => __annotationView.canvas.toggleNotes());
  await host.page.waitForFunction(() =>
    [...document.querySelectorAll(".mm-note-card-body")].some((el) =>
      el.textContent.includes("Body content"),
    ),
  );
  await host.page.evaluate(() => __annotationView.canvas.userFit());
  const footnote = host.page.locator(".mm-note-card-body .mm-footnote").first();
  await footnote.hover();
  await host.page.waitForFunction(
    () => document.querySelector(".mm-footnote-preview strong")?.textContent === "Footnote body",
  );
  if ((await badge.innerText()) !== "Independent annotation") {
    throw Error("Explicit annotation is not visible");
  }
  await host.page.screenshot({ path: "/tmp/gogoga-annotations-ui.png" });
  await badge.click();
  await host.page.waitForFunction(() => __annotationView.canvas.nodeEditor?.hasAnnotation);
  await host.page.evaluate(() => {
    const c = __annotationView.canvas;
    if (
      document.querySelector(".mm-annotation-editor") ||
      c.nodeEditor.activeEditor === c.nodeEditor
    ) {
      throw Error("Annotation opened a dialog instead of the inline note editor");
    }
    c.nodeEditor.activeEditor.setText("Updated\n**annotation**", 0);
  });
  await host.page.screenshot({ path: "/tmp/mindmap-click-annotation-editing.png" });
  await host.page.keyboard.press("Enter");
  await host.page.waitForFunction(() => __annotationView.data.includes("Updated"));
  await host.page.evaluate(async () => {
    await __annotationView.save();
    __annotationView.undo();
    await __annotationView.save();
  });
  await host.page.waitForFunction(
    () => __annotationView.canvas.doc.root.children[0].annotation === "**Independent annotation**",
  );
  await host.page.evaluate(async () => {
    __annotationView.redo();
    await __annotationView.save();
  });
  await host.page.waitForFunction(
    () => __annotationView.canvas.doc.root.children[0].annotation === "Updated\n**annotation**",
  );
  const report = await host.page.evaluate(async () => {
    const view = __annotationView;
    const c = view.canvas;
    const topic = c.doc.root.children[0];
    const saved = await app.vault.read(view.file);
    if (
      !saved.includes("Body content[^b]") ||
      !saved.includes('%%note:"Updated\\n**annotation**"%%')
    ) {
      throw Error("Save mixed body and annotation");
    }
    c.deleteNote(topic);
    await view.save();
    if (
      c.doc.root.children[0].annotation !== "Updated\n**annotation**" ||
      view.data.includes("Body content")
    ) {
      throw Error("Deleting body affected annotation");
    }
    view.undo();
    await view.save();
    const current = c.doc.root.children[0];
    c.editAnnotation(current);
    return {
      hoverZeroWrite: true,
      titleAnnotationStable: true,
      bothInlineEditable: true,
      bodyIndependent: true,
      bodyFootnotes: true,
      sharedUndoRedo: true,
      deleteIndependent: true,
      saved,
    };
  });
  await host.page.evaluate(() => {
    const view = __annotationView;
    view.canvas.nodeEditor.activeEditor.setText("Stale draft", 0);
    const peer = structuredClone(view.session.document);
    const tree = peer.blocks.find(
      (block) => block.kind === "tree" && block.root.data.attrs.note,
    ).root;
    tree.data.attrs.note = "Peer annotation";
    view.session.submit(peer, view.session.text, {});
  });
  await host.page.waitForFunction(() => !__annotationView.canvas.nodeEditor);
  await host.page.evaluate(async () => {
    const view = __annotationView;
    view.canvas.commitEdit();
    await view.save();
    if (
      view.canvas.doc.root.children[0].annotation !== "Peer annotation" ||
      view.data.includes("Stale draft")
    ) {
      throw Error("Stale inline annotation overwrote peer");
    }
    const c = view.canvas;
    c.editAnnotation(c.doc.root.children[0]);
    c.nodeEditor.activeEditor.setText("Cancelled note", 0);
  });
  await host.page.keyboard.press("Escape");
  await host.page.evaluate(async () => {
    const view = __annotationView;
    await view.save();
    if (view.canvas.doc.root.children[0].annotation !== "Peer annotation") {
      throw Error("Escape saved a cancelled annotation");
    }
  });
  await host.page.evaluate(() => __annotationView.canvas.setLocked(true));
  if ((await badge.innerText()) !== "Peer annotation") {
    throw Error("Locked annotation is not visible");
  }
  await badge.click();
  if (await host.page.evaluate(() => !!__annotationView.canvas.nodeEditor)) {
    throw Error("Locked annotation opened editor");
  }
  if (errors.length) {
    throw Error(errors.join("\n"));
  }
  await writeFile(
    "/tmp/gogoga-annotations-ui.json",
    JSON.stringify(
      { ...report, staleProtected: true, lockedReadOnly: true, errors, directory: host.directory },
      null,
      2,
    ),
  );
  console.log(JSON.stringify({ ...report, staleProtected: true, lockedReadOnly: true, errors }));
} catch (error) {
  await host.page.screenshot({ path: "/tmp/gogoga-annotations-failure.png" }).catch(() => {});
  console.error(
    await host.page
      .evaluate(() => ({
        data: __annotationView?.data,
        html: document.querySelector(".mm-annotation-text")?.innerHTML,
        cards: document.querySelectorAll(".mm-note-card").length,
        status: document.querySelector('[role="status"]')?.textContent,
      }))
      .catch(() => null),
  );
  throw error;
} finally {
  await host.close();
}
