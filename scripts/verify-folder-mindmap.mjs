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
  { id: "mindmap-studio", path: artifact },
]);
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
    await app.plugins.plugins["mindmap-studio"].openAsMindMap(plain, leaf);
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
  await host.page.waitForFunction(
    () => __folder.canvas?.layout && __folder.entries.has("Alpha/a.md"),
  );
  const points = await host.page.evaluate(() => {
    const c = __folder.canvas;
    const r = c.el.getBoundingClientRect();
    const at = (id) => {
      const p = c.layout.placed.get(id);
      return { x: r.left + c.tx + (p.x + p.w / 2) * c.k, y: r.top + c.ty + (p.y + p.h / 2) * c.k };
    };
    return { from: at("Alpha/a.md"), to: at("Beta") };
  });
  console.log("Points", points);
  await host.page.screenshot({ path: "/tmp/folder-before-drag.png" });
  await host.page.evaluate((p) => (window.__point = p), points.from);
  await host.page.mouse.move(points.from.x, points.from.y);
  await host.page.mouse.down();
  console.log(
    "Down",
    await host.page.evaluate(() => ({
      pending: __folder.canvas.pendingDrag?.node.id,
      pan: !!__folder.canvas.pan,
      movable: __folder.canvas.opts.movable,
      element: document
        .elementFromPoint(window.__point.x, window.__point.y)
        ?.outerHTML.slice(0, 300),
    })),
  );
  await host.page.mouse.move(points.to.x, points.to.y, { steps: 20 });
  console.log(
    "Drag",
    await host.page.evaluate(() => ({
      node: __folder.canvas.drag?.node.id,
      target: __folder.canvas.drag?.target?.parent.id,
      parents: [...__folder.entries.keys()],
    })),
  );
  await host.page.mouse.up();
  console.log(
    "Up",
    await host.page.evaluate(() => ({
      file: !!app.vault.getAbstractFileByPath("Beta/a.md"),
      nodes: __folder.canvas.doc.root.children.map((n) => ({
        id: n.id,
        children: n.children.map((c) => c.id),
      })),
      notices: [...document.querySelectorAll(".notice")].map((n) => n.textContent),
    })),
  );
  await host.page.screenshot({ path: "/tmp/folder-after-drag.png" });
  await host.page.waitForFunction(() => app.vault.getAbstractFileByPath("Beta/a.md"), null, {
    timeout: 10000,
  });
  await host.page.waitForFunction(() => __folder.entries.has("Beta/a.md"));
  await host.page.evaluate(() => {
    const c = __folder.canvas;
    const n = c.doc.root.children.find((n) => n.id === "Alpha");
    c.select(n);
    if (!c.pasteText("[[Beta/a.md]]")) {
      throw Error("Shortcut paste rejected");
    }
  });
  await host.page.waitForFunction(() =>
    Array.from(__folder.entries.keys()).some((id) => id.startsWith("shortcut:")),
  );
  await host.page.evaluate(async () => {
    await app.fileManager.renameFile(
      app.vault.getAbstractFileByPath("Beta/a.md"),
      "Beta/renamed.md",
    );
  });
  await host.page.waitForFunction(async () => {
    const data = await app.plugins.plugins["mindmap-studio"].folders.read();
    return data.shortcuts[0]?.target === "Beta/renamed.md";
  });
  await host.page.waitForFunction(
    () =>
      __folder.entries.has("Beta/renamed.md") &&
      Array.from(__folder.entries.values()).some(
        (e) => e.kind === "shortcut" && e.name.includes("renamed"),
      ),
  );
  await host.page.waitForFunction(
    () =>
      __folder.canvas.el.querySelector('[data-id="Beta/paper.pdf"] .mm-entry-icon svg') &&
      __folder.canvas.el.querySelector('[data-id="Beta/custom.md"] .mm-entry-icon')?.textContent ===
        "🍀",
  );
  await host.page.screenshot({ path: "/tmp/folder-mindmap-review.png" });
  console.log(
    "PASS: plain content-only writes, real pointer folder move, shortcut paste, rename retargeting",
  );
  console.log("Screenshot: /tmp/folder-mindmap-review.png");
} finally {
  await host.close();
}
