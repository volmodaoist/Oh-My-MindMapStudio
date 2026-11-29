/** 独立 Obsidian 库验证 API 发现、零写盘、共享文档、冲突、锁定和卸载。 */
import { launchObsidianHost } from "./obsidian-host.mjs";
import { mkdir, copyFile, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const artifact = "/tmp/mindmap-openapi-plugin";
await mkdir(artifact, { recursive: true });
await copyFile(join(root, "dist/main.js"), join(artifact, "main.js"));
for (const name of ["manifest.json", "styles.css"]) {
  await copyFile(join(root, name), join(artifact, name));
}
const id = JSON.parse(await readFile(join(root, "manifest.json"), "utf8")).id;
const source = "# First\n\n## Child\n\n# Second\n";
const host = await launchObsidianHost(source, [{ id, path: artifact }]);
const errors = [];
host.page.on("pageerror", (error) => errors.push(String(error)));
try {
  const report = await host.page.evaluate(
    async ({ id, source }) => {
      const assert = (condition, message) => {
        if (!condition) {
          throw new Error(message);
        }
      };
      const request = {};
      document.dispatchEvent(new CustomEvent("oh-my-mindmap-studio:api", { detail: request }));
      const api = request.api;
      const plugin = app.plugins.plugins[id];
      assert(
        api?.version === "1.0.0" && api.errorCodes.Conflict === "conflict",
        "API discovery or error-code contract failed",
      );
      const file = app.vault.getFileByPath("Test.mindmap.md");
      const initial = await api.read(file.path);
      initial.document.blocks.length = 0;
      assert(
        (await api.read(file.path)).document.blocks.length === 2,
        "Snapshot leaked document ownership",
      );
      const notifications = [];
      const stop = await api.subscribe(file.path, (snapshot) => {
        notifications.push(snapshot.markdown);
        snapshot.document.blocks.length = 0;
      });
      assert((await app.vault.read(file)) === source, "Read/subscribe wrote source");
      const updated = await api.updateMarkdown(
        file.path,
        source.replace("Child", "Updated"),
        source,
      );
      assert(updated.markdown.includes("Updated"), "API did not update shared document");
      assert((await app.vault.read(file)) === updated.markdown, "API update did not persist");
      assert(notifications.includes(updated.markdown), "Subscriber missed shared update");
      let conflict = false;
      try {
        await api.updateMarkdown(file.path, "# Stale\n", source);
      } catch (error) {
        conflict = error.code === "conflict";
      }
      assert(conflict, "Stale baseline accepted");
      plugin.setLocked(file.path, true);
      let locked = false;
      try {
        await api.updateMarkdown(file.path, "# Locked\n", updated.markdown);
      } catch (error) {
        locked = error.code === "read-only";
      }
      assert(locked && (await api.read(file.path)).readOnly, "Lock bypassed");
      plugin.setLocked(file.path, false);
      const latest = await api.read(file.path);
      latest.document.blocks[0].root.data.text = "Renamed topic";
      const edited = await api.updateDocument(file.path, latest.document, latest.markdown);
      assert(
        edited.markdown.startsWith("# Renamed topic"),
        "Document update did not serialize text/source/attrs",
      );
      await app.fileManager.renameFile(file, "Renamed.mindmap.md");
      assert(
        (await api.read(file.path)).markdown === edited.markdown,
        "Rename lost shared document",
      );
      await api.open(file.path);
      assert((await app.vault.read(file)) === edited.markdown, "Open changed Markdown");
      window.__mindmapApiView = app.workspace.getMostRecentLeaf().view;
      stop();
      stop();
      window.__mindmapApi = api;
      return {
        discovered: true,
        isolatedSnapshots: true,
        zeroWriteRead: true,
        sharedUpdates: true,
        staleRejected: true,
        lockedRejected: true,
        documentUpdate: true,
        renameIdentity: true,
        temporaryOpen: true,
      };
    },
    { id, source },
  );
  await host.page.waitForFunction(() => __mindmapApiView.canvas?.layout?.placed.size === 3);
  await host.page.evaluate(async (id) => {
    await app.plugins.disablePlugin(id);
    const disposed = await __mindmapApi.read("Renamed.mindmap.md").then(
      () => false,
      (error) => error.code === "disposed",
    );
    if (!disposed) {
      throw new Error("API still active after unload");
    }
    const request = {};
    document.dispatchEvent(new CustomEvent("oh-my-mindmap-studio:api", { detail: request }));
    if (request.api) {
      throw new Error("API discovery listener leaked after unload");
    }
  }, id);
  if (errors.length) {
    throw new Error(errors.join("\n"));
  }
  console.log(JSON.stringify({ ...report, unloadCleaned: true, errors }));
} finally {
  await host.close();
}
