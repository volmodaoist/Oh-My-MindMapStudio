import test from "node:test";
import assert from "node:assert/strict";
import { HoldCreation, Direction, DEFAULT_CREATION_KEYS } from "@/src/shared/input";
const event = (key: string, repeat = false) => ({
  key,
  repeat,
  isComposing: false,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
});
test("长按达到阈值后双击才触发，自动重复不创建节点", () => {
  const hold = new HoldCreation();
  hold.begin("n1", 10, 20, 0);
  assert(!hold.press(event("w"), 400, DEFAULT_CREATION_KEYS).consumed);
  assert(hold.press(event("w"), 500, DEFAULT_CREATION_KEYS).consumed);
  assert(!hold.press(event("w", true), 510, DEFAULT_CREATION_KEYS).direction);
  assert.equal(hold.press(event("w"), 650, DEFAULT_CREATION_KEYS).direction, Direction.Up);
});
test("移动、松开、过时双击和输入法不会创建，支持录制的新方向键", () => {
  const hold = new HoldCreation();
  hold.begin("n1", 0, 0, 0);
  hold.press(event("w"), 500, DEFAULT_CREATION_KEYS);
  assert(!hold.press(event("w"), 900, DEFAULT_CREATION_KEYS).direction);
  hold.move(3, 0);
  assert(!hold.press(event("w"), 950, DEFAULT_CREATION_KEYS).consumed);
  hold.begin("n1", 0, 0, 0);
  const keys = { ...DEFAULT_CREATION_KEYS, [Direction.Up]: "i" };
  hold.press(event("i"), 500, keys);
  assert.equal(hold.press(event("i"), 600, keys).direction, Direction.Up);
  hold.cancel();
  assert(!hold.press(event("i"), 700, keys).consumed);
});
