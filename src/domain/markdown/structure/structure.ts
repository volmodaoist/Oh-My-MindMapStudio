import {
  fileChildren,
  type DocStyle,
  type MindDoc,
  type MindNode,
  NodeKind,
} from "@/src/domain/mindmap/nodes";
/** 让树里每个节点的 kind/level 与其位置一致：标题不能深过 6 级，标题下的列表保持列表 */
export function normalizeKinds(doc: MindDoc): void {
  const fix = (node: MindNode, parentLevel: number, parentIsHeading: boolean) => {
    if (node.kind === NodeKind.Heading) {
      if (!parentIsHeading || parentLevel >= 6) {
        node.kind = NodeKind.List;
      } else {
        node.level = parentLevel + 1;
      }
    }
    for (const c of fileChildren(node)) {
      fix(c, node.level, node.kind === NodeKind.Heading);
    }
  };
  const rootLevel = doc.rootFromHeading ? 1 : doc.root.level;
  doc.root.level = rootLevel;
  for (const c of fileChildren(doc.root)) {
    fix(c, rootLevel, true);
  }
}

/** 把某个节点的整层兄弟统一改成标题或列表；返回是否可行 */
export function convertLevelKind(node: MindNode, kind: NodeKind, style: DocStyle): boolean {
  const parent = node.parent;
  if (!parent) {
    return false;
  }
  if (kind === NodeKind.Heading) {
    if (parent.kind !== NodeKind.Heading || parent.level + 1 > 6) {
      return false;
    }
    for (const c of parent.children) {
      c.kind = NodeKind.Heading;
      c.level = parent.level + 1;
    }
  } else {
    for (const c of parent.children) {
      c.kind = NodeKind.List;
    }
  }
  void style;
  return true;
}
