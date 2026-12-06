import type { Position } from "@/src/domain/document";
import type { HitSegment } from "@/src/domain/mindmap/geometry";

/** 沿实际轨迹直线裁出两半；输出是节点矩形内的局部像素坐标。 */
export function nodeSlices(
  rect: { x: number; y: number; w: number; h: number },
  segment?: HitSegment,
): { polygons: Position[][]; normal: Position } {
  let from = segment
    ? { x: segment.from.x - rect.x, y: segment.from.y - rect.y }
    : { x: 0, y: rect.h / 2 };
  let to = segment
    ? { x: segment.to.x - rect.x, y: segment.to.y - rect.y }
    : { x: rect.w, y: rect.h / 2 };
  if (from.x === to.x && from.y === to.y) {
    from = { x: 0, y: rect.h / 2 };
    to = { x: rect.w, y: rect.h / 2 };
  }
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const corners = [
    { x: 0, y: 0 },
    { x: rect.w, y: 0 },
    { x: rect.w, y: rect.h },
    { x: 0, y: rect.h },
  ];
  const signed = (point: Position) => dx * (point.y - from.y) - dy * (point.x - from.x);
  const polygons = [1, -1].map((side) => {
    const result: Position[] = [];
    for (let i = 0; i < corners.length; i++) {
      const current = corners[i];
      const previous = corners[(i + corners.length - 1) % corners.length];
      const a = signed(previous) * side;
      const b = signed(current) * side;
      // 裁剪矩形边与切线的交点；两半共享边界，不留白缝也不丢失内容。
      if (a >= 0 !== b >= 0) {
        const t = a / (a - b);
        result.push({
          x: previous.x + (current.x - previous.x) * t,
          y: previous.y + (current.y - previous.y) * t,
        });
      }
      if (b >= 0) {
        result.push(current);
      }
    }
    return result;
  });
  return { polygons, normal: { x: -dy / length, y: dx / length } };
}
