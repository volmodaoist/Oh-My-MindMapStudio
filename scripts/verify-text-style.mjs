/** 真实宿主验证：一个颜色入口、两类格式、默认恢复、选区保持与暗色主题。 */
import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile } from "node:fs/promises";
import { join } from "node:path";

const artifact = "/tmp/mindmap-text-style-plugin";
await mkdir(artifact, { recursive: true });
await copyFile("dist/main.js", join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(name, join(artifact, name));
}
const host = await launchObsidianHost('# Root %%note:"Independent note"%%\n\n## Child\n', [
  { id: "oh-my-mindmap-studio", path: artifact },
]);
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
const control = ".mm-nodebar .mm-text-style-control .mm-color-split-caret";
const panel = ".mm-node-palette.mm-text-style-palette";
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
    window.__stylesView = leaf.view;
  });
  await host.page.waitForFunction(() => __stylesView.canvas?.layout);
  await host.page.evaluate(() => {
    const c = __stylesView.canvas;
    c.opts.textColors = () => ["#d32f2f", "#1976d2"];
    c.opts.highlightColors = () => ["#fff176", "#b2dfdb"];
    c.opts.formatBar = () => true;
    c.userFit();
    c.select(c.doc.root);
  });
  await host.page.locator(control).click();
  await host.page.locator(panel).waitFor({ state: "visible" });
  await host.page.evaluate(() => {
    const c = __stylesView.canvas;
    if (c.nodebar.querySelectorAll(".mm-color-split").length !== 1) {
      throw Error("Node toolbar still has two color controls");
    }
    const menu = c.el.querySelector(".mm-text-style-palette");
    const bounds = menu.getBoundingClientRect();
    const canvas = c.el.getBoundingClientRect();
    if (bounds.left < canvas.left || bounds.right > canvas.right || bounds.top < canvas.top) {
      throw Error("Combined palette is outside the canvas");
    }
  });
  await host.page.screenshot({ path: "/tmp/mindmap-text-style-light.png" });
  await host.page.locator(`${panel} [data-channel="text"] [data-color="#d32f2f"]`).click();
  await host.page.locator(control).click();
  await host.page.locator(`${panel} [data-channel="bg"] [data-color="#fff176"]`).click();
  await host.page.evaluate(async () => {
    const v = __stylesView;
    await v.save();
    if (
      !v.data.includes("#d32f2f") ||
      !v.data.includes("#fff176") ||
      v.canvas.doc.root.annotation !== "Independent note"
    ) {
      throw Error("Color formats were not saved independently of annotation");
    }
  });
  await host.page.locator(control).click();
  await host.page.locator(`${panel} [data-channel="text"] [data-color=""]`).click();
  await host.page.evaluate(async () => {
    const v = __stylesView;
    await v.save();
    if (v.data.includes("#d32f2f") || !v.data.includes("#fff176")) {
      throw Error("Resetting text color removed the background highlight");
    }
    v.undo();
    await v.save();
    if (!v.data.includes("#d32f2f")) {
      throw Error("Text color reset did not undo");
    }
    const c = v.canvas;
    c.startEdit(c.doc.root.children[0]);
    c.nodeEditor.select(0, 5);
    c.updateFormatBar();
  });
  await host.page.locator(".mm-format-bar .mm-text-style-control .mm-color-split-caret").click();
  await host.page.locator('.mm-format-palette [data-channel="bg"] [data-color="#b2dfdb"]').click();
  await host.page.evaluate(() => {
    const c = __stylesView.canvas;
    if (!c.nodeEditor?.view.hasFocus || !c.nodeEditor.savedText.includes("#b2dfdb")) {
      throw Error("Inline color selection lost the editor focus or selection");
    }
    c.commitEdit();
    c.select(c.doc.root);
    document.body.classList.remove("theme-light");
    document.body.classList.add("theme-dark");
  });
  await host.page.locator(control).click();
  await host.page.screenshot({ path: "/tmp/mindmap-text-style-dark.png" });
  await host.page.locator(`${panel} [data-channel="bg"] .mm-text-style-more`).click();
  await host.page
    .locator(".mm-node-palette:not(.mm-text-style-palette) .mm-palette-grid")
    .waitFor({ state: "visible" });
  await host.page.evaluate(() => {
    const c = __stylesView.canvas;
    c.closeColorPalette();
    if (c.textColorMenu || c.colorMenuCleanup) {
      throw Error("Palette lifecycle did not release the outside-click handler");
    }
  });
  if (errors.length) {
    throw Error(JSON.stringify(errors));
  }
  console.log(
    JSON.stringify({
      singleControl: true,
      independentFormats: true,
      resetUndo: true,
      inlineFocus: true,
      advancedPalette: true,
      errors,
    }),
  );
} finally {
  await host.close();
}
