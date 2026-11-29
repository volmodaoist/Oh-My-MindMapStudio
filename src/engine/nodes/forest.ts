import { NodeKind } from "@/src/domain/document";
import { allChildren, createNode, walkMap, type MindDoc, type MindNode } from "./canvas-model";
/** A virtual container is a runtime traversal aid. It is never rendered or serialized as a Markdown node. */
export function isTreeRoot(node: MindNode): boolean {
  return !node.virtual && (!node.parent || !!node.parent.virtual);
}
export function sceneRoots(doc: MindDoc): MindNode[] {
  return doc.root.virtual ? allChildren(doc.root) : [doc.root];
}
export function sceneDepth(node: MindNode, base: MindNode): number {
  return node.depth - base.depth - (base.virtual ? 1 : 0);
}
/** Convert a single-tree projection into a forest before adding, moving or deleting roots. */
export function ensureForest(doc: MindDoc): MindNode {
  if (doc.root.virtual) {
    return doc.root;
  }
  const previous = doc.root;
  const container = createNode({ parent: null, kind: NodeKind.Heading, level: 0, virtual: true });
  container.children = [previous];
  previous.parent = container;
  walkMap(previous, (node) => {
    node.depth = node.parent ? node.parent.depth + 1 : 0;
  });
  doc.root = container;
  doc.rootFromHeading = false;
  return container;
}
export function addTree(doc: MindDoc, text = "", near?: MindNode, after = true): MindNode {
  const container = ensureForest(doc);
  const node = createNode({ parent: container, text, kind: NodeKind.Heading, level: 1 });
  const index = near ? container.children.indexOf(near) : -1;
  container.children.splice(
    index < 0 ? container.children.length : index + (after ? 1 : 0),
    0,
    node,
  );
  return node;
}

/** 按文档中的实际根树数量判断，虚拟容器或聚焦视图不改变单树拖拽语义。 */
export function isOnlyTreeRoot(node: MindNode, doc: MindDoc): boolean {
  const roots = sceneRoots(doc);
  return roots.length === 1 && roots[0] === node;
}
