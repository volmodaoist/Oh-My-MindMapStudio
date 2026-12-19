import { ToolbarPosition, snapToolbarPosition } from "@/src/view/components/toolbar/position";
import assert from "node:assert/strict";
import test from "node:test";

const bounds = { left: 0, top: 0, right: 1000, bottom: 700 };

test("工具栏拖动吸附：靠近哪条边就贴到哪条边", () => {
  assert.equal(
    snapToolbarPosition({ left: 380, top: 8, right: 780, bottom: 48 }, bounds),
    ToolbarPosition.Top,
  );
  assert.equal(
    snapToolbarPosition({ left: 380, top: 650, right: 780, bottom: 690 }, bounds),
    ToolbarPosition.Bottom,
  );
  assert.equal(
    snapToolbarPosition({ left: 6, top: 300, right: 46, bottom: 520 }, bounds),
    ToolbarPosition.Left,
  );
  assert.equal(
    snapToolbarPosition({ left: 950, top: 300, right: 990, bottom: 520 }, bounds),
    ToolbarPosition.Right,
  );
});

test("工具栏拖到角落时按离得更近的边吸附", () => {
  assert.equal(
    snapToolbarPosition({ left: 5, top: 40, right: 405, bottom: 80 }, bounds),
    ToolbarPosition.Left,
  );
  assert.equal(
    snapToolbarPosition({ left: 5, top: 5, right: 405, bottom: 45 }, bounds),
    ToolbarPosition.Top,
  );
  assert.equal(
    snapToolbarPosition({ left: 595, top: 660, right: 995, bottom: 700 }, bounds),
    ToolbarPosition.Bottom,
  );
});
