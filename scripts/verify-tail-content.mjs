import { launchObsidianHost } from "./obsidian-host.mjs";
import { readFile, mkdir, copyFile } from "node:fs/promises";
import { join } from "node:path";
const root = process.cwd();
const artifact = "/tmp/mindmap-tail-plugin";
await mkdir(artifact, { recursive: true });
await copyFile(join(root, "dist/main.js"), join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(join(root, name), join(artifact, name));
}
const vault = "/Users/bytedance/Nutstore Files/我的坚果云/云笔记";
const markdown = await readFile(join(vault, "HumanNotes-Zizi/工程师笔记/通用软技能/OS.md"), "utf8");
const host = await launchObsidianHost(markdown, [
  { id: "mindmap-studio", path: artifact },
  { id: "obsidian-code-tab", path: join(vault, ".obsidian/plugins/obsidian-code-tab") },
]);
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
try {
  await host.page.evaluate(async () => {
    window.__tailHandles = [];
    document.addEventListener("obsidian-code-tab-api", (event) => {
      const api = event.detail.api;
      if (api) {
        event.detail.api = {
          ...api,
          render: async (options) => {
            const handle = await api.render(options);
            __tailHandles.push(handle);
            return handle;
          },
        };
      }
    });
    window.__tailHandle = () => {
      for (const h of [...__tailHandles].reverse()) {
        try {
          h.getSnapshot();
          return h;
        } catch {}
      }
    };
    const leaf = app.workspace.getLeaf(true);
    await leaf.setViewState({
      type: "mindmap-view",
      state: { file: "Test.mindmap.md" },
      active: true,
    });
    window.__tailView = leaf.view;
  });
  await host.page.waitForFunction(() => __tailView.canvas?.nodeById?.size > 1);
  const result = await host.page.evaluate(async () => {
    const c = __tailView.canvas;
    const n = [...c.nodeById.values()].find(
      (n) => n.text.includes("A1.") && n.text.includes("进程通信"),
    );
    if (!n || !n.tail.includes("````tab")) {
      throw Error("Real tail fixture missing");
    }
    window.__tailNode = n;
    window.__tailBody = n.body;
    if (c.isNotesExpanded()) {
      c.toggleNotes();
    }
    await c.prepareContent();
    return { node: n.text, body: n.body, tail: n.tail, expanded: c.isNotesExpanded() };
  });
  await host.page.waitForFunction(() =>
    __tailView.canvas.noteEls.get(__tailNode.id)?.querySelector(".mm-plugin-live button"),
  );
  await host.page.evaluate(() => {
    const card = __tailView.canvas.noteEls.get(__tailNode.id);
    window.__liveTab = card.querySelector(".mm-plugin-live");
    __tailView.canvas.render();
    __tailView.canvas.reflow();
    if (!__liveTab.isConnected) {
      throw Error("Reflow discarded live tab");
    }
  });
  await host.page.waitForFunction(() => __tailHandle() && !__tailHandle().getSnapshot().rendering);
  await host.page.evaluate(() => __tailHandle().selectTab(1));
  await host.page.waitForFunction(
    () => __tailHandle().getSnapshot().activeIndex === 1 && !__tailHandle().getSnapshot().rendering,
  );
  await host.page.evaluate(async () => {
    const h = __tailHandle();
    const snapshot = h.getSnapshot();
    await h.apply(
      [{ type: "replace-tab", index: 1, tab: { title: "回归", content: "CodeTab tail API edit" } }],
      { expectedRevision: snapshot.revision },
    );
    await __tailView.save();
    if (
      !__tailView.data.includes("CodeTab tail API edit") ||
      __tailView.canvas.nodeById.get(__tailNode.id).body !== __tailBody
    ) {
      throw Error("OpenAPI saved to wrong slot");
    }
    __tailView.undo();
    await __tailView.save();
    await __tailView.canvas.prepareContent();
    if (__tailView.data.includes("CodeTab tail API edit")) {
      throw Error("OpenAPI undo failed");
    }
  });
  const report = await host.page.evaluate(async () => {
    const c = __tailView.canvas;
    const n = c.nodeById.get(__tailNode.id);
    const target = c.noteTarget(n, "tail");
    const before = target.read();
    await target.change(before, before + "\nTail edit regression");
    await __tailView.save();
    const saved = await app.vault.read(__tailView.file);
    if (!saved.includes("Tail edit regression") || n.body !== __tailBody) {
      throw Error("Tail edit lost source");
    }
    __tailView.undo();
    await __tailView.save();
    if (__tailView.data.includes("Tail edit regression")) {
      throw Error("Tail undo failed");
    }
    return {
      defaultVisible: true,
      liveReflow: true,
      saveUndo: true,
      tabSwitch: true,
      openApiSaveUndo: true,
      buttons: __liveTab.querySelectorAll("button").length,
    };
  });
  await host.page.screenshot({ path: "/tmp/mindmap-os-tail.png" });
  console.log(JSON.stringify({ node: result.node, expanded: result.expanded, report, errors }));
  if (errors.length) {
    throw Error(errors.join("\n"));
  }
} finally {
  await host.close();
}
