import test from "node:test";
import assert from "node:assert/strict";
import { createNode, visibleSubtreeOrigins } from "@/src/domain/mindmap/nodes";

test("重叠子树归最外层目标，折叠分支的后代不进入视觉集合", () => {
  const root = createNode({ parent: null });
  const branch = createNode({ parent: root });
  const folded = createNode({ parent: root, folded: true });
  const leaf = createNode({ parent: branch });
  const hidden = createNode({ parent: folded });
  root.children = [branch, folded];
  branch.children = [leaf];
  folded.children = [hidden];
  const origins = visibleSubtreeOrigins([leaf, branch, root], false);
  assert(!origins.has(root.id));
  assert.equal(origins.get(branch.id), root.id);
  assert.equal(origins.get(leaf.id), root.id);
  assert.equal(origins.get(folded.id), root.id);
  assert(!origins.has(hidden.id));
  assert.equal(root.folded, false);
  assert.equal(folded.folded, true);
});

test("5000 层树使用迭代查询，虚拟容器不成为视觉目标", () => {
  const root = createNode({ parent: null });
  let leaf = root;
  for (let i = 0; i < 5000; i++) {
    const child = createNode({ parent: leaf });
    leaf.children.push(child);
    leaf = child;
  }
  const origins = visibleSubtreeOrigins([leaf, root]);
  assert.equal(origins.size, 5001);
  assert.equal(origins.get(leaf.id), root.id);
  const virtual = createNode({ parent: null, virtual: true });
  assert.equal(visibleSubtreeOrigins([virtual]).size, 0);
});
