import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile } from "node:fs/promises";
import { join } from "node:path";
const artifact = "/tmp/mindmap-controls-plugin";
await mkdir(artifact, { recursive: true });
await copyFile(join(process.cwd(), "dist/main.js"), join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(name, join(artifact, name));
}
const host = await launchObsidianHost("# Root\n\n## Alpha\n\n- A\n- B\n\n## Beta\n\n- C\n", [
  { id: "oh-my-mindmap-studio", path: artifact },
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
    window.__controlsView = leaf.view;
  });
  await host.page.waitForFunction(() => __controlsView.canvas?.layout?.placed?.size > 3);
  const report = await host.page.evaluate(async () => {
    const c = __controlsView.canvas;
    for (const structure of ["mindmap", "tree-right"]) {
      c.setStructure(structure);
      c.setEdge({ shape: "curve" });
      if (
        !c.edgePaths
          .filter((p) => p.style.display !== "none")
          .every((p) => p.getAttribute("d").includes(" C"))
      ) {
        throw Error("Mixed default edge shapes: " + structure);
      }
    }
    const anchor = c.el.querySelector('[data-tool="edge"]');
    c.toggleEdgeMenu(anchor);
    const menu = c.edgeMenu;
    const labels = [...menu.querySelectorAll("button")].map((b) => b.textContent);
    if (labels.length !== 4) {
      throw Error("Unexpected edge menu options");
    }
    menu.querySelectorAll("button")[1].click();
    await __controlsView.save();
    if (!__controlsView.data.includes("mindmap-edge: elbow")) {
      throw Error("Style preference not saved");
    }
    if (c.edgePaths.some((p) => p.style.display !== "none" && p.getAttribute("d").includes(" C"))) {
      throw Error("Tree ignored elbow choice");
    }
    __controlsView.undo();
    await __controlsView.save();
    return { edgeMenu: labels, persisted: true, treeShapes: true };
  });
  report.outline = await host.page.evaluate(async () => {
    const view = __controlsView;
    const workspace = app.workspace;
    app.plugins.plugins["oh-my-mindmap-studio"].settings.outlineOpen = false;
    const native = await workspace.ensureSideLeaf("outline", "right", {
      active: false,
      reveal: true,
    });
    workspace.rightSplit.expand();
    workspace.setActiveLeaf(view.leaf, { focus: true });
    app.plugins.plugins["oh-my-mindmap-studio"].outlineSidebar.refresh();
    if (!native.view.contentEl.querySelector(".mm-sidebar-outline")) {
      throw Error("Outline not borrowed automatically");
    }
    if (view.canvas.el.querySelector('[data-tool="outline"]')) {
      throw Error("Duplicate outline button");
    }
    if (!native.view.contentEl.querySelector(".mm-outline-chevron svg")) {
      throw Error("Native chevron icon missing");
    }
    const file = await app.vault.create("Plain.md", "# Plain Markdown\n");
    const leaf = workspace.getLeaf(true);
    await leaf.openFile(file);
    await leaf.setViewState({ type: "markdown", state: { file: file.path }, active: true });
    workspace.setActiveLeaf(leaf, { focus: true });
    app.plugins.plugins["oh-my-mindmap-studio"].outlineSidebar.refresh();
    if (native.view.contentEl.querySelector(".mm-sidebar-outline")) {
      throw Error("Outline not restored");
    }
    workspace.setActiveLeaf(view.leaf, { focus: true });
    return { automatic: true, icon: true, restored: true };
  });
  await host.page.screenshot({ path: "/tmp/mindmap-controls.png" });
  console.log(JSON.stringify({ report, errors }));
  if (errors.length) {
    throw Error(errors.join("\n"));
  }
} finally {
  await host.close();
}
