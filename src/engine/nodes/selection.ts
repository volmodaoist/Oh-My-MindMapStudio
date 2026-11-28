import { walkMap, type MindNode } from "./canvas-model";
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
