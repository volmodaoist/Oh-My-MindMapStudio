import { walkMap, visibleChildren, visibleTopics, type MindNode } from "./canvas-model";
/** Reconcile view state by session identity rather than mutable sibling positions. */
export function reconcileSelection(
  root: MindNode,
  ids: Iterable<string>,
  primaryId?: string,
  focusId?: string,
): { selected: Set<MindNode>; primary: MindNode | null; focus: MindNode | null } {
  const wanted = new Set(ids);
  const selected = new Set<MindNode>();
  let primary: MindNode | null = null;
  let focus: MindNode | null = null;
  walkMap(root, (node) => {
    if (wanted.has(node.id) && !node.virtual) {
      selected.add(node);
    }
    if (node.id === primaryId && wanted.has(node.id) && !node.virtual) {
      primary = node;
    }
    if (node.id === focusId && node !== root && !node.virtual) {
      focus = node;
    }
  });
  return { selected, primary, focus };
}

/**
 * 查询选中子树当前可见的节点及其最外层归属；不修改折叠状态。
 * 缓存祖先查找并迭代遍历，重叠子树只访问一次，深树不依赖调用栈。
 */
export function visibleSubtreeOrigins(
  nodes: readonly MindNode[],
  includeRoots = true,
): Map<string, string> {
  const selected = new Set(nodes.filter((node) => !node.virtual));
  const covered = new Map<MindNode, boolean>();
  const roots = [...selected].filter((node) => {
    const path: MindNode[] = [];
    let parent = node.topicOf ?? node.parent;
    while (parent && !selected.has(parent) && !covered.has(parent)) {
      path.push(parent);
      parent = parent.topicOf ?? parent.parent;
    }
    const inside = !!parent && (selected.has(parent) || !!covered.get(parent));
    for (const ancestor of path) {
      covered.set(ancestor, inside);
    }
    return !inside;
  });
  const origins = new Map<string, string>();
  for (const root of roots) {
    const pending = [root];
    while (pending.length) {
      const node = pending.pop()!;
      if (origins.has(node.id)) {
        continue;
      }
      if (includeRoots || node !== root) {
        origins.set(node.id, root.id);
      }
      pending.push(...visibleChildren(node), ...visibleTopics(node));
    }
  }
  return origins;
}
