import { allChildren, topicsOf, type MindNode } from "./canvas-model";

/** 叶子以直接父节点为折叠目标；真实分支即使已折叠仍以自身为目标。 */
export function foldTarget(node: MindNode): MindNode | null {
  if (node.virtual) {
    return null;
  }
  const branch = allChildren(node).length > 0 || topicsOf(node).length > 0;
  const target = branch ? node : node.parent;
  return target && !target.virtual ? target : null;
}

/**
 * 命中展开节点时折叠整棵子树；命中折叠节点时只展开它自身。
 * 先快照命中状态，再合并需要折叠的子树，避免父子同时命中时取反两次。
 * 每个后代至多访问一次，成本取决于命中数量与实际折叠的节点数量。
 */
export function toggleSubtreeFolds(nodes: readonly MindNode[]): void {
  const hits = new Map(nodes.filter((node) => !node.virtual).map((node) => [node, node.folded]));
  const covered = new Set<MindNode>();
  for (const [node, folded] of hits) {
    if (folded) {
      continue;
    }
    const pending = [node];
    while (pending.length) {
      const current = pending.pop()!;
      if (covered.has(current)) {
        continue;
      }
      covered.add(current);
      current.folded = true;
      pending.push(...allChildren(current), ...topicsOf(current));
    }
  }
  for (const [node, folded] of hits) {
    // 已被命中祖先折叠的后代保持收起；其它折叠节点只打开自身。
    if (folded && !covered.has(node)) {
      node.folded = false;
    }
  }
}
