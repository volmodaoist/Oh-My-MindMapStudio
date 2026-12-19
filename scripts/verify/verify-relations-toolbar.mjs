/** Real node menus, cross-tree relations, language settings and four-edge docking in an isolated vault. */
import { launchObsidianHost, stageStudioPlugin } from "./obsidian-host.mjs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const artifact = "/tmp/mindmap-relations-toolbar-plugin";
await stageStudioPlugin(artifact);
const id = JSON.parse(await readFile(join(root, "manifest.json"), "utf8")).id;
const source = "# Alpha\n\n## A1\n\n### A leaf\n\n## A2\n\n### A2 leaf\n\n# Beta\n\n## B1\n";
const host = await launchObsidianHost(source, [{ id, path: artifact }]);
host.page.setDefaultTimeout(15000);
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
const label = async (text) => {
  const nodeId = await host.page.evaluate((text) => __nodes(text).id, text);
  return host.page.locator(`.gg-mm-node[data-id="${nodeId}"] > .mm-label`);
};
const save = () =>
  host.page.evaluate(async () => {
    await __view.save();
    return app.vault.read(__view.file);
  });
try {
  await host.page.evaluate(async (id) => {
    app.vault.setConfig("nativeMenus", false);
    app.vault.setConfig("settingsPopoutWindow", false);
    await app.plugins.plugins[id].api.open("Test.mindmap.md");
    window.__view = app.workspace.getMostRecentLeaf().view;
    window.__plugin = app.plugins.plugins[id];
    window.__nodes = (text) =>
      [...__view.canvas.nodeById.values()].find((node) => node.text === text);
    const win = require("@electron/remote").getCurrentWindow();
    win.show();
    win.focus();
  }, id);
  await host.page.waitForFunction(() => __view.canvas?.layout?.placed.size === 7);
  await host.page.evaluate(() => __view.canvas.userFit());

  for (const scale of [0.65, 1, 1.8]) {
    for (const edge of ["text", "left", "top", "bottom"]) {
      const point = await host.page.evaluate(
        ({ scale, edge }) => {
          const canvas = __view.canvas;
          const node = __nodes("A leaf");
          const placed = canvas.layout.placed.get(node.id);
          canvas.select(node);
          canvas.setViewState({
            k: scale,
            tx: canvas.el.clientWidth / 2 - (placed.x + placed.w / 2) * scale,
            ty: canvas.el.clientHeight / 2 - (placed.y + placed.h / 2) * scale,
          });
          const r = canvas.els.get(node.id).getBoundingClientRect();
          const center = { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
          if (edge === "left") {
            center.x = r.left - 3 * scale;
          } else if (edge === "top") {
            center.y = r.top - 3 * scale;
          } else if (edge === "bottom") {
            center.y = r.bottom + 3 * scale;
          }
          return center;
        },
        { scale, edge },
      );
      await host.page.mouse.click(point.x, point.y, { button: "right" });
      await host.page
        .locator(".menu-item")
        .filter({ hasText: /(添加关联线|Add relationship)/ })
        .waitFor();
      await host.page.keyboard.press("Escape");
    }
    const blank = await host.page.evaluate(() => {
      const element = __view.canvas.els.get(__nodes("A leaf").id);
      const r = element.getBoundingClientRect();
      // Use the leaf's outer side; the inward side can contain its parent at small zoom.
      return {
        x: element.dataset.side === "left" ? r.left - 24 : r.right + 24,
        y: (r.top + r.bottom) / 2,
      };
    });
    await host.page.mouse.click(blank.x, blank.y, { button: "right" });
    await host.page
      .locator(".menu-item")
      .filter({ hasText: /^(在这里新建自由主题|New floating topic here)$/ })
      .waitFor();
    await host.page.keyboard.press("Escape");
  }
  await host.page.evaluate(() => __view.canvas.userFit());
  console.log(
    "PASS: node text and visible outlines at 65%, 100%, 180%; nearby blank stays background",
  );

  await (await label("A leaf")).click();
  await host.page.locator('.mm-nodebar [data-tool="rel"]').click();
  await (await label("A2 leaf")).click();
  await host.page.waitForFunction(
    () => __view.canvas.el.querySelectorAll(".mm-rel-line[d]").length === 1,
  );
  await (await label("A leaf")).click({ button: "right" });
  await host.page
    .locator(".menu-item")
    .filter({ hasText: /(添加关联线|Add relationship)/ })
    .click();
  await host.page.waitForFunction(() => __view.canvas.el.querySelector(".mm-rel-hint"));
  await host.page.evaluate(() => {
    const canvas = __view.canvas;
    __view.session.reparse();
  });
  await (await label("B1")).click();
  await host.page.waitForFunction(
    () => __view.canvas.el.querySelectorAll(".mm-rel-line[d]").length === 2,
  );
  if (!(await save()).includes("rel:")) {
    throw new Error("Relations did not persist");
  }
  // Reproduce a contextmenu whose target was retargeted to the canvas by pointer capture.
  await host.page.evaluate(() => {
    const canvas = __view.canvas;
    const rect = canvas.els.get(__nodes("A leaf").id).getBoundingClientRect();
    canvas.el.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        button: 2,
        clientX: rect.x + rect.width / 2,
        clientY: rect.y + rect.height / 2,
      }),
    );
  });
  await host.page
    .locator(".menu-item")
    .filter({ hasText: /(添加关联线|Add relationship)/ })
    .waitFor();
  await host.page.keyboard.press("Escape");
  await host.page.evaluate(() => __view.undo());
  if ((await save()).match(/rel:/g)?.length !== 1) {
    throw new Error("Cross-tree relation did not share undo history: " + (await save()));
  }
  await host.page.evaluate(() => __view.redo());
  await save();
  console.log(
    "PASS: real node menu, retargeted menu, cross-subtree/root relations, save, undo/redo",
  );

  await host.page.evaluate((id) => {
    app.setting.open();
    app.setting.openTabById(id);
  }, id);
  let row = host.page
    .locator(".setting-item")
    .filter({ has: host.page.locator(".setting-item-name", { hasText: /^界面语言$/ }) });
  await row.locator("select:not(.is-measuring)").selectOption("en");
  row = host.page
    .locator(".setting-item")
    .filter({ has: host.page.locator(".setting-item-name", { hasText: /^Interface language$/ }) });
  await row.locator("select:not(.is-measuring)").waitFor();
  await row.locator("select:not(.is-measuring)").selectOption("zh");
  row = host.page
    .locator(".setting-item")
    .filter({ has: host.page.locator(".setting-item-name", { hasText: /^界面语言$/ }) });
  await row.locator("select:not(.is-measuring)").waitFor();
  await row.locator("select:not(.is-measuring)").selectOption("en");
  await host.page.getByText("Opening and display", { exact: true }).click();
  await host.page.getByText("Default structure", { exact: true }).waitFor();
  await host.page.evaluate(() => app.setting.close());
  await (await label("A1")).click({ button: "right" });
  await host.page
    .locator(".menu-item")
    .filter({ hasText: /Add relationship/ })
    .waitFor();
  await host.page.keyboard.press("Escape");
  await host.page.evaluate(async () => {
    const commands = app.commands.commands;
    if (!commands[__plugin.manifest.id + ":add-relationship"].name.includes("Add relationship")) {
      throw new Error("Command label did not switch to English");
    }
    const disk = JSON.parse(await app.vault.adapter.read(__plugin.manifest.dir + "/data.json"));
    if (disk.language !== "en") {
      throw new Error("Language preference was not saved");
    }
  });
  console.log(
    "PASS: actual language dropdown, immediate translations, commands and persisted preference",
  );

  const drag = async (edge, finish = "up") => {
    const bar = await host.page.locator(".mm-toolbar").boundingBox();
    const bounds = await host.page.locator(".gg-mm-root").boundingBox();
    const start = { x: bar.x + bar.width / 2, y: bar.y + bar.height / 2 };
    const point = {
      top: { x: bounds.x + bounds.width / 2, y: bounds.y + 2 },
      bottom: { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height - 2 },
      left: { x: bounds.x + 2, y: bounds.y + bounds.height / 2 },
      right: { x: bounds.x + bounds.width - 2, y: bounds.y + bounds.height / 2 },
    }[edge];
    await host.page.mouse.move(start.x, start.y);
    await host.page.mouse.down();
    await host.page.mouse.move(point.x, point.y, { steps: 12 });
    if (finish === "escape") {
      await host.page.keyboard.press("Escape");
    } else if (finish === "blur") {
      await host.page.evaluate(() => window.dispatchEvent(new Event("blur")));
    } else if (finish === "refresh") {
      await host.page.evaluate(() => __view.canvas.refreshBars());
    }
    await host.page.mouse.up();
  };
  for (const edge of ["top", "left", "bottom", "right"]) {
    await drag(edge);
    await host.page.waitForFunction(
      (edge) =>
        __view.canvas.toolbar.dataset.pos === edge && __plugin.settings.toolbarPosition === edge,
      edge,
    );
    await host.page.screenshot({ path: `/tmp/mindmap-toolbar-${edge}.png` });
  }
  await drag("top", "escape");
  if ((await host.page.locator(".mm-toolbar").getAttribute("data-pos")) !== "right") {
    throw new Error("Escape changed the saved docking edge");
  }
  await drag("top", "blur");
  if ((await host.page.locator(".mm-toolbar").getAttribute("data-pos")) !== "right") {
    throw new Error("Window blur changed the saved docking edge");
  }
  await drag("top", "refresh");
  if ((await host.page.locator(".mm-toolbar").getAttribute("data-pos")) !== "right") {
    throw new Error("Toolbar rebuild retained the old drag");
  }
  await host.page.evaluate(async () => {
    await new Promise((resolve) => setTimeout(resolve, 1600));
    const disk = JSON.parse(await app.vault.adapter.read(__plugin.manifest.dir + "/data.json"));
    if (disk.toolbarPosition !== "right") {
      throw new Error("Docking edge was not saved");
    }
  });
  const zoom = await host.page.evaluate(() => __view.canvas.getViewState().k);
  await host.page.locator('.mm-toolbar [data-tool="minus"]').click();
  await host.page.waitForFunction((zoom) => __view.canvas.getViewState().k < zoom, zoom);
  console.log(
    "PASS: four-edge docking, Escape, blur, rebuild cleanup, button click and saved edge",
  );
  await host.page.evaluate(async (id) => {
    await app.plugins.disablePlugin(id);
    await app.plugins.enablePlugin(id);
    window.__plugin = app.plugins.plugins[id];
    await __plugin.api.open("Test.mindmap.md");
    window.__view = app.workspace.getMostRecentLeaf().view;
    if (__plugin.settings.language !== "en" || __plugin.settings.toolbarPosition !== "right") {
      throw new Error("Language or docking preference did not survive plugin reload");
    }
  }, id);
  await host.page.waitForFunction(
    () => __view.canvas.el.querySelectorAll(".mm-rel-line[d]").length === 2,
  );
  console.log("PASS: language, docking and relations survive reload");
  if (errors.length) {
    throw new Error(errors.join("\n"));
  }
} finally {
  await host.close();
}
