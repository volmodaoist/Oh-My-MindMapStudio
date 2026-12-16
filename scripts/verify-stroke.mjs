/** 真实右键轨迹：整树折叠、逐层展开、重复命中、刀光、保存/撤销与取消。 */
import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile } from "node:fs/promises";
import { join } from "node:path";
const artifact = "/tmp/mindmap-stroke-plugin";
await mkdir(artifact, { recursive: true });
await copyFile("dist/main.js", join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(name, join(artifact, name));
}
const source = "# Root\n\n## Alpha\n\n### A\n- A1\n\n### B\n- B1\n\n## Beta\n\n### C\n- C1\n";
const host = await launchObsidianHost(source, [{ id: "oh-my-mindmap-studio", path: artifact }]);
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
    window.__strokeView = leaf.view;
  });
  await host.page.waitForFunction(() => __strokeView.canvas?.layout?.placed?.size === 9);
  const drag = async (names, modifier = false) => {
    const points = await host.page.evaluate(async (names) => {
      const win = require("@electron/remote").getCurrentWindow();
      win.show();
      win.focus();
      app.setting.close();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const c = __strokeView.canvas;
      c.setStructure("logic-right");
      c.userFit();
      c.select(null, "replace");
      return names.map((name) => {
        const node = [...c.nodeById.values()].find((node) => node.text === name);
        const r = c.els.get(node.id).getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top };
      });
    }, names);
    if (modifier) {
      await host.page.keyboard.down("Meta");
    }
    await host.page.mouse.move(points[0].x, points[0].top - 15);
    await host.page.mouse.down({ button: "right" });
    for (const point of [...points, ...points.slice().reverse()]) {
      await host.page.mouse.move(point.x, point.y, { steps: 2 });
    }
    return async () => {
      await host.page.mouse.up({ button: "right" });
      if (modifier) {
        await host.page.keyboard.up("Meta");
      }
    };
  };
  const report = {};
  let release = await drag(["Alpha", "Beta"]);
  report.trail = await host.page.evaluate(() => {
    const c = __strokeView.canvas;
    const trail = c.el.querySelector(".mm-stroke-trail.is-fold");
    if (!trail || trail.querySelector("circle") || trail.querySelectorAll("path").length !== 2) {
      throw Error(
        "Trail has a separate tip or missing paths " +
          JSON.stringify({
            active: c.stroke.active,
            pan: c.pan,
            pointers: c.pointers.size,
            visible: document.visibilityState,
          }),
      );
    }
    const glow = trail.querySelector(".mm-stroke-glow");
    const core = trail.querySelector(".mm-stroke-core");
    if (
      !glow.getAttribute("d").endsWith("Z") ||
      !core.getAttribute("d").endsWith("Z") ||
      getComputedStyle(glow).stroke !== "none" ||
      getComputedStyle(core).fill !== "rgb(255, 255, 255)"
    ) {
      throw Error("Blade silhouette or white core is missing");
    }
    if (
      [...c.nodeById.values()].some((n) => n.folded) ||
      c.el.querySelectorAll(".is-stroke-fold").length !== 2
    ) {
      throw Error("Premature fold or repeated hits");
    }
    return { blade: true, repeatedHitsDeduplicated: true };
  });
  await host.page.screenshot({ path: "/tmp/mindmap-stroke-uniform.png" });
  await release();
  await host.page.evaluate(async () => {
    const v = __strokeView;
    const c = v.canvas;
    for (const n of c.nodeById.values()) {
      if (n.text !== "Root" && !n.folded) {
        throw Error("Descendant not folded: " + n.text);
      }
    }
    if (c.layout.placed.size !== 3) {
      throw Error("Collapsed descendants remain visible");
    }
    await v.save();
    if ((v.data.match(/fold:1/g) ?? []).length !== 8) {
      throw Error("Descendant states not saved");
    }
  });
  release = await drag(["Alpha", "Beta"]);
  await release();
  await host.page.evaluate(async () => {
    const v = __strokeView;
    const c = v.canvas;
    for (const n of c.nodeById.values()) {
      const shouldFold = !["Root", "Alpha", "Beta"].includes(n.text);
      if (n.folded !== shouldFold) {
        throw Error("Opening changed a descendant: " + n.text);
      }
    }
    if (c.layout.placed.size !== 6) {
      throw Error("One-level opening failed");
    }
    await v.save();
    v.undo();
    await v.save();
    if (c.layout.placed.size !== 3) {
      throw Error("Opening was not one undo");
    }
    v.undo();
    await v.save();
    if ([...c.nodeById.values()].some((n) => n.folded)) {
      throw Error("Collapse undo did not restore all descendants");
    }
  });
  report.toggle = { recursiveCollapse: true, shallowExpand: true, saved: true, oneUndo: true };
  // 只划叶子：矩形仍是叶子，预览与实际操作目标是直接父节点。
  release = await drag(["A1", "B1"]);
  await host.page.evaluate(() => {
    const c = __strokeView.canvas;
    const names = [...c.els]
      .filter(([, el]) => el.classList.contains("is-stroke-fold"))
      .map(([id]) => c.nodeById.get(id).text)
      .sort();
    if (JSON.stringify(names) !== JSON.stringify(["A", "B"])) {
      throw Error("Leaf hits did not target their direct parents");
    }
  });
  await release();
  await host.page.evaluate(async () => {
    const c = __strokeView.canvas;
    const alpha = c.doc.root.children.find((n) => n.text === "Alpha");
    if (alpha.folded || alpha.children.some((n) => !n.folded || !n.children[0].folded)) {
      throw Error("Leaf fold did not stop at the direct parent");
    }
    await __strokeView.save();
    __strokeView.undo();
    await __strokeView.save();
  });
  // 删除手势仍删除实际划过的叶子。
  release = await drag(["A1"], true);
  await release();
  await host.page.evaluate(async () => {
    const v = __strokeView;
    await v.save();
    if (v.data.includes("A1") || !v.data.includes("### A") || !v.data.includes("B1")) {
      throw Error("Leaf deletion removed its parent or siblings");
    }
    v.undo();
    await v.save();
  });
  report.leafParent = { targetedDirectParent: true, saveUndo: true, deleteLeafOnly: true };
  // 父子同笔命中：父节点收起时全部后代保持收起。
  release = await drag(["Alpha", "A"]);
  await release();
  await host.page.evaluate(async () => {
    const c = __strokeView.canvas;
    const alpha = c.doc.root.children.find((n) => n.text === "Alpha");
    const a = alpha.children.find((n) => n.text === "A");
    if (!a.folded || !a.children[0].folded) {
      throw Error("Ancestor fold lost to a repeated child hit");
    }
    __strokeView.undo();
    await __strokeView.save();
  });
  release = await drag(["Alpha", "Beta"], true);
  await release();
  await host.page.evaluate(async () => {
    const v = __strokeView;
    await v.save();
    if (v.data.includes("Alpha") || v.data.includes("Beta") || !v.data.includes("Root")) {
      throw Error("Delete did not remove actual hit subtrees");
    }
    v.undo();
    await v.save();
    if (!v.data.includes("A1") || !v.data.includes("C1")) {
      throw Error("Deletion undo failed");
    }
  });
  report.deletion = true;
  for (const mode of ["escape", "cancel", "blur", "replace"]) {
    release = await drag(["Alpha", "Beta"]);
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
        c.stroke.active ||
        c.el.querySelector(".is-stroke-fold")
      ) {
        throw Error("Cancellation changed data or left preview");
      }
    });
  }
  await host.page.evaluate(() => __strokeView.canvas.setLocked(true));
  release = await drag(["Alpha", "Beta"]);
  await release();
  await host.page.evaluate(() => {
    if ([...__strokeView.canvas.nodeById.values()].some((n) => n.folded)) {
      throw Error("Locked stroke edited map");
    }
  });
  console.log(JSON.stringify({ report, cancellation: true, locked: true, errors }));
  if (errors.length) {
    throw Error(errors.join("\n"));
  }
} finally {
  await host.close();
}
