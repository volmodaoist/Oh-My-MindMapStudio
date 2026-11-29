import test from "node:test";
import assert from "node:assert/strict";
import { bladePath } from "@/src/features/canvas/stroke-path";

test("静止与零宽度不留下光点，两个采样即可形成闭合刀光", () => {
  assert.equal(bladePath([], 4), "");
  assert.equal(bladePath([{ x: 10, y: 20 }], 4), "");
  assert.equal(
    bladePath(
      [
        { x: 10, y: 20 },
        { x: 10, y: 20 },
      ],
      4,
    ),
    "",
  );
  assert.equal(
    bladePath(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      0,
    ),
    "",
  );
  const path = bladePath(
    [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
    4,
  );
  assert.ok(path.startsWith("M0,0"));
  assert.ok(path.endsWith(" Z"));
  assert.ok(path.includes("Q"));
});

test("重复采样与回头划动保持有限几何，刀光不越出采样附近", () => {
  const samples = [
    { x: 10, y: 20 },
    { x: 100, y: 80 },
    { x: 100, y: 80 },
    { x: 10, y: 20 },
  ];
  const path = bladePath(samples, 4.5);
  assert.equal(/NaN|Infinity/.test(path), false);
  const values = path.match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi)!.map(Number);
  for (let i = 0; i < values.length; i += 2) {
    assert.ok(values[i] >= 5.5 && values[i] <= 104.5);
    assert.ok(values[i + 1] >= 15.5 && values[i + 1] <= 84.5);
  }
});

test("只绘制近期有界样本，尾迹与节点数无关", () => {
  const samples = Array.from({ length: 200 }, (_, x) => ({ x, y: 0 }));
  assert.equal(bladePath(samples, 4), bladePath(samples.slice(-64), 4));
});
