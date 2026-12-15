import test from "node:test";
import assert from "node:assert/strict";
import { fitMiniMap, miniMapViewport, worldFromMiniMap } from "@/src/view/components/minimap";

test("高宽差距很大的多树仍完整放进缩略图，缩放统一", () => {
  for (const bounds of [
    { x: -1000, y: -500, w: 5000, h: 100 },
    { x: 0, y: -2000, w: 100, h: 10000 },
  ]) {
    const t = fitMiniMap(bounds, 220, 140);
    assert(bounds.x * t.scale + t.x >= 9.999);
    assert(bounds.y * t.scale + t.y >= 9.999);
    assert((bounds.x + bounds.w) * t.scale + t.x <= 210.001);
    assert((bounds.y + bounds.h) * t.scale + t.y <= 130.001);
    const world = worldFromMiniMap(bounds.x * t.scale + t.x, bounds.y * t.scale + t.y, t);
    assert(Math.abs(world.x - bounds.x) < 1e-7);
    assert(Math.abs(world.y - bounds.y) < 1e-7);
  }
});
test("视口超过整个导图也不溢出缩略图外框", () => {
  const t = fitMiniMap({ x: -50, y: -20, w: 100, h: 40 }, 220, 140);
  assert.deepEqual(miniMapViewport({ tx: 500, ty: 500, k: 1, cw: 1000, ch: 1000 }, t, 220, 140), {
    x: 0,
    y: 0,
    w: 220,
    h: 140,
  });
});
