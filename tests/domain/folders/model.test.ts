import test from "node:test";
import assert from "node:assert/strict";
import { moveDestination, renamedPath } from "@/src/domain/folders";
test("目录重命名只更新完整路径及其后代", () => {
  assert.equal(renamedPath("a/x.md", "a", "b"), "b/x.md");
  assert.equal(renamedPath("ab/x.md", "a", "b"), "ab/x.md");
});
test("移动不覆盖文件，不能将目录移动到其后代", () => {
  assert.equal(
    moveDestination("a/x.md", "b", () => false),
    "b/x.md",
  );
  assert.equal(
    moveDestination("a/x.md", "/", () => false),
    "x.md",
  );
  assert.throws(() => moveDestination("a", "a/b", () => false));
  assert.throws(() => moveDestination("a/x.md", "b", () => true));
});
