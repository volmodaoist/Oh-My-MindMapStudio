/** 默认联合回归；--codetab-only 独立验证 CodeTab，明确跳过 TikZ，不将联合结果标绿。 */
import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const root = fileURLToPath(new URL("..", import.meta.url));
const artifact = "/tmp/gogoga-content-plugin";
await mkdir(artifact, { recursive: true });
await copyFile(join(root, "dist/main.js"), join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(join(root, name), join(artifact, name));
}
const pluginsDir =
  process.env.MINDMAP_TEST_PLUGINS ||
  "/Users/bytedance/Nutstore Files/我的坚果云/云笔记/.obsidian/plugins";
const includeTikz = !process.argv.includes("--codetab-only");
const fixture =
  "# Tabs\n\n````tab\ntab: Short\nShort content\n\ntab: Long\n```shell\necho " +
  "long ".repeat(20) +
  "\n```\n````\n\n" +
  (includeTikz
    ? "# TikZ\n\n```tikz\n\\begin{document}\n\\begin{tikzpicture}\n\\draw (0,0) circle (1);\n\\end{tikzpicture}\n\\end{document}\n```\n"
    : "# Plain Markdown\n\nA second tree.\n");
const host = await launchObsidianHost(fixture, [
  { id: "mindmap-studio", path: artifact },
  { id: "obsidian-code-tab", path: join(pluginsDir, "obsidian-code-tab") },
  ...(includeTikz ? [{ id: "obsidian-tikzjax", path: join(pluginsDir, "obsidian-tikzjax") }] : []),
]);
const errors = [];
host.page.on("pageerror", (e) => errors.push(String(e)));
host.page.on("console", (message) => {
  if (message.type() === "error") {
    console.error("host-error", message.text());
  } else if (
    message.text().includes("Tikz") ||
    message.text().includes("tex") ||
    message.text().includes("wasm")
  ) {
    console.log("host-render", message.text().slice(0, 1200));
  }
});
try {
  await host.page.evaluate(async (includeTikz) => {
    window.__testTikz = includeTikz;
    const win = require("@electron/remote").getCurrentWindow();
    win.show();
    win.focus();
    window.__handles = [];
    window.__updates = [];
    window.__currentHandle = () => {
      for (const handle of [...__handles].reverse()) {
        try {
          handle.getSnapshot();
          return handle;
        } catch {}
      }
      return null;
    };
    document.addEventListener("obsidian-code-tab-api", (event) => {
      const api = event.detail.api;
      if (!api) {
        return;
      }
      event.detail.api = {
        ...api,
        render: async (options) => {
          const handle = await api.render(options);
          const wrapped = {
            ...handle,
            update: (patch) => {
              __updates.push({ ...patch });
              return handle.update(patch);
            },
          };
          __handles.push(wrapped);
          return wrapped;
        },
      };
    });
    const leaf = app.workspace.getLeaf(true);
    window.__contentView = leaf.view;
    await leaf.setViewState({
      type: "mindmap-view",
      state: { file: "Test.mindmap.md" },
      active: true,
    });
    window.__contentView = leaf.view;
  }, includeTikz);
  await host.page.waitForFunction(() => __contentView.canvas?.layout?.placed?.size === 2);
  await host.page.evaluate(() => {
    const c = __contentView.canvas;
    c.opts.noteCardFilter = () => "all";
    if (!c.isNotesExpanded()) {
      c.toggleNotes();
    }
  });
  await host.page.waitForFunction(() => __handles.length === 1);
  await host.page.waitForFunction(() => !__currentHandle()?.getSnapshot().rendering);
  const shortWidth = await host.page.evaluate(
    () =>
      __contentView.canvas.noteEls.get(__contentView.canvas.doc.root.children[0].id).clientWidth,
  );
  const before = await host.page.evaluate(() => {
    const h = __currentHandle();
    const c = __contentView.canvas;
    h.selectTab(1);
    return {
      source: h.getSnapshot().source,
      active: h.getSnapshot().activeIndex,
      notes: c.noteEls.size,
    };
  });
  await host.page.waitForFunction(
    (width) =>
      __contentView.canvas.noteEls.get(__contentView.canvas.doc.root.children[0].id).clientWidth >
      width + 5,
    shortWidth,
  );
  if (includeTikz) {
    await host.page.waitForFunction(() =>
      __contentView.contentEl.querySelector(".mm-plugin-tikz[data-render-state=ready] svg"),
    );
  }
  await host.page.evaluate(() => __contentView.canvas.setLocked(true));
  await host.page.waitForFunction(() => __currentHandle()?.getSnapshot().readOnly);
  await host.page.evaluate(() => __contentView.canvas.setLocked(false));
  await host.page.waitForFunction(() => !__currentHandle()?.getSnapshot().readOnly);
  await host.page.evaluate(async () =>
    app.fileManager.renameFile(__contentView.file, "Renamed.mindmap.md"),
  );
  await host.page.evaluate(async () => __contentView.canvas.prepareContent());
  console.log(
    "rename-state",
    await host.page.evaluate(() => ({
      file: __contentView.file.path,
      updates: __updates,
      handles: __handles.length,
    })),
  );
  await host.page.waitForFunction(() =>
    __updates.some((patch) => patch.sourcePath === "Renamed.mindmap.md" && !("source" in patch)),
  );
  await host.page.evaluate(async () => {
    const h = __currentHandle();
    const s = h.getSnapshot();
    await h.apply(
      [{ type: "replace-tab", index: 1, tab: { title: "Long", content: "Changed from OpenAPI" } }],
      { expectedRevision: s.revision },
    );
    await __contentView.save();
  });
  await host.page.waitForFunction(() => __contentView.data.includes("Changed from OpenAPI"));
  const report = await host.page.evaluate(async (shortWidth) => {
    const view = __contentView;
    const h = __currentHandle();
    const disk = await app.vault.read(view.file);
    if (!disk.includes("````tab")) {
      throw Error("Outer fence lost");
    }
    if (!disk.includes("Changed from OpenAPI")) {
      throw Error("Change not saved");
    }
    view.undo();
    await view.save();
    if (!view.data.includes("echo long")) {
      throw Error("No session undo");
    }
    await view.canvas.prepareContent();
    const c = view.canvas;
    return {
      before: disk,
      after: view.data,
      activeTab: h.getSnapshot().activeIndex,
      handleCount: __handles.length,
      tikz: __testTikz
        ? !!view.contentEl.querySelector(".mm-plugin-tikz[data-render-state=ready] svg")
        : null,
      notes: c.noteEls.size,
      shortWidth,
      longWidth: c.noteEls.get(c.doc.root.children[0].id)?.clientWidth,
      lockContext: true,
      renameContext: true,
      focus: c.focusRoot?.text,
      filter: c.opts.noteCardFilter(),
      expanded: c.notesExpanded,
      nodes: c.doc.root.children.map((n) => ({
        id: n.id,
        text: n.text,
        note: n.body.length,
        shown: c.noteShown(n).length,
        card: c.cardText(n).length,
        state: c.cardState.get(n.id),
      })),
    };
  }, shortWidth);
  console.log("after-undo", JSON.stringify(report));
  await host.page.waitForFunction(
    () =>
      (!__testTikz ||
        __contentView.contentEl.querySelector(".mm-plugin-tikz[data-render-state=ready] svg")) &&
      __contentView.canvas.noteEls.size === 2,
  );
  await host.page.evaluate(() => __currentHandle().startEditing(1));
  await host.page.waitForFunction(() => __currentHandle()?.getSnapshot().editing);
  await host.page.locator(".mm-plugin-live .cm-content").first().click();
  await host.page.keyboard.press("Meta+A");
  await host.page.keyboard.insertText("Keyboard commit");
  await host.page.keyboard.press("Meta+Enter");
  await host.page.waitForFunction(
    () =>
      !__currentHandle()?.getSnapshot().editing && __contentView.data.includes("Keyboard commit"),
  );
  const exported = await host.page.evaluate(async () => {
    const view = __contentView;
    await view.save();
    if (
      view.canvas.doc.root.children.length !== 2 ||
      view.canvas.doc.root.children[0].children.length
    ) {
      throw Error("Plugin shortcut created a mindmap node");
    }
    view.undo();
    await view.save();
    await view.canvas.prepareContent();
    const tikzPaths = [
      ...view.contentEl.querySelectorAll(".mm-plugin-tikz[data-render-state=ready] svg path"),
    ]
      .map((path) => path.getAttribute("d"))
      .filter(Boolean);
    await view.exportSvg();
    await view.exportPng();
    const svg = app.vault.getFiles().find((file) => file.extension === "svg");
    const png = app.vault.getFiles().find((file) => file.extension === "png");
    if (!svg || !png) {
      throw Error("Export did not create both formats");
    }
    const text = await app.vault.read(svg);
    const bytes = (await app.vault.readBinary(png)).byteLength;
    const exportedPaths = new Set(
      [...new DOMParser().parseFromString(text, "image/svg+xml").querySelectorAll("path")].map(
        (path) => path.getAttribute("d"),
      ),
    );
    if (
      (__testTikz && !tikzPaths.length) ||
      !tikzPaths.every((path) => exportedPaths.has(path)) ||
      !text.includes("echo") ||
      bytes < 1000
    ) {
      throw Error("Plugin contents missing from export");
    }
    return { svg: svg.path, png: png.path, pngBytes: bytes, keyboardCommit: true };
  });
  report.exported = exported;
  await host.page.screenshot({ path: "/tmp/gogoga-content-ui.png" });
  console.log(
    JSON.stringify({
      before,
      report,
      errors,
      skippedTikz: !includeTikz,
      directory: host.directory,
    }),
  );
  await writeFile(
    "/tmp/gogoga-content-ui.json",
    JSON.stringify(
      { before, report, errors, skippedTikz: !includeTikz, directory: host.directory },
      null,
      2,
    ),
  );
  if (errors.length) {
    throw Error(errors.join("\n"));
  }
} catch (error) {
  console.error(
    "plugin-state",
    await host.page
      .evaluate(() => {
        const c = window.__contentView?.canvas;
        const request = {};
        document.dispatchEvent(new CustomEvent("obsidian-code-tab-api", { detail: request }));
        return {
          visibility: document.visibilityState,
          file: window.__contentView?.file?.path,
          updates: window.__updates,
          handles: window.__handles?.length,
          api: !!request.api,
          notesExpanded: c?.notesExpanded,
          noteCount: c?.noteEls.size,
          notes: c?.doc?.root.children.map((n) => n.body.slice(0, 160)),
        };
      })
      .catch(() => null),
  );
  throw error;
} finally {
  await host.close();
}
