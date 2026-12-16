/** 在独立 Obsidian 测试库中验证交互；不修改日常 vault。先运行 pnpm build。 */
import { fileURLToPath } from "node:url";
import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdtemp, copyFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const root = fileURLToPath(new URL("..", import.meta.url));
const artifact = await mkdtemp(join(tmpdir(), "folder-plugin-"));
await copyFile(join(root, "dist/main.js"), join(artifact, "main.js"));
for (const file of ["manifest.json", "styles.css"]) {
  await copyFile(join(root, file), join(artifact, file));
}
const host = await launchObsidianHost("# Root\n\n## A\n\nBody\n", [
  { id: "oh-my-mindmap-studio", path: artifact },
]);
host.page.setDefaultTimeout(15000);
const cmdClick = (id) =>
  host.page
    .locator(`.gg-mm-node[data-id=${JSON.stringify(id)}] > .mm-label:visible`)
    .click({ modifiers: ["Meta"] });
const assertFolderEdges = () =>
  host.page.evaluate(() => {
    const { el } = __canvas();
    if (!el.querySelector(".mm-edge[d]")) {
      throw Error("Folder hierarchy edges are missing");
    }
    if (el.querySelector('.mm-rel, .mm-tool[data-tool="references"]')) {
      throw Error("Folder references still draw automatic edges or show their toggle");
    }
  });

