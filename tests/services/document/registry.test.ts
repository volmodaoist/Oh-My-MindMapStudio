import test from "node:test";
import assert from "node:assert/strict";
import type { App, TFile } from "obsidian";
import { DocumentRegistry } from "@/src/services/document";

function fixture() {
  let disk = "# A\n";
  const file = { path: "a.md" } as TFile;
  const app = {
    vault: {
      read: async () => disk,
      process: async (_file: TFile, update: (text: string) => string) => (disk = update(disk)),
    },
  } as unknown as App;
  return { file, registry: new DocumentRegistry(app, () => ({})), read: () => disk };
}

test("文件重命名保持会话，最后引用释放前保存草稿", async () => {
  const { file, registry, read } = fixture();
  const a = registry.attach(file, read());
  const b = registry.attach(file, read());
  assert.equal(a, b);
  file.path = "renamed.md";
  assert.equal(registry.get(file), a);
  a.submitText("# Changed\n");
  await registry.release(file, a);
  assert.equal(registry.get(file), b);
  assert.equal(read(), "# Changed\n");
  await registry.release(file, b);
  assert.equal(registry.get(file), undefined);
});

test("最后视图正在释放时，另一视图获取同一会话不丢引用", async () => {
  const { file, registry, read } = fixture();
  const a = registry.attach(file, read());
  const closing = registry.release(file, a);
  const b = registry.attach(file, read());
  await closing;
  assert.equal(registry.get(file), b);
  await registry.release(file, b);
  assert.equal(registry.get(file), undefined);
});

test("非视图修改使用当前草稿并持有引用，关闭文件也使用相同管线", async () => {
  const { file, registry, read } = fixture();
  const a = registry.attach(file, read());
  a.submitText("# Draft\n");
  await registry.process(file, (text) => text + "\n## Review\n");
  assert.equal(a.text, "# Draft\n\n## Review\n");
  assert.equal(registry.get(file), a);
  await registry.release(file, a);
  await registry.process(file, (text) => text.replace("Draft", "Closed"));
  assert.equal(read(), "# Closed\n\n## Review\n");
  assert.equal(registry.get(file), undefined);
});
