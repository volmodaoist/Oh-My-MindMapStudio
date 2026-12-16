import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const root = fileURLToPath(new URL("..", import.meta.url));
const artifact = "/tmp/gogoga-entry-plugin";
await mkdir(artifact, { recursive: true });
await copyFile(join(root, "dist/main.js"), join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(join(root, name), join(artifact, name));
}
const host = await launchObsidianHost("# A %%fold:1%%\n\n## A1\n\n# B\n\n## B1\n", [
  { id: "oh-my-mindmap-studio", path: artifact },
]);
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
try {
  await host.page.evaluate(async () => {
    const win = require("@electron/remote").getCurrentWindow();
    win.show();
    win.focus();
    const l = app.workspace.getLeaf(true);
    await l.setViewState({
      type: "mindmap-view",
      state: { file: "Test.mindmap.md" },
      active: true,
    });
    window.__entryView = l.view;
  });
  await host.page.waitForFunction(() => __entryView.canvas?.layout?.placed?.size === 3);
  await host.page.locator(".gg-mm-node .mm-toggle").first().click();
  await host.page.waitForFunction(() => __entryView.canvas?.layout?.placed?.size === 4);
  const canvasBox = await host.page.locator(".gg-mm-root").first().boundingBox();
  const beforePan = await host.page.evaluate(() => __entryView.canvas.getViewState().tx);
  await host.page.mouse.move(canvasBox.x + 80, canvasBox.y + 80);
  await host.page.mouse.down();
  await host.page.mouse.move(canvasBox.x + 120, canvasBox.y + 100);
  await host.page.mouse.up();
  const afterPan = await host.page.evaluate(() => __entryView.canvas.getViewState().tx);
  if (Math.abs(afterPan - beforePan) < 20) {
    throw Error("Default drag did not pan");
  }
  const panState = await host.page.evaluate(() => __entryView.canvas.getViewState());
  await host.page.keyboard.down("Meta");
  await host.page.mouse.move(canvasBox.x + 50, canvasBox.y + 50);
  await host.page.mouse.down();
  await host.page.mouse.move(canvasBox.x + 200, canvasBox.y + 180);
  if (!(await host.page.locator(".mm-marquee").count())) {
    throw Error("Cmd drag did not create marquee");
  }
  await host.page.mouse.up();
  await host.page.keyboard.up("Meta");
  if ((await host.page.evaluate(() => __entryView.canvas.getViewState().tx)) !== panState.tx) {
    throw Error("Cmd marquee moved viewport");
  }
  await host.page.evaluate(() => {
    __entryView.canvas.opts.marqueeDrag = () => true;
  });
  await host.page.mouse.move(canvasBox.x + 50, canvasBox.y + 50);
  await host.page.mouse.down();
  await host.page.mouse.move(canvasBox.x + 200, canvasBox.y + 180);
  if (!(await host.page.locator(".mm-marquee").count())) {
    throw Error("Selection default did not create marquee");
  }
  await host.page.mouse.up();
  await host.page.keyboard.down("Meta");
  await host.page.mouse.move(canvasBox.x + 50, canvasBox.y + 50);
  await host.page.mouse.down();
  await host.page.mouse.move(canvasBox.x + 100, canvasBox.y + 100);
  await host.page.mouse.up();
  await host.page.keyboard.up("Meta");
  if (await host.page.locator(".mm-marquee").count()) {
    throw Error("Cmd pan created marquee");
  }
  await host.page.evaluate(() => {
    __entryView.canvas.opts.marqueeDrag = () => false;
  });
  await host.page
    .locator(".gg-mm-root")
    .first()
    .dblclick({ position: { x: 70, y: 70 } });
  if (!(await host.page.evaluate(() => __entryView.canvas.editingIsNew))) {
    throw Error("Blank double click did not create an editable topic");
  }
  await host.page.keyboard.insertText("Independent topic");
  await host.page.keyboard.press("Enter");
  await host.page.keyboard.press("Enter");
  await host.page.evaluate(() => __entryView.undo());
  if ((await host.page.evaluate(() => __entryView.canvas.layout.placed.size)) !== 4) {
    throw Error("Topic creation did not undo in one step");
  }
  const report = await host.page.evaluate(async () => {
    const plugin = app.plugins.plugins["oh-my-mindmap-studio"];
    const ids = [
      "create-new-mindmap",
      "create-mindmap-here",
      "search-mindmap-nodes",
      "mindmap-fit-view",
      "mindmap-arrange",
      "mindmap-split-links-all",
      "mindmap-export-png",
      "mindmap-open-md-as-view",
      "mindmap-back-to-markdown",
    ];
    for (const id of ids) {
      if (!app.commands.commands["oh-my-mindmap-studio:" + id]) {
        throw Error("Missing command " + id);
      }
    }
    await __entryView.save();
    const folds = await app.vault.read(__entryView.file);
    if (folds.includes("fold:1")) {
      throw Error("Fold not saved");
    }
    const source = "# React\n\n## Basic\n";
    const file = await app.vault.create("ordinary.md", source);
    const leaf = app.workspace.getLeaf(true);
    await leaf.openFile(file);
    window.__plainLeaf = leaf;
    window.__plainFile = file;
    if (!leaf.view.containerEl.querySelector(".mm-view-switch")) {
      plugin.syncMapButtons();
    }
    if (!leaf.view.containerEl.querySelector(".mm-view-switch")) {
      throw Error("No temporary map button");
    }
    app.workspace.setActiveLeaf(leaf, { focus: true });
    app.commands.executeCommandById("oh-my-mindmap-studio:mindmap-open-md-as-view");
    return { commands: ids, foldExpanded: true, defaultPan: true, blankH1Creation: true, source };
  });
  await host.page.waitForFunction(
    () => __plainLeaf.view.getViewType() === "mindmap-view" && __plainLeaf.view.canvas?.layout,
  );
  const editing = await host.page.evaluate(async () => {
    const v = __plainLeaf.view;
    const before = await app.vault.read(__plainFile);
    if (before !== "# React\n\n## Basic\n") {
      throw Error("Open wrote properties");
    }
    v.canvas.doc.root.text = "React / knowledge?";
    v.canvas.notify();
    await v.save();
    if (v.dirty) {
      throw Error("Native save flag stale");
    }
    if (__plainFile.path !== "ordinary.md") {
      throw Error("Root edit renamed file");
    }
    await app.fileManager.renameFile(__plainFile, "renamed.md");
    if (v.canvas.doc.root.text !== "React / knowledge?") {
      throw Error("Rename changed root");
    }
    await app.vault.create("React.md", "# React note\n");
    v.canvas.startEdit(v.canvas.doc.root);
    return {
      before,
      temporaryView: true,
      renameIndependent: true,
      nativeDirty: v.dirty,
      nativeSaved: v.lastSavedData,
      sessionDirty: v.session.dirty,
    };
  });
  await host.page.keyboard.type("[[Re");
  await host.page.waitForFunction(() =>
    __plainLeaf.view.contentEl.querySelector(".mm-link-suggest-item"),
  );
  await host.page.keyboard.press("Enter");
  await host.page.keyboard.press("Enter");
  await host.page.evaluate(async () => {
    __plainLeaf.view.canvas.flush();
    await __plainLeaf.view.save();
    __plainLeaf.view.canvas.startEdit(__plainLeaf.view.canvas.doc.root);
  });
  await host.page.keyboard.insertText("学习 [[React]]");
  await host.page.keyboard.press("Enter");
  await host.page.keyboard.press("Enter");
  await host.page.evaluate(() => {
    const v = __plainLeaf.view;
    if (v.canvas.doc.root.children.length !== 1) {
      throw Error("Split occurred by default");
    }
    v.plugin.settings.autoSplitMixedLinks = true;
    v.canvas.startEdit(v.canvas.doc.root);
  });
  await host.page.keyboard.insertText("学习 [[React]] 与 [[Other]]");
  await host.page.keyboard.press("Enter");
  await host.page.keyboard.press("Enter");
  await host.page.evaluate(async () => {
    const v = __plainLeaf.view;
    if (v.canvas.doc.root.children.length !== 3) {
      throw Error("Opt-in split did not create children");
    }
    v.undo();
    if (v.canvas.doc.root.children.length !== 1 || v.canvas.doc.root.text !== "学习 [[React]]") {
      throw Error("Split was not one undo transaction");
    }
    await v.save();
    app.commands.executeCommandById("oh-my-mindmap-studio:create-new-mindmap");
  });
  await host.page.waitForFunction(
    () =>
      app.workspace.getActiveFile()?.path.endsWith(".mindmap.md") &&
      app.workspace.getActiveFile()?.path !== "Test.mindmap.md",
  );
  const creation = await host.page.evaluate(async () => {
    const file = app.workspace.getActiveFile();
    const text = await app.vault.read(file);
    if ((text.match(/^# /gm) || []).length !== 1 || /^## /m.test(text)) {
      throw Error("Default children");
    }
    if (!text.includes("mindmap: true")) {
      throw Error("No creation marker");
    }
    return { path: file.path, text, wikiCompletion: true };
  });
  await host.page.screenshot({ path: "/tmp/gogoga-entry-ui.png" });
  await host.page.evaluate(async () => {
    const ws = app.workspace;
    const graph = await app.vault.create(
      "Example.graph.md",
      "---\nmindmap: true\n---\n\n# Graph\n",
    );
    const mindmap = app.vault.getFileByPath("Test.mindmap.md");
    const routeLeaf = ws.getLeaf(true);
    await routeLeaf.openFile(graph);
    if (routeLeaf.view.getViewType() !== "markdown") {
      throw Error("Studio claimed a non-mindmap path");
    }
    await routeLeaf.openFile(mindmap);
    if (routeLeaf.view.getViewType() !== "mindmap-view") {
      throw Error("Studio did not route its own mindmap path");
    }

    const leaf = ws.getLeaf(true);
    const proto = Object.getPrototypeOf(leaf);
    const studioSetViewState = proto.setViewState;
    let reachedOuterHook = false;
    const outerHook = function (state, ...args) {
      if (state.state?.file === graph.path) {
        reachedOuterHook = true;
      }
      return studioSetViewState.call(this, state, ...args);
    };
    proto.setViewState = outerHook;
    await app.plugins.disablePlugin("oh-my-mindmap-studio");
    await leaf.openFile(graph);
    if (proto.setViewState !== outerHook || !reachedOuterHook) {
      throw Error("Disabling Studio detached a later file-opening hook");
    }
    await leaf.openFile(mindmap);
    if (leaf.view.getViewType() !== "markdown") {
      throw Error("Disabled Studio still routes mindmap files");
    }
    proto.setViewState = studioSetViewState;
    await leaf.openFile(graph);
    if (proto.setViewState === studioSetViewState) {
      throw Error("Inactive Studio hook did not detach once back at the top");
    }
  });
  console.log(JSON.stringify({ report, editing, creation, errors, directory: host.directory }));
  await writeFile(
    "/tmp/gogoga-entry-ui.json",
    JSON.stringify({ report, editing, creation, errors, directory: host.directory }, null, 2),
  );
  if (errors.length) {
    throw Error(errors.join("\n"));
  }
} finally {
  await host.close();
}
