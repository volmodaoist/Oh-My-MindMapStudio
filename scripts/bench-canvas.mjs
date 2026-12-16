import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const root = fileURLToPath(new URL("..", import.meta.url));
const artifact = "/tmp/gogoga-bench-plugin";
await mkdir(artifact, { recursive: true });
await copyFile(join(root, "dist/main.js"), join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(join(root, name), join(artifact, name));
}
const sizes = (process.env.MINDMAP_BENCH_SIZES ?? "500,3000,5000").split(",").map(Number);
if (sizes.some((size) => !Number.isInteger(size) || size < 2 || size > 5000)) {
  throw Error(
    "Benchmark sizes must be integers from 2 to 5000; larger maps use complexity estimates.",
  );
}
const host = await launchObsidianHost("# Seed\n", [{ id: "oh-my-mindmap-studio", path: artifact }]);
const rows = [];
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
const output = "/tmp/gogoga-canvas-bench.json";
try {
  for (const size of sizes) {
    await host.page.evaluate(async () => {
      if (window.__benchView) {
        await __benchView.save();
        __benchView.leaf.detach();
      }
    });
    await host.page.waitForFunction(() => !window.__benchView || !__benchView.canvas);
    const text =
      "# Benchmark\n\n" +
      Array.from({ length: size - 1 }, (_, i) => "- Node " + i).join("\n") +
      "\n";
    await host.page.evaluate(
      async ({ text, size }) => {
        const win = require("@electron/remote").getCurrentWindow();
        win.show();
        win.focus();
        if (document.visibilityState !== "visible") {
          throw Error("Benchmark window is hidden");
        }
        app.plugins.plugins["oh-my-mindmap-studio"].settings.outlineOpen = false;
        const file = await app.vault.create(`Bench-${size}.mindmap.md`, text);
        const leaf = app.workspace.getLeaf(true);
        window.__benchExpectedFile = file.path;
        window.__benchStarted = performance.now();
        await leaf.setViewState({ type: "mindmap-view", state: { file: file.path }, active: true });
        window.__benchView = leaf.view;
      },
      { text, size },
    );
    await host.page.waitForFunction(
      (size) => __benchView.canvas?.layout?.placed.size === size,
      size,
      { timeout: 90000, polling: 100 },
    );
    const row = await host.page.evaluate(async (size) => {
      const win = require("@electron/remote").getCurrentWindow();
      win.show();
      win.focus();
      const c = __benchView.canvas;
      const frame = () =>
        new Promise((resolve, reject) => {
          win.show();
          win.focus();
          const timer = setTimeout(() => {
            cancelAnimationFrame(id);
            reject(Error("Benchmark frame did not run"));
          }, 5000);
          const id = requestAnimationFrame((time) => {
            clearTimeout(timer);
            resolve(time);
          });
        });
      await frame();
      const open_ms = performance.now() - __benchStarted;
      const snapshot = () => ({
        file: __benchView.file.path,
        sessionFile: __benchView.sessionFile?.path,
        canvasNodes: c.doc.root.children.length,
        viewNodes: __benchView.doc.root.children.length,
        data: __benchView.data.length,
        diskFile: __benchExpectedFile,
      });
      const checkpoints = [{ phase: "open", ...snapshot() }];
      const original = c.syncSelectionClasses;
      const old = function () {
        for (const [id, el] of this.els) {
          let found = false;
          for (const node of this.selected) {
            if (node.id === id) {
              found = true;
            }
          }
          el.classList.toggle("is-selected", found);
        }
        this.syncRangeHandles();
        this.positionNodebar();
        this.opts.onSelectionChange?.(this.primary, [...this.selected]);
      };
      const median = (samples) => samples.sort((a, b) => a - b)[Math.floor(samples.length / 2)];
      const selection = async (method) => {
        c.syncSelectionClasses = method;
        const samples = [];
        for (let i = 0; i < 3; i++) {
          c.select(null);
          const start = performance.now();
          c.selectAll();
          samples.push(performance.now() - start);
          await frame();
        }
        return median(samples);
      };
      const selection_before_ms = await selection(old);
      const selection_after_ms = await selection(original);
      c.syncSelectionClasses = original;
      const viewportSamples = [];
      const frameSamples = [];
      c.select(null);
      for (let i = 0; i < 5; i++) {
        const state = c.getViewState();
        const start = performance.now();
        c.setViewState({ ...state, tx: state.tx + 8 });
        viewportSamples.push(performance.now() - start);
        await frame();
        frameSamples.push(performance.now() - start);
      }
      checkpoints.push({ phase: "selection", ...snapshot() });
      const node = c.doc.root.children[0];
      const editStart = performance.now();
      c.renameNode(node, node.text + " edited");
      const edit_ms = performance.now() - editStart;
      await frame();
      checkpoints.push({ phase: "edit", ...snapshot() });
      const foldStart = performance.now();
      c.toggleFold(c.doc.root);
      const fold_ms = performance.now() - foldStart;
      await frame();
      checkpoints.push({ phase: "fold", ...snapshot() });
      const expandStart = performance.now();
      c.toggleFold(c.doc.root);
      const expand_ms = performance.now() - expandStart;
      await frame();
      checkpoints.push({ phase: "expand", ...snapshot() });
      if (c.layout.placed.size !== size) {
        throw Error("Expansion lost nodes: " + JSON.stringify(checkpoints));
      }
      return {
        nodes: size,
        open_ms,
        selection_before_ms,
        selection_after_ms,
        viewport_sync_ms: median(viewportSamples),
        viewport_frame_ms: median(frameSamples),
        edit_ms,
        fold_ms,
        expand_ms,
      };
    }, size);
    rows.push(row);
    console.log(JSON.stringify(row));
    await writeFile(output, JSON.stringify({ rows, errors, directory: host.directory }, null, 2));
  }
  if (errors.length) {
    throw Error(errors.join("\n"));
  }
} catch (error) {
  errors.push(String(error));
  console.error(
    "benchmark-state",
    await host.page
      .evaluate(() => ({
        visibility: document.visibilityState,
        dataLength: window.__benchView?.data?.length,
        placed: window.__benchView?.canvas?.layout?.placed.size,
        elements: window.__benchView?.canvas?.els.size,
      }))
      .catch(() => null),
  );
  throw error;
} finally {
  await writeFile(
    output,
    JSON.stringify(
      {
        rows,
        errors,
        method:
          "one visible host; Outline disabled; original nested selection loop vs Set; selection excludes deferred geometry and paint",
        directory: host.directory,
      },
      null,
      2,
    ),
  );
  await host.close();
}
