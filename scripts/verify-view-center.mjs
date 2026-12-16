/** 实际按钮定位 H1：单树 pos、森林等权平均、选中分支与退出聚焦，不改 Markdown。 */
import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile } from "node:fs/promises";
import { join } from "node:path";
const artifact = "/tmp/mindmap-view-center-plugin";
await mkdir(artifact, { recursive: true });
await copyFile("dist/main.js", join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(name, join(artifact, name));
}
const source =
  "# One %%pos:-300,0%%\n\n## Child\n\n# Two %%pos:700,200%%\n\n## Branch\n\n### Leaf\n";
const host = await launchObsidianHost(source, [{ id: "oh-my-mindmap-studio", path: artifact }]);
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
    window.__centerView = leaf.view;
  });
  await host.page.waitForFunction(() => __centerView.canvas?.layout);
  const report = [];
  for (const mode of ["average", "selected", "focus"]) {
    const expected = await host.page.evaluate((mode) => {
      app.setting.close();
      const c = __centerView.canvas;
      const two = c.doc.root.children[1];
      const selected = mode === "average" ? null : two.children[0].children[0];
      c.select(selected, "replace");
      if (mode === "focus") {
        c.focusOn(two.children[0]);
      }
      c.setViewState({ tx: 23, ty: 47, k: 0.45 });
      return mode === "average" ? { x: 200, y: 100 } : { x: 700, y: 200 };
    }, mode);
    await host.page.locator('.mm-toolbar [data-tool="center"]').click();
    const state = await host.page.evaluate(async (expected) => {
      const c = __centerView.canvas;
      if (c.getViewState().k !== 1 || c.getFocus() !== null) {
        throw Error("Center failed to restore full scene at 100%");
      }
      const actual = {
        x: c.el.clientWidth / 2 - c.getViewState().tx,
        y: c.el.clientHeight / 2 - c.getViewState().ty,
      };
      if (Math.abs(actual.x - expected.x) > 1 || Math.abs(actual.y - expected.y) > 1) {
        throw Error("Incorrect H1 center " + JSON.stringify({ actual, expected }));
      }
      return actual;
    }, expected);
    report.push({ mode, ...state });
  }
  await host.page.evaluate(async () => {
    const file = await app.vault.create(
      "Single.mindmap.md",
      "# Root %%pos:-378,721%%\n\n## Child\n",
    );
    const leaf = app.workspace.getLeaf(true);
    await leaf.setViewState({ type: "mindmap-view", state: { file: file.path }, active: true });
    window.__singleCenter = leaf.view;
  });
  await host.page.waitForFunction(() => __singleCenter.canvas?.layout);
  await host.page.evaluate(() => {
    app.setting.close();
    __singleCenter.canvas.setViewState({ tx: 0, ty: 0, k: 0.3 });
  });
  await host.page.locator('.mm-toolbar [data-tool="center"]').last().click();
  await host.page.evaluate(async (original) => {
    const c = __singleCenter.canvas;
    const state = c.getViewState();
    if (
      state.k !== 1 ||
      Math.abs(c.el.clientWidth / 2 - state.tx + 378) > 1 ||
      Math.abs(c.el.clientHeight / 2 - state.ty - 721) > 1
    ) {
      throw Error("Single root did not center its pos");
    }
    if ((await app.vault.read(__centerView.file)) !== original) {
      throw Error("Center wrote Markdown");
    }
  }, source);
  console.log(JSON.stringify({ report, singlePos: true, noWrite: true }));
} finally {
  await host.close();
}
