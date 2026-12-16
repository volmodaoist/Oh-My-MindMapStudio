/** 在独立 Obsidian 测试库中验证交互；不修改日常 vault。先运行 pnpm build。 */
import { fileURLToPath } from "node:url";
import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdtemp, copyFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const artifact = await mkdtemp(join(tmpdir(), "hold-plugin-"));
await copyFile(
  join(fileURLToPath(new URL("..", import.meta.url)), "dist/main.js"),
  join(artifact, "main.js"),
);
for (const file of ["manifest.json", "styles.css"]) {
  await copyFile(join(fileURLToPath(new URL("..", import.meta.url)), file), join(artifact, file));
}
const host = await launchObsidianHost(
  "# Topic\n\n## Left %%side:left%%\n\n## Right %%side:right%%\n",
  [{ id: "oh-my-mindmap-studio", path: artifact }],
);
// 通知属于宿主窗口；原生弹窗或通知可能进入独立窗口。
const inputNotices = async () => {
  const found = [];
  for (const page of host.page.context().pages()) {
    const notice = page.locator(".mm-input-notice");
    if (await notice.count()) {
      found.push({ page, notice });
    }
  }
  return found;
};
const inputNotice = async () => {
  await host.page.waitForTimeout(50);
  const found = await inputNotices();
  const state = found.length
    ? null
    : await host.page.evaluate(() => {
        const feedback = __v.canvas.inputFeedback;
        return {
          held: feedback.held,
          mouse: [...feedback.mouse],
          text: feedback.target?.text,
          connected: feedback.target?.notice?.containerEl.isConnected,
          html: feedback.target?.notice?.containerEl.outerHTML,
        };
      });
  assert.equal(found.length, 1, "One host input notification: " + JSON.stringify(state));
  assert.equal(await found[0].notice.count(), 1, "No stacked key notifications");
  return found[0];
};
try {
  const errors = [];
  host.page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(msg.text());
    }
  });
  host.page.on("pageerror", (error) => errors.push(String(error)));
  await host.page.evaluate(async () => {
    const win = require("@electron/remote").getCurrentWindow();
    win.show();
    require("@electron/remote").app.focus({ steal: true });
    win.focus();
    const file = app.vault.getAbstractFileByPath("Test.mindmap.md");
    const leaf = app.workspace.getLeaf(true);
    await app.plugins.plugins["oh-my-mindmap-studio"].openAsMindMap(file, leaf);
    window.__v = leaf.view;
  });
  console.log(
    "Opened",
    await host.page.evaluate(() => ({
      url: location.href,
      focused: document.hasFocus(),
      type: __v.getViewType(),
      canvas: !!__v.canvas,
      doc: !!__v.doc,
      file: __v.file?.path,
      leaves: app.workspace.getLeavesOfType("mindmap-view").length,
      visibility: document.visibilityState,
    })),
  );
  await host.page.waitForFunction(() => __v.canvas?.layout && document.hasFocus(), null, {
    timeout: 15000,
  });
  await host.page.evaluate(() => __v.canvas.setStructure("mindmap"));
  await host.page.waitForFunction(() => __v.canvas.layout.placed.size === 3);
  assert.equal((await inputNotices()).length, 0);
  assert.equal(await host.page.locator(".mm-input-feedback").count(), 0);
  assert(
    await host.page.evaluate(() => {
      const keyboard = document.querySelector('.mm-toolbar [data-tool="keyboard"]');
      return keyboard?.nextElementSibling?.dataset.tool === "quick";
    }),
  );
  const ids = await host.page.evaluate(() =>
    Object.fromEntries(__v.doc.root.children.map((n) => [n.text, n.id])),
  );
  const finish = async (label) => {
    await host.page.mouse.up();
    await host.page.keyboard.type(label);
    await host.page.keyboard.press("Control+Enter");
    await host.page.waitForTimeout(150);
  };
  const gesture = async (id, key) => {
    await host.page.evaluate((id) => __v.canvas.centerOn(__v.canvas.nodeById.get(id)), id);
    await host.page.waitForTimeout(100);
    const p = await host.page.evaluate((id) => {
      const c = __v.canvas;
      const p = c.layout.placed.get(id);
      const r = c.el.getBoundingClientRect();
      return { x: r.left + c.tx + (p.x + p.w / 2) * c.k, y: r.top + c.ty + (p.y + p.h / 2) * c.k };
    }, id);
    console.log("Gesture", id, key);
    await host.page.mouse.move(p.x, p.y);
    await host.page.mouse.down();
    await host.page.waitForTimeout(500);
    const state = await host.page.evaluate(
      (p) => ({
        ready: __v.canvas.creationHold.ready(performance.now()),
        held: __v.canvas.creationHold.held,
        editing: __v.canvas.editing?.text,
        target: document.elementFromPoint(p.x, p.y)?.outerHTML.slice(0, 350),
        indicator: !!__v.canvas.creationElement?.classList.contains("is-creating"),
      }),
      p,
    );
    assert(state.indicator, "Hold indicator " + JSON.stringify(state));
    const initial = await inputNotice();
    assert((await initial.notice.innerText()).includes("长按"));
    assert(
      await initial.notice.evaluate(
        (el) => !!el.closest(".notice-container") && !el.closest(".gg-mm-root"),
      ),
    );
    await initial.notice.evaluate((el) => (el.dataset.checkIdentity = "held"));
    await host.page.keyboard.press(key);
    await host.page.keyboard.press(key);
    const current = await inputNotice();
    assert.equal(await current.notice.getAttribute("data-check-identity"), "held");
    assert((await current.notice.innerText()).includes(key.toUpperCase() + " × 2"));
    if (id === ids.Right && key === "w") {
      await current.page.screenshot({ path: "/tmp/input-feedback-review.png" });
    }
    return host.page.evaluate(() => {
      const n = __v.canvas.creationResult;
      if (!n) {
        throw Error("No created node");
      }
      return {
        id: n.id,
        parent: n.parent?.id,
        children: n.children.map((c) => c.id),
        text: n.text,
        y: __v.canvas.layout.placed.get(n.id).y,
      };
    });
  };
  await host.page.waitForTimeout(350);
  let made = await gesture(ids.Right, "w");
  assert.equal(made.text, "");
  await finish("Above");
  await host.page.evaluate((id) => {
    const parent = __v.canvas.nodeById.get(id);
    parent.folded = true;
    __v.canvas.render();
  }, ids.Right);
  made = await gesture(ids.Right, "d");
  assert.equal(made.parent, ids.Right);
  assert(
    await host.page.evaluate(
      ({ parent, child }) =>
        !__v.canvas.nodeById.get(parent).folded &&
        __v.canvas.layout.placed.has(child) &&
        __v.canvas.getPrimary()?.id === child,
      { parent: ids.Right, child: made.id },
    ),
  );
  await finish("Child");
  made = await gesture(ids.Right, "a");
  assert(made.children.includes(ids.Right));
  await finish("Right parent");
  const above = await gesture(ids.Left, "w");
  assert(
    await host.page.evaluate(
      ({ left, newId }) =>
        __v.canvas.layout.placed.get(newId).y < __v.canvas.layout.placed.get(left).y,
      { left: ids.Left, newId: above.id },
    ),
  );
  await finish("Left above");
  made = await gesture(ids.Left, "s");
  assert(
    await host.page.evaluate(
      ({ left, newId }) =>
        __v.canvas.layout.placed.get(newId).y > __v.canvas.layout.placed.get(left).y,
      { left: ids.Left, newId: made.id },
    ),
  );
  await finish("Left below");
  made = await gesture(ids.Left, "a");
  assert.equal(made.parent, ids.Left);
  await finish("Left child");
  made = await gesture(ids.Left, "d");
  assert(made.children.includes(ids.Left));
  await finish("Left parent");
  await host.page.evaluate((id) => {
    const c = __v.canvas;
    c.select(c.nodeById.get(id));
    c.el.focus();
  }, ids.Right);
  assert.equal(
    await host.page
      .locator(
        '.mm-nodebar [data-tool="child"],.mm-nodebar [data-tool="sibling"],.mm-nodebar [data-tool="parent"]',
      )
      .count(),
    0,
  );
  console.log("Gestures passed");
  await host.page.bringToFront();
  await host.page.locator('.mm-toolbar [data-tool="keyboard"]').click();
  // Obsidian 1.15 可能把原生弹窗放到独立设置窗口。
  const title = /Keyboard guide and settings|快捷键教学与设置/;
  let guide;
  let guideModal;
  for (const page of host.page.context().pages()) {
    const modal = page
      .locator(".modal")
      .filter({ has: page.locator(".modal-title", { hasText: title }) });
    if (await modal.count()) {
      guide = page;
      guideModal = modal;
      break;
    }
  }
  assert(guide, "Shortcut guide opened in a host window");
  await guide.bringToFront();
  await guideModal.locator(".setting-item button").nth(0).click();
  await guide.keyboard.press("i");
  await host.page.waitForFunction(
    () => app.plugins.plugins["oh-my-mindmap-studio"].settings.creationKeys?.up === "i",
  );
  await guideModal.locator(".setting-item button").nth(5).click();
  await guide.keyboard.press("Control+Shift+l");
  await host.page.waitForFunction(
    () =>
      app.plugins.plugins[
        "oh-my-mindmap-studio"
      ].settings.nodeShortcuts?.below?.key.toLowerCase() === "l",
  );
  await guide.screenshot({ path: "/tmp/mindmap-shortcuts-review.png" });
  await guide.keyboard.press("Escape");
  await host.page.bringToFront();
  made = await gesture(ids.Right, "i");
  assert.equal(made.text, "");
  await finish("Rebound");
  await host.page.evaluate((id) => {
    const c = __v.canvas;
    c.select(c.nodeById.get(id));
    c.el.focus();
  }, ids.Right);
  await host.page.keyboard.press("Control+Shift+l");
  await host.page.keyboard.type("Custom chord");
  await host.page.keyboard.press("Control+Enter");
  await host.page.evaluate((id) => {
    const c = __v.canvas;
    c.select(c.nodeById.get(id));
    c.el.focus();
  }, ids.Right);
  await host.page.keyboard.press("Tab");
  await host.page.keyboard.type("Native Tab");
  await host.page.keyboard.press("Control+Enter");
  const reference = await host.page.evaluate((ids) => {
    const c = __v.canvas;
    c.select(c.nodeById.get(ids.Left));
    c.pasteText("[[Test.mindmap#Right]]");
    return c.getPrimary().id;
  }, ids);
  await host.page.evaluate((id) => __v.canvas.centerOn(__v.canvas.nodeById.get(id)), reference);
  await host.page.waitForTimeout(100);
  console.log("Reference", reference);
  await host.page.locator(`[data-id="${reference}"] a.internal-link`).click();
  await host.page.waitForFunction((id) => __v.canvas.getPrimary()?.id === id, ids.Right);
  await host.page.evaluate(async () => {
    const plugin = app.plugins.plugins["oh-my-mindmap-studio"];
    const tab = app.setting.pluginTabs.find((t) => t.plugin === plugin);
    if (!tab) {
      throw Error("No settings tab");
    }
    await tab.setControlValue("showInputFeedback", false);
  });
  assert.equal((await inputNotices()).length, 0);
  await host.page.evaluate(async () => {
    const plugin = app.plugins.plugins["oh-my-mindmap-studio"];
    const tab = app.setting.pluginTabs.find((t) => t.plugin === plugin);
    await tab.setControlValue("showInputFeedback", true);
  });
  await host.page.waitForTimeout(1100);
  assert.equal((await inputNotices()).length, 0);
  await host.page.evaluate(() => __v.canvas.focus());
  await host.page.keyboard.down("Control");
  assert((await inputNotice()).notice);
  await host.page.keyboard.up("Control");
  await host.page.evaluate(async () => {
    await __v.save();
    const text = await app.vault.read(__v.file);
    if (
      !text.includes("Native Tab") ||
      !text.includes("Rebound") ||
      !text.includes("Custom chord")
    ) {
      throw Error("Missing saved edits");
    }
  });
  await host.page.screenshot({ path: "/tmp/mindmap-creation-review.png" });
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log(
    "PASS: WW/SS siblings, right DD/AA child/parent, left AA/DD reversal, release-to-edit, key recording, recorded chord, native Tab, same-map wikilink jump, global notification placement/reuse and Markdown save",
  );
  console.log("Screenshots: /tmp/mindmap-shortcuts-review.png, /tmp/mindmap-creation-review.png");
} finally {
  await host.close();
}
