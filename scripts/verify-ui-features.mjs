/** 独立 Obsidian 库验证渐深色板、父节点入口和刀光反馈；不改日常笔记。 */
import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const mode = process.argv[2] ?? "palette";
const artifact = "/tmp/mindmap-ui-features-plugin";
await mkdir(artifact, { recursive: true });
await copyFile(join(root, "dist/main.js"), join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(join(root, name), join(artifact, name));
}
const id = JSON.parse(await readFile(join(root, "manifest.json"), "utf8")).id;
const source = "# Topic\n\n## Branch\n\n### Leaf\n\n## Other\n";
const host = await launchObsidianHost(source, [{ id, path: artifact }]);
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
try {
  await host.page.evaluate(async (id) => {
    await app.plugins.plugins[id].api.open("Test.mindmap.md");
    window.__uiView = app.workspace.getMostRecentLeaf().view;
  }, id);
  await host.page.waitForFunction(() => __uiView.canvas?.layout?.placed.size === 4);
  await host.page.evaluate(() => {
    const c = __uiView.canvas;
    c.userFit();
    c.select(c.doc.root.children[0]);
  });
  if (mode === "palette") {
    const open = () =>
      host.page.locator('.mm-nodebar [data-tool="textColor"] .mm-color-split-caret').click();
    await open();
    const grid = host.page.locator('.mm-text-style-palette [data-channel="bg"] .is-scale');
    await grid.waitFor();
    const positions = await grid.locator("button").evaluateAll((buttons) =>
      buttons.map((button) => {
        const r = button.getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y), color: button.dataset.color };
      }),
    );
    if (positions.length !== 30 || new Set(positions.map((position) => position.y)).size !== 3) {
      throw new Error("Palette is not a three-row grid");
    }
    for (let column = 0; column < 10; column++) {
      if (
        positions[column].x !== positions[column + 10].x ||
        positions[column].x !== positions[column + 20].x
      ) {
        throw new Error("Color columns do not align");
      }
    }
    await host.page
      .locator(".mm-text-style-palette")
      .screenshot({ path: "/tmp/mindmap-palette-light.png" });
    await host.page.evaluate(() => {
      document.body.classList.remove("theme-light");
      document.body.classList.add("theme-dark");
    });
    await host.page
      .locator(".mm-text-style-palette")
      .screenshot({ path: "/tmp/mindmap-palette-dark.png" });
    await grid.locator("button").first().click();
    const report = await host.page.evaluate(
      async ({ color, source }) => {
        await __uiView.save();
        const disk = await app.vault.read(__uiView.file);
        if (!disk.includes(color)) {
          throw new Error("Chosen background did not save");
        }
        __uiView.undo();
        await __uiView.save();
        if ((await app.vault.read(__uiView.file)) !== source) {
          throw new Error("Palette change did not share undo history");
        }
        return { rows: 3, columns: 10, save: true, undo: true };
      },
      { color: positions[0].color, source },
    );
    console.log(JSON.stringify({ mode, ...report, errors }));
  } else if (mode === "parent") {
    const button = host.page.locator('.mm-nodebar [data-tool="parent"]');
    await button.click();
    await host.page.waitForFunction(() => __uiView.canvas.editing?.text === "");
    await host.page.keyboard.insertText("Wrapper");
    await host.page.keyboard.press("Enter");
    await host.page.keyboard.press("Enter");
    const report = await host.page.evaluate(async (source) => {
      await __uiView.save();
      const c = __uiView.canvas;
      const parent = c.doc.root.children[0];
      if (
        parent.text !== "Wrapper" ||
        parent.children[0].text !== "Branch" ||
        parent.children[0].children[0].text !== "Leaf"
      ) {
        throw new Error("Parent button did not wrap the selected subtree");
      }
      const disk = await app.vault.read(__uiView.file);
      if (
        !disk.includes("## Wrapper") ||
        !disk.includes("### Branch") ||
        !disk.includes("#### Leaf")
      ) {
        throw new Error("Parent button did not preserve Markdown hierarchy");
      }
      // 插入结构与随后命名沿用已有两次编辑事务，分别撤销。
      __uiView.undo();
      await __uiView.save();
      __uiView.undo();
      await __uiView.save();
      if ((await app.vault.read(__uiView.file)) !== source) {
        throw new Error("Parent insertion did not share undo history");
      }
      return { insert: true, markdownHierarchy: true, undo: true };
    }, source);
    await host.page.evaluate(() => __uiView.canvas.select(__uiView.canvas.doc.root));
    await host.page.waitForFunction(
      () => document.querySelector('.mm-nodebar [data-tool="parent"]')?.disabled,
    );
    await host.page.screenshot({ path: "/tmp/mindmap-parent-button.png" });
    console.log(JSON.stringify({ mode, ...report, rootDisabled: true, errors }));
  } else if (mode === "effects") {
    const stroke = async (index, deleting = false) => {
      const r = await host.page.evaluate((index) => {
        const c = __uiView.canvas;
        const node = c.doc.root.children[index];
        const r = c.els.get(node.id).getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height };
      }, index);
      if (deleting) {
        await host.page.keyboard.down("Meta");
      }
      await host.page.mouse.move(r.x - 10, r.y + r.h / 2);
      await host.page.mouse.down({ button: "right" });
      await host.page.mouse.move(r.x + r.w + 10, r.y + r.h / 2, { steps: 6 });
      await host.page.mouse.up({ button: "right" });
      if (deleting) {
        await host.page.keyboard.up("Meta");
      }
    };
    const pause = () =>
      host.page.evaluate(() => {
        const layer = document.querySelector(".mm-stroke-effects");
        for (const animation of layer.getAnimations({ subtree: true })) {
          animation.pause();
          animation.currentTime = Number(animation.effect.getTiming().duration) / 2;
        }
      });
    await stroke(0);
    await host.page.waitForFunction(() =>
      document.querySelector('.mm-stroke-piece[data-effect="collapse"]'),
    );
    await pause();
    await host.page.screenshot({ path: "/tmp/mindmap-collapse-effect.png" });
    await host.page.evaluate(async () => {
      if (!__uiView.canvas.doc.root.children[0].folded) {
        throw new Error("Animation delayed the fold operation");
      }
      await __uiView.save();
      if (!(await app.vault.read(__uiView.file)).includes("fold:1")) {
        throw new Error("Fold animation did not persist");
      }
      __uiView.undo();
      await __uiView.save();
      if (document.querySelector(".mm-stroke-effects")) {
        throw new Error("Undo retained stale animation snapshots");
      }
    });
    await stroke(1, true);
    await host.page.waitForFunction(
      () => document.querySelectorAll('.mm-stroke-piece[data-effect="slice"]').length === 2,
    );
    await pause();
    await host.page.screenshot({ path: "/tmp/mindmap-delete-effect.png" });
    const report = await host.page.evaluate(async (source) => {
      const pieces = [...document.querySelectorAll('.mm-stroke-piece[data-effect="slice"]')];
      if (!pieces.every((piece) => piece.style.clipPath.startsWith("polygon("))) {
        throw new Error("Delete animation did not cut the node");
      }
      if (__uiView.canvas.doc.root.children.some((node) => node.text === "Other")) {
        throw new Error("Animation delayed the delete operation");
      }
      await __uiView.save();
      if ((await app.vault.read(__uiView.file)).includes("## Other")) {
        throw new Error("Delete animation did not persist");
      }
      __uiView.undo();
      await __uiView.save();
      if ((await app.vault.read(__uiView.file)) !== source) {
        throw new Error("Animated operations did not preserve undo");
      }
      return { collapse: true, slice: true, immediateSave: true, undoCleanup: true };
    }, source);
    await host.page.emulateMedia({ reducedMotion: "reduce" });
    await stroke(0);
    await host.page.evaluate(() => {
      if (
        document.querySelector(".mm-stroke-effects") ||
        !__uiView.canvas.doc.root.children[0].folded
      ) {
        throw new Error("Reduced-motion preference changed document behavior");
      }
      __uiView.undo();
    });
    console.log(JSON.stringify({ mode, ...report, reducedMotion: true, errors }));
  } else {
    throw new Error("Unknown UI regression mode: " + mode);
  }
  if (errors.length) {
    throw new Error(errors.join("\n"));
  }
} finally {
  await host.close();
}
