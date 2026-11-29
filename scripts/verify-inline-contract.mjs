import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile } from "node:fs/promises";
import { join } from "node:path";
const artifact = "/tmp/mindmap-inline-plugin";
await mkdir(artifact, { recursive: true });
await copyFile("dist/main.js", join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(name, join(artifact, name));
}
const source =
  '# One %%id:a;pos:0,0;note:"Note;side:right";rel:b | "Link;label"%%\n\n## Child %%side:left;fold:1%%\n- Leaf\n\n# Two %%id:b;pos:500,0%%\n\n````tab\ntab: First\nText\n\ntab: Second\n```shell\necho ok\n```\n````\n';
const host = await launchObsidianHost(source, [
  { id: "mindmap-studio", path: artifact },
  {
    id: "obsidian-code-tab",
    path: "/Users/bytedance/Nutstore Files/我的坚果云/云笔记/.obsidian/plugins/obsidian-code-tab",
  },
]);
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
try {
  await host.page.evaluate(async () => {
    const win = require("@electron/remote").getCurrentWindow();
    win.show();
    win.focus();
    const leaf = app.workspace.getLeaf(true);
    await leaf.setViewState({
      type: "mindmap-view",
      state: { file: "Test.mindmap.md" },
      active: true,
    });
    window.__inlineView = leaf.view;
  });
  await host.page.waitForFunction(() => __inlineView.canvas?.layout?.placed?.size === 3);
  await host.page.waitForFunction(() =>
    __inlineView.contentEl.querySelector(".mm-plugin-live button"),
  );
  const report = await host.page.evaluate(async (original) => {
    const view = __inlineView;
    const c = view.canvas;
    if ((await app.vault.read(view.file)) !== original) {
      throw Error("Opening rewrote Markdown");
    }
    const [one, two] = c.doc.root.children;
    if (one.anchor !== "a" || two.anchor !== "b" || one.annotation !== "Note;side:right") {
      throw Error("Inline attributes were not decoded");
    }
    if (one.rels?.[0]?.label !== "Link;label") {
      throw Error("Relationship text was split at a semicolon");
    }
    for (const element of c.els.values()) {
      if (element.querySelector(".mm-label")?.textContent.includes("%%")) {
        throw Error("Attribute markup leaked into node labels");
      }
    }
    c.toggleFold(one.children[0]);
    one.annotation = "Updated;note";
    c.notify();
    await view.save();
    const saved = await app.vault.read(view.file);
    if (
      /^\s*%%/m.test(saved) ||
      !saved.includes('note:"Updated;note"') ||
      !saved.includes("````tab")
    ) {
      throw Error("Save did not preserve the inline protocol and plugin source");
    }
    view.undo();
    await view.save();
    if (view.data.includes("Updated;note")) {
      throw Error("Annotation undo failed");
    }
    return {
      roots: 2,
      openingNoWrite: true,
      attributesHidden: true,
      codeTab: true,
      save: true,
      undo: true,
      markdown: saved,
    };
  }, source);
  console.log(JSON.stringify({ report, errors }));
  if (errors.length) {
    throw Error(errors.join("\n"));
  }
} finally {
  await host.close();
}
