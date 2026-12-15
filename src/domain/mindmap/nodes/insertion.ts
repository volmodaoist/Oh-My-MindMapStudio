import { Direction } from "@/src/shared/input";
import { BranchSide } from "@/src/domain/document";
import { addChild, addSibling, insertParents, type MindDoc, type MindNode } from "./canvas-model";
import { addTree, isTreeRoot } from "./forest";

/** 创建意图与键位分开；布局方向只影响向内/向外及可见兄弟顺序。 */
export enum NodeInsertion {
  Above = "above",
  Below = "below",
  Child = "child",
  Parent = "parent",
}
/** 将屏幕方向映射为创建意图；左侧分支的父子方向与右侧相反。 */
export function insertionForDirection(direction: Direction, side: BranchSide): NodeInsertion {
  if (direction === Direction.Up) {
    return NodeInsertion.Above;
  }
  if (direction === Direction.Down) {
    return NodeInsertion.Below;
  }
  const outward = side === BranchSide.Left ? Direction.Left : Direction.Right;
  return direction === outward ? NodeInsertion.Child : NodeInsertion.Parent;
}
/** 在投影树中插入空节点；中心的兄弟是新 H1，不支持的父节点操作返回 null。 */
export function insertRelativeNode(
  doc: MindDoc,
  node: MindNode,
  action: NodeInsertion,
  side: BranchSide,
): MindNode | null {
  if (action === NodeInsertion.Child) {
    // 仅打开目标这一层；已有子树的折叠状态保持不变。
    node.folded = false;
    const created = addChild(node, doc.style);
    if (isTreeRoot(node)) {
      created.side = side === BranchSide.Left ? BranchSide.Left : BranchSide.Right;
    }
    return created;
  }
  if (action === NodeInsertion.Parent) {
    return insertParents([node], doc.style)[0] ?? null;
  }
  const reverse = !!node.parent && isTreeRoot(node.parent) && side === BranchSide.Left;
  const after = (action === NodeInsertion.Below) !== reverse;
  const created = isTreeRoot(node) ? addTree(doc, "", node, after) : addSibling(node, "", after);
  if (created) {
    created.side = node.side;
  }
  return created;
}
