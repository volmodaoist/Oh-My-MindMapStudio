import type { MindNode } from "@/src/domain/mindmap/nodes";
import type { LayoutResult } from "./layout";
/** Translate an independently laid out tree, including its spines, labels and notes. */
function translated(scene: LayoutResult, dx: number, dy: number): LayoutResult {
  const rect = <T extends { x: number; y: number }>(r: T): T => ({
    ...r,
    x: r.x + dx,
    y: r.y + dy,
  });
  const segment = <T extends { x1: number; y1: number; x2: number; y2: number }>(r: T): T => ({
    ...r,
    x1: r.x1 + dx,
    y1: r.y1 + dy,
    x2: r.x2 + dx,
    y2: r.y2 + dy,
  });
  const spine = (s: NonNullable<LayoutResult["spine"]>): NonNullable<LayoutResult["spine"]> => ({
    ...s,
    segs: new Map([...s.segs].map(([id, r]) => [id, segment(r)])),
    end: s.end && segment(s.end),
  });
  return {
    ...scene,
    placed: new Map(
      [...scene.placed].map(([id, p]) => [
        id,
        { ...rect(p), ...(p.bone ? { bone: segment(p.bone) } : {}) },
      ]),
    ),
    bounds: rect(scene.bounds),
    boxes: scene.boxes.map(rect),
    callouts: scene.callouts.map(rect),
    notes: scene.notes.map(rect),
    summaries: scene.summaries.map((s) => ({
      ...s,
      brace: rect(s.brace),
      label: s.label && rect(s.label),
    })),
    spine: scene.spine && spine(scene.spine),
    spines: scene.spines?.map(spine),
  };
}
/** Explicit pos is stable across devices. Unpositioned trees stack in source order without overlap. */
export function layoutForest(
  roots: MindNode[],
  layout: (root: MindNode) => LayoutResult,
): LayoutResult {
  const result: LayoutResult = {
    placed: new Map(),
    boxes: [],
    summaries: [],
    callouts: [],
    notes: [],
    bounds: { x: 0, y: 0, w: 0, h: 0 },
    floating: new Set(roots),
  };
  let cursor = 0;
  let first = true;
  for (const root of roots) {
    const sub = layout(root);
    const dx = root.float?.x ?? 0;
    const dy = root.float?.y ?? (first ? 0 : cursor - sub.bounds.y);
    const moved = translated(sub, dx, dy);
    for (const [id, p] of moved.placed) {
      result.placed.set(id, p);
    }
    result.boxes.push(...moved.boxes);
    result.summaries.push(...moved.summaries);
    result.callouts.push(...moved.callouts);
    result.notes.push(...moved.notes);
    for (const node of moved.floating ?? []) {
      result.floating!.add(node);
    }
    result.spines ??= [];
    if (moved.spine) {
      result.spines.push(moved.spine);
    }
    result.spines.push(...(moved.spines ?? []));
    const b = moved.bounds;
    const a = result.bounds;
    const x = first ? b.x : Math.min(a.x, b.x);
    const y = first ? b.y : Math.min(a.y, b.y);
    result.bounds = {
      x,
      y,
      w: (first ? b.x + b.w : Math.max(a.x + a.w, b.x + b.w)) - x,
      h: (first ? b.y + b.h : Math.max(a.y + a.h, b.y + b.h)) - y,
    };
    cursor = Math.max(cursor, b.y + b.h + 120);
    first = false;
  }
  return result;
}
