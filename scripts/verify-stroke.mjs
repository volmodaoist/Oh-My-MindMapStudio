import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile } from "node:fs/promises";
import { join } from "node:path";
const artifact = "/tmp/mindmap-stroke-plugin";
await mkdir(artifact, { recursive: true });
await copyFile("dist/main.js", join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(name, join(artifact, name));
}
const host = await launchObsidianHost("# Root\n\n## Alpha\n\n- A\n- B\n\n## Beta\n\n- C\n", [
  { id: "mindmap-studio", path: artifact },
]);
const errors = [];
host.page.on("pageerror", (e) => errors.push(String(e)));
try {
  await host.page.evaluate(async () => {
    const leaf = app.workspace.getLeaf(true);
    await leaf.setViewState({
      type: "mindmap-view",
      state: { file: "Test.mindmap.md" },
      active: true,
    });
    window.__strokeView = leaf.view;
  });
  await host.page.waitForFunction(() => __strokeView.canvas?.layout?.placed?.size > 3);
  await host.page.evaluate(() => {
    const c = __strokeView.canvas;
    c.setStructure("logic-right");
    c.userFit();
    c.select(null, "replace");
  });
  if (process.argv.includes("--leaf-only")) {
    const points = await host.page.evaluate(() => {
      const c = __strokeView.canvas;
      return ["A", "B", "C"].map((text) => {
        const node = [...c.nodeById.values()].find((node) => node.text === text);
        const rect = c.els.get(node.id).getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      });
    });
    await host.page.mouse.move(points[0].x - 15, points[0].y);
    await host.page.mouse.down({ button: "right" });
    for (const point of points) {
      await host.page.mouse.move(point.x, point.y, { steps: 2 });
    }
    const preview = await host.page.evaluate(() => {
      const c = __strokeView.canvas;
      const ids = [...c.stroke.hits.ids];
      const names = ids.map((id) => c.nodeById.get(id).text).sort();
      if (JSON.stringify(names) !== JSON.stringify(["Alpha", "Beta"])) {
        throw Error("Leaf previews must target their parents: " + names);
      }
      if (c.el.querySelectorAll(".is-stroke-fold").length !== 2) {
        throw Error("Sibling leaves must share one parent preview");
      }
      if ([...c.nodeById.values()].some((node) => node.folded)) {
        throw Error("Fold committed before release");
      }
      return names;
    });
    await host.page.screenshot({ path: "/tmp/mindmap-leaf-parent-preview.png" });
    await host.page.mouse.up({ button: "right" });
    await host.page.evaluate(async () => {
      const view = __strokeView;
      const c = view.canvas;
      for (const text of ["Alpha", "Beta"]) {
        if (![...c.nodeById.values()].find((node) => node.text === text)?.folded) {
          throw Error("Parent was not folded: " + text);
        }
      }
      await view.save();
      if (!view.data.includes("fold:1")) {
        throw Error("Leaf-triggered fold was not saved");
      }
      view.undo();
      await view.save();
      if ([...c.nodeById.values()].some((node) => node.folded)) {
        throw Error("Leaf-triggered batch was not one undo");
      }
      c.setStructure("logic-right");
      c.userFit();
      c.select(null, "replace");
    });
    const point = await host.page.evaluate(() => {
      const c = __strokeView.canvas;
      const leaf = [...c.nodeById.values()].find((node) => node.text === "A");
      const rect = c.els.get(leaf.id).getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    });
    await host.page.keyboard.down("Meta");
    await host.page.mouse.move(point.x - 15, point.y);
    await host.page.mouse.down({ button: "right" });
    await host.page.mouse.move(point.x, point.y, { steps: 2 });
    await host.page.mouse.up({ button: "right" });
    await host.page.keyboard.up("Meta");
    await host.page.evaluate(async () => {
      const view = __strokeView;
      await view.save();
      const names = [...view.canvas.nodeById.values()].map((node) => node.text);
      if (names.includes("A") || !names.includes("Alpha") || !names.includes("B")) {
        throw Error("Delete must remove the leaf, not its parent");
      }
      view.undo();
      await view.save();
      if (![...view.canvas.nodeById.values()].some((node) => node.text === "A")) {
        throw Error("Leaf deletion undo failed");
      }
    });
    console.log(
      JSON.stringify({ preview, saved: true, oneUndo: true, deleteLeafOnly: true, errors }),
    );
    if (errors.length) {
      throw Error(errors.join("\n"));
    }
  } else {
    const points = async () =>
      host.page.evaluate(() => {
        const c = __strokeView.canvas;
        return ["Alpha", "Beta"].map((text) => {
          const n = [...c.nodeById.values()].find((n) => n.text === text);
          const r = c.els.get(n.id).getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top };
        });
      });
    const drag = async (modifier = false) => {
      await host.page.evaluate(() => {
        const c = __strokeView.canvas;
        c.setStructure("logic-right");
        c.userFit();
        c.select(null, "replace");
      });
      const [a, b] = await points();
      if (modifier) {
        await host.page.keyboard.down("Meta");
      }
      await host.page.mouse.move(a.x, a.top - 15);
      await host.page.mouse.down({ button: "right" });
      await host.page.mouse.move(a.x, a.y, { steps: 2 });
      await host.page.mouse.move(b.x, b.y, { steps: 3 });
      return async () => {
        await host.page.mouse.up({ button: "right" });
        if (modifier) {
          await host.page.keyboard.up("Meta");
        }
      };
    };
    let release = await drag();
    const glow = await host.page.evaluate(() => {
      const c = __strokeView.canvas;
      const trail = c.el.querySelector(".mm-stroke-trail.is-fold");
      if (
        !trail ||
        !trail.querySelector(".mm-stroke-glow") ||
        c.el.querySelectorAll(".is-stroke-fold").length !== 2
      ) {
        throw Error("Fold glow or hit preview missing");
      }
      if ([...c.nodeById.values()].some((n) => n.folded)) {
        throw Error("Committed before release");
      }
      return { foldGlow: true, previewTargets: 2 };
    });
    await host.page.screenshot({ path: "/tmp/mindmap-stroke-fold.png" });
    await release();
    const fold = await host.page.evaluate(async () => {
      const v = __strokeView;
      const c = v.canvas;
      if (
        ["Alpha", "Beta"].some(
          (text) => ![...c.nodeById.values()].find((n) => n.text === text)?.folded,
        )
      ) {
        throw Error("Batch fold failed");
      }
      await v.save();
      const data = v.data;
      if (!data.includes("fold:1")) {
        throw Error("Fold not persisted");
      }
      v.undo();
      await v.save();
      if ([...c.nodeById.values()].some((n) => n.folded)) {
        throw Error("Fold is not one undo");
      }
      return { persisted: true, oneUndo: true };
    });
    release = await drag(true);
    await host.page.evaluate(() => {
      const c = __strokeView.canvas;
      if (
        !c.el.querySelector(".mm-stroke-trail.is-delete") ||
        c.el.querySelectorAll(".is-stroke-delete").length < 2
      ) {
        throw Error("Delete glow missing");
      }
    });
    await host.page.screenshot({ path: "/tmp/mindmap-stroke-delete.png" });
    await release();
    const deletion = await host.page.evaluate(async () => {
      const v = __strokeView;
      await v.save();
      if (v.data.includes("Alpha") || v.data.includes("Beta") || !v.data.includes("Root")) {
        throw Error(
          "Delete batch wrong: " +
            JSON.stringify({
              data: v.data,
              nodes: [...v.canvas.nodeById.values()].map((n) => n.text),
              stroke: v.canvas.stroke,
              pan: v.canvas.pan,
            }),
        );
      }
      v.undo();
      await v.save();
      if (!v.data.includes("Alpha") || !v.data.includes("Beta") || !v.data.includes("- C")) {
        throw Error("Delete is not one undo");
      }
      return { deletedSubtrees: true, oneUndo: true };
    });
    for (const mode of ["escape", "cancel", "blur", "replace"]) {
      release = await drag();
      if (mode === "escape") {
        await host.page.keyboard.press("Escape");
      } else {
        await host.page.evaluate((mode) => {
          const c = __strokeView.canvas;
          if (mode === "cancel") {
            c.el.dispatchEvent(
              new PointerEvent("pointercancel", {
                bubbles: true,
                pointerId: [...c.pointers.keys()][0],
                pointerType: "mouse",
              }),
            );
          }
          if (mode === "blur") {
            window.dispatchEvent(new Event("blur"));
          }
          if (mode === "replace") {
            c.setDoc(c.doc);
          }
        }, mode);
      }
      await release();
      await host.page.evaluate(() => {
        const c = __strokeView.canvas;
        if (
          [...c.nodeById.values()].some((n) => n.folded) ||
          c.stroke ||
          c.el.querySelector(".is-stroke-fold")
        ) {
          throw Error("Cancellation changed data or left preview");
        }
      });
    }
    await host.page.evaluate(() => __strokeView.canvas.setLocked(true));
    release = await drag();
    await release();
    await host.page.evaluate(() => {
      if ([...__strokeView.canvas.nodeById.values()].some((n) => n.folded)) {
        throw Error("Locked stroke edited map");
      }
    });
    console.log(JSON.stringify({ glow, fold, deletion, cancellation: true, locked: true, errors }));
    if (errors.length) {
      throw Error(errors.join("\n"));
    }
  }
} finally {
  await host.close();
}
