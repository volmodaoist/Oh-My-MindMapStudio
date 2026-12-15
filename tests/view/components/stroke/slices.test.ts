import test from "node:test";
import assert from "node:assert/strict";
import { nodeSlices } from "@/src/view/components/stroke/slices";
import type { Position } from "@/src/domain/document";

function area(points: Position[]): number {
  return (
    Math.abs(
      points.reduce((sum, point, i) => {
        const next = points[(i + 1) % points.length];
        return sum + point.x * next.y - next.x * point.y;
      }, 0),
    ) / 2
  );
}

test("横向、纵向和斜向刀线都产生覆盖完整节点的两半", () => {
  const rect = { x: 100, y: 200, w: 120, h: 60 };
  for (const segment of [
    { from: { x: 80, y: 230 }, to: { x: 240, y: 230 } },
    { from: { x: 160, y: 180 }, to: { x: 160, y: 280 } },
    { from: { x: 100, y: 200 }, to: { x: 220, y: 260 } },
  ]) {
    const { polygons, normal } = nodeSlices(rect, segment);
    assert(polygons.every((polygon) => area(polygon) > 0));
    assert(Math.abs(area(polygons[0]) + area(polygons[1]) - rect.w * rect.h) < 0.001);
    assert(Math.abs(Math.hypot(normal.x, normal.y) - 1) < 0.001);
    assert(
      polygons
        .flat()
        .every((point) => point.x >= 0 && point.x <= rect.w && point.y >= 0 && point.y <= rect.h),
    );
  }
});

test("零长度采样和反向刀线不产生非法裁剪坐标", () => {
  const rect = { x: 0, y: 0, w: 100, h: 40 };
  const point = { x: 10, y: 10 };
  const still = nodeSlices(rect, { from: point, to: point });
  assert.deepEqual(still.polygons.map(area), [2000, 2000]);
  const reversed = nodeSlices(rect, { from: { x: 100, y: 20 }, to: { x: 0, y: 20 } });
  assert.deepEqual(reversed.polygons.map(area), [2000, 2000]);
});
