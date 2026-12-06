import test from "node:test";
import assert from "node:assert/strict";
import { textChange } from "@/src/shared/content";

test("同步只替换变化区域，保留编辑器其余正文与 UTF-16 字符", () => {
  for (const [before, after] of [
    ["# A\n\n## B\n", "# A\n\n## Changed\n"],
    ["Emoji 🐈", "Emoji 🐕"],
    ["", "New"],
    ["Deleted", ""],
  ]) {
    const change = textChange(before, after)!;
    assert.equal(before.slice(0, change.from) + change.insert + before.slice(change.to), after);
  }
  assert.equal(textChange("same", "same"), null);
});
