import test from "node:test";
import assert from "node:assert/strict";
import { DocumentSession, type DocumentChange } from "@/src/services/document";
import { documentRoots } from "@/src/domain/document";

const base = "# A\n\n## One\n\n## Two\n";
function memory(text = base) {
  let disk = text;
  let writes = 0;
  const session = new DocumentSession(text, {
    process: async (update) => {
      writes++;
      disk = update(disk);
      return disk;
    },
  });
  return {
    session,
    read: () => disk,
    external: (text: string) => {
      disk = text;
    },
    writes: () => writes,
  };
}

test("仅打开和关闭不规范化原文或写盘", async () => {
  const source = "---\r\nx: 1\r\n---\r\n\r\n#  A  \r\n\r\n- One";
  const m = memory(source);
  await m.session.flush();
  assert.equal(m.writes(), 0);
  assert.equal(m.session.text, source);
});

test("两个视图共享修改与同一条撤销时间线", async () => {
  const { session, read } = memory();
  const a: DocumentChange[] = [];
  const b: DocumentChange[] = [];
  const stopA = session.subscribe((event) => a.push(event));
  session.subscribe((event) => b.push(event));
  const origin = {};
  session.submitText(base.replace("One", "Edited"), base, origin);
  assert.equal(a[0].origin, origin);
  assert.equal(b[0].text, session.text);
  session.undo();
  assert.equal(session.text, base);
  session.redo();
  assert(session.text.includes("Edited"));
  stopA();
  session.submitText(session.text.replace("Two", "Changed"));
  assert.equal(a.length, 3);
  assert.equal(b.length, 4);
  await session.flush();
  assert.equal(read(), session.text);
});

test("过期视图可合并不同节点，但同节点冲突保留权威稿与草稿撤销", () => {
  const { session } = memory();
  session.submitText(base.replace("One", "First"), base);
  session.submitText(base.replace("Two", "Second"), base);
  assert.equal(session.text, base.replace("One", "First").replace("Two", "Second"));
  const authoritative = session.text;
  assert.equal(session.submitText(base.replace("One", "Conflict"), base), false);
  assert.equal(session.text, authoritative);
  session.undo();
  assert.equal(session.text, base.replace("One", "Conflict"));
});

test("写盘前发现外部修改则不覆盖，草稿可撤销恢复", async () => {
  const m = memory();
  const draft = base.replace("One", "Draft");
  const external = base.replace("One", "External");
  m.session.submitText(draft);
  m.external(external);
  await m.session.flush();
  assert.equal(m.read(), external);
  assert.equal(m.session.text, external);
  m.session.undo();
  assert.equal(m.session.text, draft);
  await m.session.flush();
  assert.equal(m.read(), draft);
});

test("写盘期间继续编辑，自己的 modify 重读不会撤回新草稿", async () => {
  let disk = base;
  let resume!: () => void;
  const entered = new Promise<void>((resolve) => {
    resume = resolve;
  });
  let first = true;
  const session = new DocumentSession(base, {
    process: async (update) => {
      disk = update(disk);
      if (first) {
        first = false;
        session.submitText(session.text.replace("Two", "Newer"));
        await entered;
      }
      return disk;
    },
  });
  session.submitText(base.replace("One", "Saved"));
  const saving = session.flush();
  const refreshing = session.refresh(async () => disk);
  resume();
  await saving;
  await refreshing;
  assert.equal(session.text, base.replace("One", "Saved").replace("Two", "Newer"));
  assert.equal(disk, session.text);
  assert.equal(session.dirty, false);
});

test("保存失败可重试，串行队列不被失败阻断", async () => {
  let fail = true;
  let disk = base;
  const session = new DocumentSession(base, {
    process: async (update) => {
      if (fail) {
        fail = false;
        throw new Error("write failed");
      }
      return (disk = update(disk));
    },
  });
  session.submitText(base.replace("One", "Changed"));
  await assert.rejects(session.flush(), /write failed/);
  assert(session.dirty);
  await session.flush();
  assert.equal(disk, session.text);
});

test("插入 H1 或子节点后，不抢走后续节点的会话身份", () => {
  const { session } = memory();
  const before = documentRoots(session.document)[0];
  const oldIds = before.children.map((node) => node.data.uid);
  session.submitText(base.replace("## One", "## Added\n\n## One"));
  const after = documentRoots(session.document)[0];
  assert.deepEqual(
    after.children.slice(1).map((node) => node.data.uid),
    oldIds,
  );
  assert(!oldIds.includes(after.children[0].data.uid));
});
