import test from "node:test";
import assert from "node:assert/strict";
import { DocumentRegistry } from "@/src/services/document";

function fixture() {
  let disk = "# A\n";
  const file = { path: "a.md" };
  const storage = {
    read: async () => disk,
    process: async (_file: typeof file, update: (text: string) => string) => (disk = update(disk)),
  };
  return { file, registry: new DocumentRegistry(storage, () => ({})), read: () => disk };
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

test("存储端口写入失败时保留同一会话与草稿，允许后续重试", async () => {
  let fail = true;
  let disk = "# A\n";
  const registry = new DocumentRegistry(
    {
      read: async (_file: string) => disk,
      process: async (_file: string, update: (text: string) => string) => {
        if (fail) {
          throw new Error("write failed");
        }
        disk = update(disk);
        return disk;
      },
    },
    () => ({}),
  );
  const session = registry.attach("a.md", disk);
  session.submitText("# Draft\n");
  await assert.rejects(registry.release("a.md", session), /write failed/);
  assert.equal(registry.get("a.md"), session);
  assert.equal(session.dirty, true);
  fail = false;
  await registry.release("a.md", session);
  assert.equal(disk, "# Draft\n");
  assert.equal(registry.get("a.md"), undefined);
});
