import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile } from "node:fs/promises";
import { join } from "node:path";
const artifact = "/tmp/mindmap-root-drag-plugin";
await mkdir(artifact, { recursive: true });
await copyFile("dist/main.js", join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(name, join(artifact, name));
}
const source = "# Root\n\n## Child\n";
const host = await launchObsidianHost(source, [{ id: "oh-my-mindmap-studio", path: artifact }]);
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
try {
  await host.page.evaluate(async () => {
    const leaf = app.workspace.getLeaf(true);
    await leaf.setViewState({
      type: "mindmap-view",
      state: { file: "Test.mindmap.md" },
      active: true,
    });
    window.__rootDragView = leaf.view;
  });
  await host.page.waitForFunction(() => __rootDragView.canvas?.layout?.placed?.size === 2);
  const drag = async () => {
    await host.page.evaluate(async () => {
      const win = require("@electron/remote").getCurrentWindow();
      win.show();
      win.focus();
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });
    const before = await host.page.evaluate(() => {
      const c = __rootDragView.canvas;
      c.userFit();
      c.select(null, "replace");
      const root = c.doc.root.virtual ? c.doc.root.children[0] : c.doc.root;
      const rect = c.els.get(root.id).getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
        tx: c.tx,
        ty: c.ty,
        id: root.id,
      };
    });
    await host.page.mouse.move(before.x, before.y);
    await host.page.mouse.down();
    await host.page.mouse.move(before.x + 70, before.y + 40, { steps: 5 });
    console.log(
      "gesture-state",
      await host.page.evaluate(() => {
        const c = __rootDragView.canvas;
        return {
          file: __rootDragView.file.path,
          editable: c.opts.editable,
          pan: c.pan,
          drag: c.drag && {
            node: c.drag.node.text,
            movers: c.drag.movers.map((n) => n.text),
            target: c.drag.target?.parent.text,
          },
        };
      }),
    );
    await host.page.mouse.up();
    return before;
  };
  const single = await drag();
  const singleResult = await host.page.evaluate(async (before) => {
    const view = __rootDragView;
    const c = view.canvas;
    if (Math.abs(c.tx - before.tx - 70) > 1 || Math.abs(c.ty - before.ty - 40) > 1) {
      throw Error("Single root did not pan the canvas");
    }
    if (c.doc.root.float || c.doc.root.virtual) {
      throw Error("Single root became a floating tree");
    }
    await view.save();
    return { pan: true, data: await app.vault.read(view.file) };
  }, single);
  if (singleResult.data !== source) {
    throw Error("Single-root pan wrote Markdown");
  }
  await host.page.evaluate(async () => {
    await app.vault.create("Forest.mindmap.md", "# One\n\n## Child\n\n# Two\n");
    const leaf = __rootDragView.leaf;
    await leaf.setViewState({
      type: "mindmap-view",
      state: { file: "Forest.mindmap.md" },
      active: true,
    });
    window.__rootDragView = leaf.view;
  });
  await host.page.waitForFunction(() => __rootDragView.canvas?.layout?.placed?.size === 3);
  const multiple = await drag();
  const multipleResult = await host.page.evaluate(async (before) => {
    const view = __rootDragView;
    const c = view.canvas;
    const root = c.nodeById.get(before.id);
    if (!root.float) {
      throw Error(
        "Forest root did not move independently: " +
          JSON.stringify({
            root: root?.text,
            roots: c.doc.root.children.map((n) => ({ text: n.text, float: n.float })),
            before,
            drag: !!c.drag,
            pan: c.pan,
          }),
      );
    }
    await view.save();
    if (!view.data.includes("pos:")) {
      throw Error("Forest position was not saved");
    }
    view.undo();
    await view.save();
    if (view.data.includes("pos:")) {
      throw Error("Forest move undo failed");
    }
    return { moveTree: true, saved: true, undo: true };
  }, multiple);
  console.log(JSON.stringify({ single: singleResult, multiple: multipleResult, errors }));
  if (errors.length) {
    throw Error(errors.join("\n"));
  }
} finally {
  await host.close();
}
