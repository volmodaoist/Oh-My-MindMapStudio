import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile, writeFile, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const artifact = "/tmp/gogoga-footnote-plugin";
await mkdir(artifact, { recursive: true });
await copyFile(join(root, "dist/main.js"), join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(join(root, name), join(artifact, name));
}
const source =
  '# A[^shared] %%note:"Explicit annotation"%%\n\n# B %%fold:1%%\n\n## Hidden child\n\n# C[^shared][^other]\n\n[^shared]: **Shared explanation**\n    Second line\n    [No navigation](https://example.com)\n\n[^other]: Other detail\n';
const pluginId = JSON.parse(await readFile(join(root, "manifest.json"), "utf8")).id;
const host = await launchObsidianHost(source, [{ id: pluginId, path: artifact }]);
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
try {
  await host.page.evaluate(async (pluginId) => {
    const win = require("@electron/remote").getCurrentWindow();
    win.show();
    win.focus();
    const leaf = app.workspace.getLeaf(true);
    await app.plugins.plugins[pluginId].openAsMindMap(
      app.vault.getAbstractFileByPath("Test.mindmap.md"),
      leaf,
    );
    window.__footnoteView = leaf.view;
  }, pluginId);
  await host.page.waitForFunction(() => __footnoteView.canvas?.layout?.placed.size === 3);
  const first = host.page.locator(".gg-mm-node").filter({ hasText: "Explicit annotation" }).first();
  if ((await first.locator(".mm-annotation-text").innerText()) !== "Explicit annotation") {
    throw Error("Explicit annotation is not visible");
  }
  const badge = first.locator(".mm-footnote");
  if ((await badge.innerText()) !== "1" || (await badge.locator("button,a").count())) {
    throw Error("Footnote is not a passive number");
  }
  await host.page.evaluate(() =>
    __footnoteView.canvas.select(__footnoteView.canvas.doc.root.children[2]),
  );
  const state = () =>
    host.page.evaluate(() => {
      const c = __footnoteView.canvas;
      const s = c.getViewState();
      return {
        selected: c.getPrimary()?.id,
        tx: s.tx,
        ty: s.ty,
        k: s.k,
        placed: c.layout.placed.size,
        folded: c.doc.root.children[1].folded,
      };
    });
  const initial = await state();
  await first.hover();
  await host.page.waitForFunction(
    () =>
      document.querySelector(".mm-footnote-preview strong")?.textContent === "Shared explanation",
  );
  const previewLink = host.page.locator(".mm-footnote-preview a").first();
  await previewLink.evaluate((link) => {
    window.__footnoteLinkReached = false;
    link.addEventListener("click", () => {
      window.__footnoteLinkReached = true;
    });
  });
  await previewLink.click();
  if (await host.page.evaluate(() => window.__footnoteLinkReached)) {
    throw Error("Footnote preview dispatched a link action");
  }
  await badge.click();
  if (JSON.stringify(await state()) !== JSON.stringify(initial)) {
    throw Error("Click changed selection, viewport or fold state");
  }
  if (
    (await host.page.evaluate(async () => {
      await __footnoteView.save();
      return app.vault.read(__footnoteView.file);
    })) !== source
  ) {
    throw Error("Hover/click changed Markdown");
  }
  const third = host.page
    .locator(".gg-mm-node")
    .filter({ has: host.page.locator(".mm-footnote", { hasText: "2" }) })
    .first();
  await third.hover();
  await host.page.waitForFunction(() => {
    const text = document.querySelector(".mm-footnote-preview")?.textContent;
    return text?.includes("Shared explanation") && text.includes("Other detail");
  });
  await host.page.screenshot({ path: "/tmp/gogoga-footnote-ui.png" });
  await host.page.evaluate(async () =>
    app.vault.modify(
      __footnoteView.file,
      __footnoteView.data.replace("Shared explanation", "Updated explanation"),
    ),
  );
  await host.page.waitForFunction(() => __footnoteView.data.includes("Updated explanation"));
  await first.hover();
  await host.page.waitForFunction(() =>
    document.querySelector(".mm-footnote-preview")?.textContent.includes("Updated explanation"),
  );
  await third.hover();
  await host.page.waitForFunction(() =>
    document.querySelector(".mm-footnote-preview")?.textContent.includes("Updated explanation"),
  );
  const report = {
    sharedDefinition: true,
    multipleReferences: true,
    wholeNodeHover: true,
    passiveNumber: true,
    noJump: true,
    previewLinksPassive: true,
    hoverZeroWrite: true,
    sharedUpdates: true,
    explicitVisible: true,
  };
  if (errors.length) {
    throw Error(errors.join("\n"));
  }
  await writeFile(
    "/tmp/gogoga-footnote-ui.json",
    JSON.stringify({ report, errors, directory: host.directory }, null, 2),
  );
  console.log(JSON.stringify({ report, errors, directory: host.directory }));
} catch (error) {
  console.error(
    "footnote-state",
    await host.page
      .evaluate(() => ({
        visibility: document.visibilityState,
        html: document.querySelector(".mm-footnote-preview")?.innerHTML,
        errors: app.plugins.plugins["oh-my-mindmap-studio"] ? null : "unloaded",
      }))
      .catch(() => null),
  );
  await host.page.screenshot({ path: "/tmp/gogoga-footnote-failure.png" }).catch(() => {});
  throw error;
} finally {
  await host.close();
}
