import { sceneRoots, type MindDoc, type MindNode } from "@/src/engine/nodes";

/** Empty-canvas drag semantics. The primary modifier reverses the configured default; Shift adds selection. */
export function selectionDrag(
  event: {
    button: number;
    pointerType: string;
    shiftKey: boolean;
    metaKey: boolean;
    ctrlKey: boolean;
  },
  selectByDefault: boolean,
): boolean {
  if (event.button !== 0 || event.pointerType !== "mouse") {
    return false;
  }
  return event.shiftKey || selectByDefault !== (event.metaKey || event.ctrlKey);
}

/** 按文档中的实际根树数量判断，虚拟容器或聚焦视图不改变单树拖拽语义。 */
export function rootDragPans(node: MindNode, doc: MindDoc): boolean {
  const roots = sceneRoots(doc);
  return roots.length === 1 && roots[0] === node;
}
