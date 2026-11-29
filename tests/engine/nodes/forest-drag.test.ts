import test from "node:test";
import assert from "node:assert/strict";
import { isOnlyTreeRoot } from "@/src/engine/nodes";
test("单个根节点拖动画布，转换为虚拟容器后仍按单树处理", async () => {
  const { parseMarkdown } = await import("@/src/markdown");
  const { ensureForest } = await import("@/src/engine/nodes");
  const doc = parseMarkdown("# Root\n\n## Child\n", {});
  const root = doc.root;
  assert.equal(isOnlyTreeRoot(root, doc), true);
  assert.equal(isOnlyTreeRoot(root.children[0], doc), false);
  ensureForest(doc);
  assert.equal(isOnlyTreeRoot(root, doc), true);
});

test("多根节点拖动各自的树，折叠或聚焦不把文档变成单树", async () => {
  const { parseMarkdown } = await import("@/src/markdown");
  const { sceneRoots } = await import("@/src/engine/nodes");
  const doc = parseMarkdown("# One\n\n## Child\n\n# Two\n", {});
  for (const root of sceneRoots(doc)) {
    root.folded = true;
    assert.equal(isOnlyTreeRoot(root, doc), false);
  }
});
