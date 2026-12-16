/** 验证取色器回调和生命周期；macOS 直接检查原生弹窗边界，不能靠测量输入框代替。 */
import { launchObsidianHost } from "./obsidian-host.mjs";
import { build } from "esbuild";
import { mkdir, copyFile, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { join } from "node:path";
const artifact = "/tmp/mindmap-color-anchor-plugin";
await mkdir(artifact, { recursive: true });
await copyFile("dist/main.js", join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(name, join(artifact, name));
}
const bundle = await build({
  entryPoints: ["src/view/components/formatting/color-palette.ts"],
  bundle: true,
  write: false,
  format: "iife",
  globalName: "paletteTest",
});
const host = await launchObsidianHost("# Colors\n", [
  { id: "oh-my-mindmap-studio", path: artifact },
]);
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
  let native = null;
  if (process.platform === "darwin") {
    // CoreGraphics 读取当前测试进程的窗口，避免桌面截图混入其它应用。
    const directory = await mkdtemp(join(tmpdir(), "mindmap-color-window-"));
    const swift = join(directory, "bounds.swift");
    const executable = join(directory, "bounds");
    await writeFile(
      swift,
      `
import CoreGraphics
import Foundation
let pid = Int(CommandLine.arguments[1])!
let info = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as! [[String: Any]]
let windows = info.filter { ($0[kCGWindowOwnerPID as String] as? Int) == pid }
let data = try! JSONSerialization.data(withJSONObject: windows)
print(String(data: data, encoding: .utf8)!)
`,
    );
    const execute = promisify(execFile);
    await execute("swiftc", [swift, "-o", executable]);
    const expected = await host.page.evaluate(() => {
      app.setting.close();
      const palette = paletteTest.createPalette(document, {
        text: { common: "Common", recent: "Recent", alpha: "Alpha", custom: "Native Custom" },
        common: [],
        recent: [],
        alpha: false,
        defaultAlpha: 100,
        paint() {},
        label: (c) => c,
        noneLabel: "None",
        onPick() {},
      });
      palette.style.cssText = "position:fixed;left:620px;top:240px;width:260px";
      document.body.append(palette);
      const remote = require("@electron/remote");
      const win = remote.getCurrentWindow();
      win.show();
      win.focus();
      const bounds = win.getContentBounds();
      const zoom = win.webContents.getZoomFactor();
      const button = palette.querySelector(".mm-palette-custom").getBoundingClientRect();
      // 只测按钮；测量新插入的 input 会刷新布局，掩盖窗口拿到零坐标的缺陷。
      return {
        pid: remote.process.pid,
        left: bounds.x + button.left * zoom,
        top: bounds.y + button.top * zoom,
        bottom: bounds.y + button.bottom * zoom,
      };
    });
    await host.page.locator(".mm-palette-custom").filter({ hasText: "Native Custom" }).click();
    await host.page.waitForTimeout(250);
    const { stdout } = await execute(executable, [String(expected.pid)]);
    const popup = JSON.parse(stdout).find((window) => window.kCGWindowLayer === 101);
    if (!popup) {
      throw Error("Native color window was not opened");
    }
    const bounds = popup.kCGWindowBounds;
    const vertical = Math.min(
      Math.abs(bounds.Y - expected.bottom),
      Math.abs(bounds.Y + bounds.Height - expected.top),
    );
    if (Math.abs(bounds.X - expected.left) > 2 || vertical > 2) {
      throw Error(
        "Native popup is detached from its button: " + JSON.stringify({ bounds, expected }),
      );
    }
    native = { bounds, anchored: true };
    await host.page.keyboard.press("Escape");
  }
  console.log(JSON.stringify({ ...report, native }));
} finally {
  await host.close();
}