try {
  await host.page.evaluate(async () => {
    const win = require("@electron/remote").getCurrentWindow();
    win.show();
    win.focus();
    // 独立库使用 DOM 菜单，才能以真实鼠标检查同一批菜单项。
    app.vault.setConfig("nativeMenus", false);
    await app.vault.createFolder("Alpha");
    await app.vault.createFolder("Beta");
    await app.vault.create("Alpha/a.md", "# A\n\n[[Beta/b]]\n");
    await app.vault.create("Beta/b.md", "# B\n");
    await app.vault.createBinary(
      "Beta/paper.pdf",
      new TextEncoder().encode("%PDF-1.4\n%%EOF").buffer,
    );
    await app.vault.create("Beta/custom.md", '---\nicon: "emoji:🍀"\n---\n# Custom\n');
    const plain = await app.vault.create(
      "Plain.md",
      "---\ntags: [x]\n---\n\n# Plain\n\n## Child\n\nBefore\n",
    );
    const leaf = app.workspace.getLeaf(true);
    await app.plugins.plugins["oh-my-mindmap-studio"].openAsMindMap(plain, leaf);
    window.__plain = leaf.view;
  });
  await host.page.waitForFunction(() => __plain.canvas?.layout);
  let noticePage;
  let notice;
  for (const page of host.page.context().pages()) {
    const candidate = page
      .locator(".notice")
      .filter({ hasText: /ordinary Markdown|普通 Markdown/ });
    if (await candidate.count()) {
      noticePage = page;
      notice = candidate;
      break;
    }
  }
  if (!notice) {
    throw Error("Missing automatic metadata notice");
  }
  await noticePage.bringToFront();
  await notice.waitFor({ state: "visible", timeout: 10000 });
  console.log("Automatic notice passed");
  if (
    await host.page
      .locator(
        '.view-actions [aria-label*="map metadata"],.view-actions [aria-label*="导图元信息"]',
      )
      .count()
  ) {
    throw Error("Unexpected persistent metadata button");
  }
  await noticePage.screenshot({ path: "/tmp/plain-metadata-notice-review.png" });
  await host.page.bringToFront();
  await host.page.evaluate(() => {
    const remote = require("@electron/remote");
    remote.app.focus({ steal: true });
    remote.getCurrentWindow().show();
    remote.getCurrentWindow().focus();
  });
  await host.page.waitForFunction(() => document.hasFocus());

  await host.page.evaluate(async () => {
    const node = __plain.doc.root.children[0];
    node.annotation = "Temporary";
    node.body = "After";
    node.folded = true;
    __plain.persistTheme("rainbow");
    __plain.canvas.notify();
    await __plain.save();
    const text = await app.vault.read(app.vault.getAbstractFileByPath("Plain.md"));
    if (
      !text.includes("After") ||
      text.includes("Temporary") ||
      text.includes("%%") ||
      text.includes("mindmap-theme")
    ) {
      throw Error("Plain metadata write leak: " + text);
    }
  });
  if ((await notice.count()) > 1) {
    throw Error("Repeated metadata notice during save");
  }
  const original = "# Project\n\n## First\n\n- Notes\n\n## Second\n\n- Sources\n";
  await host.page.evaluate(async (text) => {
    const file = await app.vault.create("Layout.md", text);
    const leaf = app.workspace.getLeaf(true);
    await app.plugins.plugins["oh-my-mindmap-studio"].openAsMindMap(file, leaf);
    window.__plainLayout = leaf.view;
  }, original);
  await host.page.waitForFunction(() => __plainLayout.canvas?.layout?.placed.size === 5);
  const drop = await host.page.evaluate(() => {
    const canvas = __plainLayout.canvas;
    const [first, second] = canvas.doc.root.children;
    const source = canvas.layout.placed.get(first.id);
    const target = canvas.layout.placed.get(second.id);
    const rect = canvas.el.getBoundingClientRect();
    const point = (x, y) => ({
      x: rect.left + canvas.tx + x * canvas.k,
      y: rect.top + canvas.ty + y * canvas.k,
    });
    if (source.side === target.side) {
      throw Error("The layout fixture must have opposite branches");
    }
    return {
      from: point(source.x + source.w / 2, source.y + source.h / 2),
      to: point(target.x + target.w / 2, target.y - 18),
      side: target.side,
    };
  });
  await host.page.mouse.move(drop.from.x, drop.from.y);
  await host.page.mouse.down();
  await host.page.mouse.move(drop.to.x, drop.to.y, { steps: 16 });
  await host.page.waitForFunction(
    (side) => __plainLayout.canvas.drag?.target?.side === side,
    drop.side,
  );
  await host.page.mouse.up();
  await host.page.evaluate(
    async ({ side, original }) => {
      const view = __plainLayout;
      const [first, second] = view.doc.root.children;
      const disk = () => app.vault.adapter.read(view.file.path);
      await view.save();
      if (
        first.text !== "First" ||
        second.text !== "Second" ||
        view.canvas.layout.placed.get(first.id).side !== side ||
        (await disk()) !== original
      ) {
        throw Error("Changing only a branch side changed the Markdown document");
      }
      view.canvas.renameNode(first, "First edited");
      await view.save();
      if ((await disk()) !== original.replace("## First", "## First edited")) {
        throw Error("Heading edit lost or saved a temporary side");
      }
      view.leaf.detach();
    },
    { side: drop.side, original },
  );
  console.log(
    "Opposite-side drag preserves ordinary Markdown order and the next heading edit saves",
  );

  for (const path of ["Plain.md", "Test.mindmap.md"]) {
    await host.page.evaluate(async (path) => {
      let leaf = __plain.leaf;
      if (path !== leaf.view.file.path) {
        leaf = app.workspace.getLeaf(true);
        const file = app.vault.getAbstractFileByPath(path);
        await app.plugins.plugins["oh-my-mindmap-studio"].openAsMindMap(file, leaf);
      }
      app.workspace.setActiveLeaf(leaf, { focus: true });
      window.__documentMapLeaf = leaf;
    }, path);
    await host.page.waitForFunction(
      () =>
        __documentMapLeaf.view.doc?.root.children.length && __documentMapLeaf.view.canvas?.layout,
    );
    const { id, leafCount } = await host.page.evaluate(() => {
      const view = __documentMapLeaf.view;
      view.canvas.select(view.doc.root);
      return {
        id: view.doc.root.children[0].id,
        leafCount: app.workspace.getLeavesOfType("mindmap-view").length,
      };
    });
    await cmdClick(id);
    await host.page.evaluate(
      ({ path, id, leafCount }) => {
        const view = app.workspace.getMostRecentLeaf().view;
        if (
          view.file?.path !== path ||
          app.workspace.getLeavesOfType("mindmap-view").length !== leafCount ||
          !view.canvas.selected.has(view.canvas.nodeById.get(id)) ||
          !view.canvas.selected.has(view.doc.root)
        ) {
          throw Error("Cmd-click did not preserve node multi-selection in " + path);
        }
      },
      { path, id, leafCount },
    );
  }
  console.log("Cmd-click preserves multi-selection in both Markdown mindmap modes");
  await host.page.evaluate(() => {
    require("@electron/remote").app.focus({ steal: true });
    require("@electron/remote").getCurrentWindow().focus();
  });
  await host.page.waitForFunction(() => document.hasFocus());
  await host.page.waitForFunction(
    () => app.metadataCache.resolvedLinks["Alpha/a.md"]?.["Beta/b.md"],
  );
  await host.page.locator('.nav-folder-title[data-path="Alpha"]').click({ button: "right" });
  await host.page.getByText(/^(Open folder as mindmap|按导图打开文件夹)$/).click();
  await host.page.waitForFunction(() =>
    app.workspace
      .getLeavesOfType("mindmap-studio-folder")
      .some((leaf) => leaf.view.getState().path === "Alpha"),
  );
  await host.page.evaluate(async () => {
    const leaf = app.workspace
      .getLeavesOfType("mindmap-studio-folder")
      .find((leaf) => leaf.view.getState().path === "Alpha");
    window.__folder = leaf.view;
    await __folder.setState({ path: "/" }, {});
  });
  await host.page.waitForFunction(() => __folder.controller?.canvas.layout);
  await host.page.evaluate(() => {
    window.__errors = [];
    const notice = __folder.controller.notice;
    __folder.controller.notice = (message) => {
      __errors.push(message);
      notice(message);
    };
    window.__canvas = () => __folder.controller.canvas;
    window.__entry = (path) =>
      [...__canvas().nodeById.values()].find(
        (node) =>
          node.documentData?.attrs.path === path &&
          node.documentData.attrs.entryKind !== "shortcut",
      );
  });
  await assertFolderEdges();
  const points = await host.page.evaluate(() => {
    const canvas = __canvas();
    const bounds = canvas.el.getBoundingClientRect();
    const point = (path) => {
      const placed = canvas.layout.placed.get(__entry(path).id);
      return {
        x: bounds.left + canvas.tx + (placed.x + placed.w / 2) * canvas.k,
        y: bounds.top + canvas.ty + (placed.y + placed.h / 2) * canvas.k,
      };
    };
    return { from: point("Alpha/a.md"), to: point("Beta") };
  });
  await host.page.mouse.move(points.from.x, points.from.y);
  await host.page.mouse.down();
  await host.page.mouse.move(points.to.x, points.to.y, { steps: 20 });
  await host.page.mouse.up();
  await host.page.waitForFunction(() => app.vault.getAbstractFileByPath("Beta/a.md"), null, {
    timeout: 10000,
  });
  await host.page.waitForFunction(() => __entry("Beta/a.md"));
  await host.page.evaluate(() => {
    const canvas = __canvas();
    canvas.select(__entry("Alpha"));
    if (!canvas.pasteText("[[Beta/a.md]]")) {
      throw Error("Shortcut paste rejected");
    }
  });
  await host.page.waitForFunction(() =>
    __folder.editor.displayEntries.some((entry) => entry.kind === "shortcut"),
  );
  await host.page.evaluate(async () => {
    await app.fileManager.renameFile(
      app.vault.getAbstractFileByPath("Beta/a.md"),
      "Beta/renamed.md",
    );
  });
  await host.page.waitForFunction(() => __entry("Beta/renamed.md"));
  await host.page.waitForFunction(
    async () =>
      (await app.plugins.plugins["oh-my-mindmap-studio"].folders.read()).shortcuts[0]?.target ===
      "Beta/renamed.md",
  );
  for (const kind of ["file", "shortcut"]) {
    const id = await host.page.evaluate(
      (kind) =>
        [...__canvas().nodeById.values()].find(
          (node) =>
            node.documentData?.attrs.path === "Beta/renamed.md" &&
            node.documentData.attrs.entryKind === kind,
        ).id,
      kind,
    );
    await cmdClick(id);
    await host.page.waitForFunction(
      () => app.workspace.getActiveFile()?.path === "Beta/renamed.md",
    );
    await host.page.evaluate(() => {
      const leaf = app.workspace.getMostRecentLeaf();
      if (leaf === __folder.leaf || __folder.leaf.view !== __folder) {
        throw Error("Cmd-click replaced the folder mindmap");
      }
      leaf.detach();
      app.workspace.setActiveLeaf(__folder.leaf, { focus: true });
    });
  }
  console.log("Cmd-click opens the renamed file from its file and shortcut nodes");
  await assertFolderEdges();
  console.log("Folder hierarchy renders without wiki-link or shortcut edges");
  await host.page.evaluate(async () => {
    const canvas = __canvas();
    const file = __entry("Beta/renamed.md");
    canvas.select(file);
    const menu = canvas.nodeMenuEntries(file);
    if (menu.length < 8 || !menu.some((entry) => entry.icon === "pencil")) {
      throw Error("Folder replaced the shared node menu");
    }
    const toolbar = canvas.el.querySelector(".mm-nodebar");
    if (!toolbar?.querySelector(".mm-swatch") || toolbar.querySelectorAll("button").length < 8) {
      throw Error("Full node toolbar missing");
    }
    file.annotation = "Folder annotation";
    file.color = "red";
    canvas.notify();
  });
  await host.page.waitForFunction(async () =>
    (await app.vault.adapter.read("." + app.vault.getName() + ".mindmap.md")).includes(
      "Folder annotation",
    ),
  );
  await host.page.evaluate(async () => {
    const canvas = __canvas();
    const file = __entry("Beta/renamed.md");
    await canvas.opts.prepareBody(file);
    if (canvas.noteTarget(file).sourcePath() !== "Beta/renamed.md") {
      throw Error("Plugin content lost its real file context");
    }
    if (!file.body.includes("# A")) {
      throw Error("File body not loaded");
    }
    file.body = "# Changed\n\nBody changed\n";
    canvas.notify();
  });
  await host.page.waitForFunction(async () =>
    (await app.vault.read(app.vault.getAbstractFileByPath("Beta/renamed.md"))).includes(
      "Body changed",
    ),
  );
  await host.page.evaluate(async () => {
    const canvas = __canvas();
    canvas.select(__entry("Alpha"));
    canvas.runNodeCommand("add-child");
    const created = canvas.getPrimary();
    canvas.nodeEditor.setText("New child", 9);
    canvas.commitEdit();
    if (!created) {
      throw Error("Child not created");
    }
  });
  await host.page.evaluate(async () => __folder.controller.enqueue(async () => {}));
  await host.page.waitForFunction(() => app.vault.getAbstractFileByPath("Alpha/New child.md"));
  console.log("Creation passed");
  await host.page.evaluate(async () => {
    const canvas = __canvas();
    canvas.select(__entry("Alpha/New child.md"));
    canvas.runNodeCommand("delete");
  });
  await host.page.evaluate(async () => __folder.controller.enqueue(async () => {}));

  await host.page.waitForFunction(() => !app.vault.getAbstractFileByPath("Alpha/New child.md"));
  await host.page.evaluate(async () => __folder.editor.history());
  await host.page.waitForFunction(() => app.vault.getAbstractFileByPath("Alpha/New child.md"));
  console.log("Creation passed");
  await host.page.evaluate(async () => {
    await app.vault.create("Alpha/_private.md", "# Hidden");
    await app.vault.create("Alpha/.hidden.md", "# Hidden");
    await __folder.editor.refresh();
    if (__entry("Alpha/_private.md") || __entry("Alpha/.hidden.md")) {
      throw Error("Hidden file leaked");
    }
    const canvas = __canvas();
    canvas.select(canvas.doc.root);
    canvas.runNodeCommand("delete");
    if (!app.vault.getAbstractFileByPath("Alpha")) {
      throw Error("Root delete changed files");
    }
    const root = canvas.doc.root;
    if (canvas.opts.canCreateTree()) {
      throw Error("Folder allows multiple roots");
    }
    const file = __entry("Beta/renamed.md");
    if (canvas.opts.canInsert(file, "child")) {
      throw Error("File accepts children");
    }
    if (canvas.opts.canDelete(root)) {
      throw Error("Root accepts delete");
    }
  });
  await host.page.evaluate(async () => {
    await app.vault.createFolder("Alpha/Nested");
    await app.vault.create("Alpha/Nested/item.md", "# Item");
    await __folder.editor.refresh();
    __entry("Alpha/Nested").folded = true;
    __entry("Alpha").folded = true;
    __canvas().render();
    __canvas().notify();
    await __folder.controller.enqueue(async () => {});
  });
  const creationPoint = await host.page.evaluate(() => {
    const canvas = __canvas();
    const placed = canvas.layout.placed.get(__entry("Alpha").id);
    const bounds = canvas.el.getBoundingClientRect();
    return {
      x: bounds.left + canvas.tx + (placed.x + placed.w / 2) * canvas.k,
      y: bounds.top + canvas.ty + (placed.y + placed.h / 2) * canvas.k,
      key: placed.side === "left" ? "a" : "d",
    };
  });
  await host.page.evaluate(() => {
    require("@electron/remote").app.focus({ steal: true });
    require("@electron/remote").getCurrentWindow().focus();
  });
  await host.page.waitForFunction(() => document.hasFocus());
  await host.page.mouse.move(creationPoint.x, creationPoint.y);
  await host.page.mouse.down();
  await host.page.waitForTimeout(500);
  await host.page.keyboard.press(creationPoint.key);
  await host.page.keyboard.press(creationPoint.key);
  await host.page.waitForFunction(
    () =>
      !__entry("Alpha").folded &&
      __canvas().getPrimary()?.parent?.documentData?.attrs.path === "Alpha",
  );
  await host.page.mouse.up();
  await host.page.waitForFunction(() => __canvas().nodeEditor?.view.hasFocus);
  await host.page.evaluate(() => {
    if (!__entry("Alpha/Nested").folded) {
      throw Error("WASD recursively expanded existing subtree");
    }
    const canvas = __canvas();
    if (!canvas.layout.placed.has(canvas.getPrimary().id)) {
      throw Error("New child not visible");
    }
    canvas.nodeEditor.setText("WASD child", 10);
    canvas.commitEdit();
  });
  await host.page.evaluate(async () => __folder.controller.enqueue(async () => {}));
  await host.page.waitForFunction(() => app.vault.getAbstractFileByPath("Alpha/WASD child.md"));
  console.log("Folded WASD creation and focus passed");
  await host.page.screenshot({ path: "/tmp/folder-mindmap-review.png" });
  await host.page.evaluate(() =>
    __canvas().addRel(__entry("Beta/renamed.md"), __entry("Beta/b.md")),
  );
  await host.page.waitForFunction(() => __canvas().el.querySelector(".mm-rel-line[d]"));
  await host.page.evaluate(async () => __folder.controller.enqueue(async () => {}));
  await host.page.waitForFunction(async () =>
    (await app.vault.adapter.read("." + app.vault.getName() + ".mindmap.md")).includes("rel:"),
  );
  console.log("Manual relations still render and persist");
  await host.page.evaluate(async () => {
    await __folder.setState({ path: "Alpha" }, {});
    const canvas = __canvas();
    canvas.doc.root.annotation = "Root annotation";
    canvas.renameNode(canvas.doc.root, "Alpha renamed");
    await __folder.controller.enqueue(async () => {});
  });
  await host.page.waitForFunction(() => app.vault.getAbstractFileByPath("Alpha renamed"));
  await host.page.waitForFunction(async () =>
    app.vault.adapter.exists("Alpha renamed/.Alpha renamed.mindmap.md"),
  );
  await host.page.evaluate(async () => {
    const plugin = app.plugins.plugins["oh-my-mindmap-studio"];
    const folder = app.vault.getAbstractFileByPath("Alpha renamed");
    await __folder.onClose();
    plugin.folderEditors.delete(folder);
    const leaf = app.workspace.getLeaf(true);
    await leaf.setViewState({
      type: "mindmap-studio-folder",
      state: { path: "Alpha renamed" },
      active: true,
    });
    window.__folder = leaf.view;
  });
  await host.page.waitForFunction(() => __canvas()?.doc.root.annotation === "Root annotation");
  await host.page.evaluate(async () => {
    await app.vault.create("Alpha renamed/External.md", "# External");
  });
  await host.page.waitForFunction(() => __entry("Alpha renamed/External.md"));
  console.log("Root rename, sidecar rename, metadata reopen and external file update passed");
  await host.page.evaluate(async () => {
    const editor = __folder.editor;
    const repository = editor.repository;
    const workspace = repository.workspace;
    const candidate = structuredClone(editor.document);
    const root = candidate.blocks.find((block) => block.kind === "tree").root;
    const file = root.children.find(
      (node) => node.data.attrs.path === "Alpha renamed/New child.md",
    );
    const container = structuredClone(file);
    container.data.attrs = {};
    container.data.text = "Recovery container";
    container.children = [file];
    root.children.splice(root.children.indexOf(file), 1, container);
    repository.workspace = new Proxy(workspace, {
      get(target, property) {
        if (property === "renamed") {
          return async (before, after) => {
            if (after === "Alpha renamed/Recovery container/New child.md") {
              throw Error("Injected shortcut persistence failure");
            }
            return target.renamed(before, after);
          };
        }
        const value = Reflect.get(target, property);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    let rejected = false;
    try {
      await editor.submit(candidate, editor.text);
    } catch (error) {
      rejected = String(error).includes("Injected shortcut persistence failure");
    } finally {
      repository.workspace = workspace;
    }
    if (
      !rejected ||
      !app.vault.getAbstractFileByPath("Alpha renamed/New child.md") ||
      app.vault.getAbstractFileByPath("Alpha renamed/Recovery container")
    ) {
      throw Error("Multi-file failure did not restore file and remove its new container");
    }
  });
  console.log("Partial file operation failure restored the original directory");

  console.log(
    "PASS: ordinary Markdown, pointer move, shortcuts, shared toolbar, annotation persistence, body editing, creation, trash undo, hidden filtering and root/leaf policy",
  );
} finally {
  await host.close();
}
