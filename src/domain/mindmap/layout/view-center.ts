/** 打开导图时的视口定位策略。 */
export enum OpenView {
  Fit = "fit",
  Center = "center",
}

import { sceneRoots, type MindDoc, type MindNode } from "@/src/domain/mindmap/nodes";
import type { LayoutResult } from "./layout";
import type { Position } from "@/src/domain/document";

/** 返回实际布局中的 H1 中心；选中分支取所属 H1，否则每棵可见树等权平均。 */
export function centerTarget(
  doc: MindDoc,
  placed: LayoutResult["placed"],
  selected: MindNode | null,
): Position | null {
  const roots = sceneRoots(doc);
  let root = selected;
  while (root?.parent && !root.parent.virtual) {
    root = root.parent;
  }
  const selectedRoot = root && roots.includes(root) ? placed.get(root.id) : undefined;
  if (selectedRoot) {
    return { x: selectedRoot.x + selectedRoot.w / 2, y: selectedRoot.y + selectedRoot.h / 2 };
  }
  let x = 0;
  let y = 0;
  let count = 0;
  for (const node of roots) {
    const rect = placed.get(node.id);
    if (rect) {
      x += rect.x + rect.w / 2;
      y += rect.y + rect.h / 2;
      count++;
    }
  }
  return count ? { x: x / count, y: y / count } : null;
}
