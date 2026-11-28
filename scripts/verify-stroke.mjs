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
} finally {
  await host.close();
}
