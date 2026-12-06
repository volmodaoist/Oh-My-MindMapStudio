import test from "node:test";
import assert from "node:assert/strict";
import { changeContentBlock } from "@/src/infrastructure/rendering/edits";
import { ContentKind } from "@/src/infrastructure/rendering/parts";
import type { ContentTarget } from "@/src/infrastructure/rendering/model";
import { MindmapErrorCode } from "@/src/infrastructure/openapi";

function fixture(markdown: string) {
  let current = markdown;
  let readOnly = false;
  const target: ContentTarget = {
    id: "node",
    read: () => current,
    change: async (expected, next) => {
      assert.equal(current, expected);
      current = next;
    },
    readOnly: () => readOnly,
    changed() {},
  };
  return {
    target,
    read: () => current,
    lock: () => {
      readOnly = true;
    },
  };
}
const part = { kind: ContentKind.Extension, language: "chart", blockIndex: 0, source: "A\n" };

test("扩展修改保留周围正文并扩展围栏；null 只删除目标代码块", async () => {
  const f = fixture("Before\n```chart\nA\n```\nAfter\n");
  const signal = new AbortController().signal;
  await changeContentBlock(f.target, part, signal, "A\n", "```\nB\n");
  assert.equal(f.read(), "Before\n````chart\n```\nB\n````\nAfter\n");
  await changeContentBlock(f.target, part, signal, "```\nB\n", null);
  assert.equal(f.read(), "Before\nAfter\n");
});

test("位置变化可寻找唯一同语言基线，重复匹配和改语言都拒绝", async () => {
  const signal = new AbortController().signal;
  const f = fixture("```sh\nA\n```\n```chart\nA\n```\n");
  await changeContentBlock(f.target, part, signal, "A\n", "B\n");
  assert(f.read().includes("```sh\nA\n```"));
  const duplicate = fixture("```sh\nx\n```\n```chart\nA\n```\n```chart\nA\n```\n");
  await assert.rejects(changeContentBlock(duplicate.target, part, signal, "A\n", "B\n"), {
    code: MindmapErrorCode.Conflict,
  });
  const changed = fixture("```sh\nA\n```\n");
  await assert.rejects(changeContentBlock(changed.target, part, signal, "A\n", "B\n"), {
    code: MindmapErrorCode.Conflict,
  });
});

test("当前锁定和已取消的旧组件不能保存", async () => {
  const f = fixture("```chart\nA\n```\n");
  const controller = new AbortController();
  f.lock();
  await assert.rejects(changeContentBlock(f.target, part, controller.signal, "A\n", "B\n"), {
    code: MindmapErrorCode.ReadOnly,
  });
  controller.abort();
  await assert.rejects(changeContentBlock(f.target, part, controller.signal, "A\n", "B\n"), {
    code: MindmapErrorCode.Disposed,
  });
  assert.equal(f.read(), "```chart\nA\n```\n");
});
