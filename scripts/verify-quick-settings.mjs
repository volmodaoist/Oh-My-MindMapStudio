/** 真实宿主验证快捷设置：双语、窄画布、界面缩放、选项与开关操作。 */
import { launchObsidianHost } from "./obsidian-host.mjs";
import { build } from "esbuild";
import { mkdir, copyFile } from "node:fs/promises";
import { join } from "node:path";
const artifact = "/tmp/mindmap-quick-settings-plugin";
await mkdir(artifact, { recursive: true });
await copyFile("dist/main.js", join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(name, join(artifact, name));
}
const bundle = await build({
  entryPoints: ["src/shared/i18n/i18n.ts"],
  bundle: true,
  write: false,
  format: "iife",
  globalName: "mmQuickWords",
});
const host = await launchObsidianHost("# Settings\n", [
  { id: "oh-my-mindmap-studio", path: artifact },
]);
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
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
    window.__quickView = leaf.view;
  });
  await host.page.waitForFunction(() => __quickView.canvas?.layout);
  await host.page.addScriptTag({ content: bundle.outputFiles[0].text });
  const results = [];
  for (const [locale, width, height, zoom] of [
    ["en", 800, 680, 1],
    ["zh", 800, 680, 1],
    ["en", 320, 340, 1],
    ["en", 800, 500, 1.5],
  ]) {
    await host.page.evaluate(
      async ({ locale, width, height, zoom }) => {
        const c = __quickView.canvas;
        c.closeQuickSettings();
        const win = require("@electron/remote").getCurrentWindow();
        win.webContents.setZoomFactor(zoom);
        c.el.style.flex = "none";
        c.el.style.maxWidth = "100%";
        c.el.style.width = width + "px";
        c.el.style.height = height + "px";
        // 使用产品词条测试长文案；数据和写入回调仍取实际插件设置。
        c.opts.quickSettings = () =>
          __quickView.plugin.quickSettings().map((item) => {
            const translate = (value) => {
              const key =
                Object.keys(mmQuickWords.en).find((key) => mmQuickWords.en[key] === value) ??
                Object.keys(mmQuickWords.zh).find((key) => mmQuickWords.zh[key] === value);
              return key ? mmQuickWords[locale][key] : value;
            };
            return {
              ...item,
              label: translate(item.label),
              options: item.options?.map((option) => ({
                ...option,
                label: translate(option.label),
              })),
            };
          });
        app.setting.close();
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const anchor =
          c.el.querySelector('.mm-toolbar button[data-tool="quick"]') ??
          c.el.querySelector(".mm-toolbar button:last-child");
        c.toggleQuickSettings(anchor);
      },
      { locale, width, height, zoom },
    );
    await host.page.waitForFunction(() => __quickView.canvas.quickPanel?.offsetWidth > 0);
    const result = await host.page.evaluate(() => {
      const c = __quickView.canvas;
      const panel = c.quickPanel;
      const host = c.el.getBoundingClientRect();
      const rect = panel.getBoundingClientRect();
      if (
        panel.scrollWidth > panel.clientWidth + 1 ||
        rect.right > host.right + 1 ||
        rect.bottom > host.bottom + 1
      ) {
        throw Error(
          "Quick panel overflows its canvas " +
            JSON.stringify({
              host: host.toJSON(),
              panel: rect.toJSON(),
              scrollWidth: panel.scrollWidth,
              clientWidth: panel.clientWidth,
            }),
        );
      }
      for (const row of panel.querySelectorAll(".mm-quick-row")) {
        const label = row.querySelector(".mm-quick-label");
        const seg = row.querySelector(".mm-quick-seg");
        if (seg) {
          if (label.getBoundingClientRect().bottom > seg.getBoundingClientRect().top) {
            throw Error("Options squeeze their label");
          }
          const buttons = [...seg.children];
          if (Math.abs(buttons[0].offsetWidth - buttons[1].offsetWidth) > 1) {
            throw Error("Unequal option widths");
          }
          for (const button of buttons) {
            if (button.scrollWidth > button.clientWidth + 1) {
              throw Error("Option text clipped");
            }
          }
        }
      }
      return {
        width: panel.offsetWidth,
        height: panel.offsetHeight,
        scrollable: panel.scrollHeight > panel.clientHeight,
      };
    });
    results.push({ locale, canvasWidth: width, canvasHeight: height, zoom, ...result });
    await host.page.screenshot({ path: `/tmp/mindmap-quick-${locale}-${width}-${zoom}.png` });
  }
  await host.page.locator(".mm-quick-opt").last().click();
  await host.page.waitForFunction(() => __quickView.plugin.settings.editCaret === "end");
  const before = await host.page.evaluate(() => __quickView.plugin.settings.showNodebar);
  await host.page.locator(".mm-quick-toggle").first().click();
  await host.page.waitForFunction(
    (before) => __quickView.plugin.settings.showNodebar !== before,
    before,
  );
  await host.page.keyboard.press("Tab");
  await host.page.locator(".mm-quick-opt").first().focus();
  if (
    !(await host.page
      .locator(".mm-quick-opt")
      .first()
      .evaluate((button) => getComputedStyle(button).outlineWidth === "2px"))
  ) {
    throw Error("Keyboard focus is invisible");
  }
  console.log(JSON.stringify({ results, settingActions: true, focus: true, errors }));
  if (errors.length) {
    throw Error(errors.join("\n"));
  }
} finally {
  await host.close();
}
