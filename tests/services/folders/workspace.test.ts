import test from "node:test";
import assert from "node:assert/strict";
import { FolderWorkspace } from "@/src/services/folders";
function fixture() {
  let disk: string | null = null;
  let writes = 0;
  const workspace = new FolderWorkspace({
    exists: async () => disk !== null,
    read: async () => disk!,
    write: async (_path, value) => {
      disk = value;
      writes++;
    },
  });
  return {
    workspace,
    writes: () => writes,
    set: (value: string) => {
      disk = value;
    },
  };
}
test("全局快捷方式串行添加、去重，目录/目标重命名保持引用", async () => {
  const f = fixture();
  await Promise.all([
    f.workspace.add("a", "b/file.md"),
    f.workspace.add("a", "b/file.md"),
    f.workspace.add("c", "d.md"),
  ]);
  assert.equal((await f.workspace.read()).shortcuts.length, 2);
  assert.equal(f.writes(), 2);
  await f.workspace.renamed("b", "renamed");
  await f.workspace.renamed("a", "new-a");
  const first = (await f.workspace.read()).shortcuts[0];
  assert.equal(first.target, "renamed/file.md");
  assert.equal(first.folder, "new-a");
  await f.workspace.moveShortcut(first.id, "c");
  assert.equal((await f.workspace.read()).shortcuts[0].folder, "c");
  await f.workspace.remove(first.id);
  assert.equal((await f.workspace.read()).shortcuts.length, 1);
});
test("打开和无关重命名不创建隐藏文件，非法配置不覆盖", async () => {
  const f = fixture();
  await f.workspace.read();
  await f.workspace.renamed("x", "y");
  assert.equal(f.writes(), 0);
  f.set("invalid json");
  await assert.rejects(f.workspace.add("a", "b.md"));
  assert.equal(f.writes(), 0);
});

test("快捷方式修改广播到其它视图，注销后停止通知", async () => {
  const f = fixture();
  let calls = 0;
  const stop = f.workspace.subscribe(() => calls++);
  await f.workspace.add("a", "b.md");
  assert.equal(calls, 1);
  stop();
  await f.workspace.add("a", "c.md");
  assert.equal(calls, 1);
});
