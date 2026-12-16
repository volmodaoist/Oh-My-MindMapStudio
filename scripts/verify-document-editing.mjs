import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const artifact = "/tmp/gogoga-document-plugin";
await mkdir(artifact, { recursive: true });
await copyFile(join(root, "dist/main.js"), join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(join(root, name), join(artifact, name));
}
const source = "# A\n\n## One\n\n# B\n\n## Two\n";
const host = await launchObsidianHost(source, [{ id: "oh-my-mindmap-studio", path: artifact }]);
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
try {
  await host.page.evaluate(async () => {
    const win = require("@electron/remote").getCurrentWindow();
    win.show();
    win.focus();
    const file = app.vault.getAbstractFileByPath("Test.mindmap.md");
    const map = app.workspace.getLeaf(true);
    await map.setViewState({ type: "mindmap-view", state: { file: file.path }, active: true });
    const markdown = app.workspace.getLeaf("split", "vertical");
    await app.plugins.plugins["oh-my-mindmap-studio"].openAsMarkdown(file, markdown, "source");
    window.__editing = { map: map.view, markdown: markdown.view };
  });
  await host.page.waitForFunction(
    () => __editing.map.canvas?.layout && __editing.markdown.editor?.getValue().includes("## Two"),
  );
  await host.page.evaluate(() => {
    const { map, markdown } = __editing;
    // Send a native transaction, then a map edit before the native batch timer fires.
    markdown.editor.replaceRange("Native edit", { line: 2, ch: 3 }, { line: 2, ch: 6 });
    map.canvas.doc.root.children[1].children[0].text = "Map edit";
    map.canvas.notify();
  });
  await host.page.waitForFunction(() =>
    ["Native edit", "Map edit"].every(
      (text) =>
        __editing.map.data.includes(text) && __editing.markdown.editor.getValue().includes(text),
    ),
  );
  await host.page.evaluate(async () => {
    await __editing.map.save();
  });
  await host.page.waitForFunction(
    async () =>
      ["Native edit", "Map edit"].every((text) => __editing.map.session.text.includes(text)) &&
      (await app.vault.read(__editing.map.file)).includes("Map edit"),
  );
  const merged = await host.page.evaluate(() => __editing.map.data);
  await host.page.evaluate(async () => {
    const { map, markdown } = __editing;
    const other = await app.vault.create("Other.md", "# Other\n");
    markdown.editor.replaceRange(" switched", { line: 2, ch: 14 });
    await markdown.leaf.setViewState({
      type: "markdown",
      state: { file: other.path, mode: "source" },
      active: true,
    });
    // Let a source-bound note editor emit transactions carrying this file's metadata.
    app.workspace.setActiveLeaf(map.leaf, { focus: true });
    map.plugin.settings.noteLiveEdit = true;
    map.canvas.toggleNotePopover(map.canvas.doc.root.children[0].children[0], true);
  });
  await host.page.locator(".mm-popover.is-live .cm-content").click();
  await host.page.keyboard.type("Embedded fragment");
  await host.page.evaluate(async () => {
    __editing.map.canvas.closePopover();
    await __editing.map.save();
  });
  const report = await host.page.evaluate(async (merged) => {
    const map = __editing.map;
    const disk = await app.vault.read(map.file);
    if (
      !disk.startsWith("# A") ||
      !disk.includes("# B") ||
      !disk.includes("Embedded fragment") ||
      !disk.includes("Map edit")
    ) {
      throw Error("Fragment replaced full document: " + disk);
    }
    const other = await app.vault.read(app.vault.getAbstractFileByPath("Other.md"));
    if (other !== "# Other\n") {
      throw Error("Pending transaction crossed file switch: " + other);
    }
    return {
      merged,
      disk,
      other,
      nativeAndMapMerged: true,
      fragmentIsolated: true,
      fileSwitchIsolated: true,
    };
  }, merged);
  if (errors.length) {
    throw Error(errors.join("\n"));
  }
  await writeFile(
    "/tmp/gogoga-document-editing.json",
    JSON.stringify({ report, errors, directory: host.directory }, null, 2),
  );
  console.log(JSON.stringify({ report, errors, directory: host.directory }));
} catch (error) {
  console.error(
    "Document regression state",
    await host.page
      .evaluate(() => ({
        visibility: document.visibilityState,
        map: window.__editing?.map?.data,
        markdownType: window.__editing?.markdown?.getViewType(),
        native: window.__editing?.markdown?.editor?.getValue(),
        session: window.__editing?.map?.session?.text,
      }))
      .catch(() => null),
  );
  throw error;
} finally {
  await host.close();
}
