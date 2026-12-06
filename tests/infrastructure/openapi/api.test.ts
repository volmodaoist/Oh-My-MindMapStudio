import test from "node:test";
import assert from "node:assert/strict";
import { createMindmapApi, MindmapErrorCode } from "@/src/infrastructure/openapi";
import { RendererRegistry } from "@/src/infrastructure/openapi/renderers";
import type { DocumentBackend, DocumentSnapshot } from "@/src/infrastructure/openapi/documents";
import { parseDocument } from "@/src/domain/markdown";

function fixture() {
  const value: DocumentSnapshot = {
    path: "a.md",
    markdown: "# A\n",
    document: parseDocument("# A\n", {}),
    readOnly: false,
  };
  let listener: ((snapshot: DocumentSnapshot) => void) | undefined;
  let released = 0;
  const backend: DocumentBackend = {
    open: async () => undefined,
    read: async () => value,
    updateMarkdown: async (_path, markdown) => ({ ...value, markdown }),
    updateDocument: async (_path, document) => {
      document.blocks.length = 0;
      return value;
    },
    subscribe: async (_path, next) => {
      listener = next;
      return () => released++;
    },
  };
  const registry = new RendererRegistry();
  const { api, dispose } = createMindmapApi(backend, registry);
  return { api, dispose, backend, value, emit: () => listener?.(value), released: () => released };
}

test("API 读取和提交隔离调用方与权威文档的对象引用", async () => {
  const f = fixture();
  assert.equal(f.api.errorCodes.Conflict, MindmapErrorCode.Conflict);
  const snapshot = await f.api.read("a.md");
  snapshot.document.blocks.length = 0;
  assert.equal(f.value.document.blocks.length, 1);
  await f.api.updateDocument("a.md", f.value.document, f.value.markdown);
  assert.equal(f.value.document.blocks.length, 1);
  f.dispose();
});

test("各订阅得到独立快照，注销幂等，卸载取消剩余订阅", async () => {
  const f = fixture();
  let calls = 0;
  const stop = await f.api.subscribe("a.md", (snapshot) => {
    calls++;
    snapshot.document.blocks.length = 0;
  });
  f.emit();
  assert.equal(f.value.document.blocks.length, 1);
  stop();
  stop();
  assert.equal(f.released(), 1);
  f.dispose();
  f.emit();
  assert.equal(calls, 1);
  await assert.rejects(f.api.read("a.md"), { code: MindmapErrorCode.Disposed });
});

test("异步建立订阅期间卸载，迟到订阅立即释放", async () => {
  const f = fixture();
  let complete!: (cleanup: () => void) => void;
  f.backend.subscribe = () =>
    new Promise((resolve) => {
      complete = resolve;
    });
  const pending = f.api.subscribe("a.md", () => undefined);
  f.dispose();
  let disposed = 0;
  complete(() => disposed++);
  await assert.rejects(pending, { code: MindmapErrorCode.Disposed });
  assert.equal(disposed, 1);
});

test("卸载阻止迟到读取返回快照，拒绝后续渲染注册", async () => {
  const f = fixture();
  let complete!: (snapshot: DocumentSnapshot) => void;
  f.backend.read = () =>
    new Promise((resolve) => {
      complete = resolve;
    });
  const pending = f.api.read("a.md");
  f.dispose();
  complete(f.value);
  await assert.rejects(pending, { code: MindmapErrorCode.Disposed });
  assert.throws(
    () => f.api.registerRenderer({ id: "a", languages: ["a"], mount: () => ({ dispose() {} }) }),
    { code: MindmapErrorCode.Disposed },
  );
});

test("公开文档枚举冻结且保持 Markdown 的字符串值", () => {
  const f = fixture();
  assert(Object.isFrozen(f.api.enums));
  for (const values of Object.values(f.api.enums)) {
    assert(Object.isFrozen(values));
  }
  assert.equal(f.api.enums.NodeKind.Heading, "heading");
  assert.equal(f.api.enums.BranchSide.Left, "left");
  assert.equal(f.api.enums.DocumentBlockKind.Tree, "tree");
  f.dispose();
});
