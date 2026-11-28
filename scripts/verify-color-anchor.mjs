/** 在真实宿主 DOM 中验证系统取色器锚点、色板关闭后的回调和清理。 */
import { launchObsidianHost } from "./obsidian-host.mjs";
import { build } from "esbuild";
import { mkdir, copyFile } from "node:fs/promises";
import { join } from "node:path";
const artifact = "/tmp/mindmap-color-anchor-plugin";
await mkdir(artifact, { recursive: true });
await copyFile("dist/main.js", join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(name, join(artifact, name));
}
const bundle = await build({
  entryPoints: ["src/ui/common/color-palette.ts"],
  bundle: true,
  write: false,
  format: "iife",
  globalName: "paletteTest",
});
const host = await launchObsidianHost("# Colors\n", [{ id: "mindmap-studio", path: artifact }]);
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
    window.__colorView = leaf.view;
  });
  await host.page.waitForFunction(() => __colorView.canvas?.layout?.placed?.size === 1);
  await host.page.addScriptTag({ content: bundle.outputFiles[0].text });
  const report = await host.page.evaluate(() => {
    let picked;
    let input;
    let at;
    const createElement = document.createElement;
    // 原生窗口由操作系统绘制；这里拦截调用，检查 Chromium 收到的实际输入框位置。
    document.createElement = function (tag, options) {
      const element = createElement.call(this, tag, options);
      if (tag === "input") {
        element.click = () => {
          input = element;
          at = element.getBoundingClientRect();
        };
      }
      return element;
    };
    const palette = paletteTest.createPalette(document, {
      text: { common: "Common", recent: "Recent", alpha: "Alpha", custom: "Custom" },
      common: [],
      recent: [],
      alpha: true,
      defaultAlpha: 50,
      paint() {},
      label: (c) => c,
      noneLabel: "None",
      onPick: (c) => {
        picked = c;
      },
      onCustom: () => {
        palette.remove();
        return (c) => {
          picked = c;
        };
      },
    });
    palette.style.cssText = "position:fixed;left:420px;top:230px;width:260px";
    document.body.append(palette);
    try {
      const button = palette.querySelector(".mm-palette-custom");
      const expected = button.getBoundingClientRect();
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      for (const key of ["left", "top", "width", "height"]) {
        if (Math.abs(at[key] - expected[key]) > 1) {
          throw Error(
            "Wrong anchor " +
              key +
              " " +
              JSON.stringify({
                actual: at.toJSON(),
                expected: expected.toJSON(),
                style: input.style.cssText,
                position: getComputedStyle(input).position,
              }),
          );
        }
      }
      if (!input.isConnected || palette.isConnected) {
        throw Error("Picker lifetime follows the palette");
      }
      input.value = "#336699";
      input.dispatchEvent(new Event("change"));
      if (picked !== "#33669980" || input.isConnected) {
        throw Error("Apply or cleanup failed");
      }
      return {
        anchor: { left: at.left, top: at.top },
        closedPalette: true,
        alpha: true,
        cleanup: true,
      };
    } finally {
      document.createElement = createElement;
      palette.remove();
      input?.remove();
    }
  });
  console.log(JSON.stringify(report));
} finally {
  await host.close();
}
