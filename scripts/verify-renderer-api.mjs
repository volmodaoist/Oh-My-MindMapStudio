/** 独立宿主验证注册渲染、活动按钮、尺寸变化、受控保存/撤销和异步注销。 */
import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const artifact = "/tmp/mindmap-renderer-api-plugin";
await mkdir(artifact, { recursive: true });
await copyFile(join(root, "dist/main.js"), join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(join(root, name), join(artifact, name));
}
const id = JSON.parse(await readFile(join(root, "manifest.json"), "utf8")).id;
const source = "# Chart\n\n````studio-demo\nShort\n````\n";
const host = await launchObsidianHost(source, [{ id, path: artifact }]);
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
try {
  await host.page.evaluate(async (id) => {
    const plugin = app.plugins.plugins[id];
    await plugin.api.open("Test.mindmap.md");
    window.__rendererView = app.workspace.getMostRecentLeaf().view;
    window.__rendererPlugin = plugin;
  }, id);
  await host.page.waitForFunction(() => __rendererView.canvas?.layout?.placed.size === 1);
  await host.page.evaluate(() => {
    __rendererView.canvas.toggleNotes();
    __rendererView.canvas.userFit();
    window.__liveRenderers = [];
    window.__rendererError = null;
    window.__removeRenderer = __rendererPlugin.api.registerRenderer({
      id: "test:chart",
      languages: ["studio-demo"],
      async mount(context) {
        await Promise.resolve();
        const el = context.container.createDiv({ cls: "test-renderer" });
        const button = el.createEl("button", { text: "Expand chart" });
        const entry = { context, disposed: false };
        __liveRenderers.push(entry);
        const display = () => {
          el.style.width = entry.context.source.includes("Wide") ? "740px" : "220px";
          el.style.height = "80px";
          button.disabled = entry.context.readOnly;
          entry.context.changed();
        };
        button.onclick = () => {
          void entry.context.onChange(entry.context.source, "Wide\n").catch((error) => {
            __rendererError = String(error);
          });
        };
        display();
        return {
          update(next) {
            entry.context = next;
            display();
          },
          prepare() {},
          dispose() {
            entry.disposed = true;
            button.onclick = null;
            el.remove();
          },
        };
      },
    });
    window.__activeRenderer = () => [...__liveRenderers].reverse().find((entry) => !entry.disposed);
  });
  await host.page.waitForFunction(() => document.querySelector(".test-renderer"));
  const short = await host.page.evaluate(
    () => [...__rendererView.canvas.noteEls.values()][0].clientWidth,
  );
  await host.page.getByRole("button", { name: "Expand chart" }).click();
  await host.page.waitForFunction(
    (short) => [...__rendererView.canvas.noteEls.values()][0].clientWidth > short + 50,
    short,
  );
  const report = await host.page.evaluate(async () => {
    if (__rendererError) {
      throw new Error(__rendererError);
    }
    await __rendererView.save();
    const file = __rendererView.file;
    const disk = await app.vault.read(file);
    if (!disk.includes("````studio-demo\nWide\n````")) {
      throw new Error("Renderer did not save through source-bound fence edit");
    }
    __rendererPlugin.setLocked(file.path, true);
    await __rendererView.canvas.prepareContent();
    if (!__activeRenderer().context.readOnly) {
      throw new Error("Renderer lock context not updated");
    }
    let readOnly = false;
    try {
      await __activeRenderer().context.onChange("Wide\n", "Forbidden\n");
    } catch (error) {
      readOnly = error.code === "read-only";
    }
    if (!readOnly) {
      throw new Error("Locked renderer edited document");
    }
    __rendererPlugin.setLocked(file.path, false);
    __rendererView.undo();
    await __rendererView.save();
    await __rendererView.canvas.prepareContent();
    if (!__rendererView.data.includes("Short")) {
      throw new Error("Renderer edit did not share undo history");
    }
    window.__retiredContext = __activeRenderer().context;
    __removeRenderer();
    if (__liveRenderers.some((entry) => !entry.disposed)) {
      throw new Error("Unregister retained live component");
    }
    let disposed = false;
    try {
      await __retiredContext.onChange("Short\n", "Stale\n");
    } catch (error) {
      disposed = error.code === "disposed";
    }
    if (!disposed) {
      throw new Error("Retired component still saves");
    }
    window.__lateDisposed = 0;
    const remove = __rendererPlugin.api.registerRenderer({
      id: "test:late",
      languages: ["studio-demo"],
      mount: () =>
        new Promise((resolve) => {
          window.__lateComplete = resolve;
        }),
    });
    remove();
    __lateComplete({
      dispose() {
        __lateDisposed++;
      },
    });
    return {
      liveControls: true,
      sizeRemeasure: true,
      sourceSave: true,
      sharedUndo: true,
      lockContext: true,
      unregisterDisposed: true,
      retiredSaveRejected: true,
    };
  });
  await host.page.waitForFunction(() => __lateDisposed === 1);
  await host.page.waitForFunction(() => document.querySelector(".mm-plugin-content pre code"));
  if (errors.length) {
    throw new Error(errors.join("\n"));
  }
  console.log(
    JSON.stringify({
      ...report,
      lateMountDisposed: true,
      unregisteredFallback: true,
      shortWidth: short,
      errors,
    }),
  );
} finally {
  await host.close();
}
