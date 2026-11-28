/** Real Obsidian: independent body cards, annotation hover, save/undo and stale drafts. */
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
  '# Topic[^b]\n%%note:"**Independent annotation**"%%\n\nBody content[^b]\n\n# Definitions\n\n[^b]: **Footnote body**\n';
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
  const footnote = host.page.locator(".mm-note-card-body .mm-footnote").first();
  await footnote.hover();
  await host.page.waitForFunction(
    () => document.querySelector(".mm-footnote-preview strong")?.textContent === "Footnote body",
  );
  if ((await badge.innerText()) !== "Independent annotation") {
    throw Error("Explicit annotation is not visible");
  }
  await host.page.screenshot({ path: "/tmp/gogoga-annotations-ui.png" });
  await badge.dblclick();
  const editor = host.page.locator(".mm-annotation-editor textarea");
  await editor.fill("Updated\n**annotation**");
  await host.page.locator(".mm-annotation-actions button").last().click();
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
    current.annotation = "Peer annotation";
    c.render();
    c.notify();
    return {
      hoverZeroWrite: true,
      bodyIndependent: true,
      bodyFootnotes: true,
      sharedUndoRedo: true,
      deleteIndependent: true,
      saved,
    };
  });
  await editor.fill("Stale draft");
  await host.page.locator(".mm-annotation-actions button").last().click();
  await host.page.waitForFunction(
    () => !!document.querySelector('.mm-annotation-editor [role="status"]')?.textContent,
  );
  if (
    (await host.page.evaluate(() => __annotationView.canvas.doc.root.children[0].annotation)) !==
    "Peer annotation"
  ) {
    throw Error("Stale annotation overwrote peer");
  }
  await host.page.locator(".mm-annotation-actions button").first().click();
  await host.page.evaluate(() => __annotationView.canvas.setLocked(true));
  if ((await badge.innerText()) !== "Peer annotation") {
    throw Error("Locked annotation is not visible");
  }
  await badge.dblclick();
  if (await host.page.locator(".mm-annotation-editor").count()) {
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
