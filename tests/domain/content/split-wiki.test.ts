import test from "node:test";
import assert from "node:assert/strict";
import { splitMixedWikiLinks } from "@/src/domain/content";
test("混排链接保留父文字和完整子链接，纯链接与代码不拆", () => {
  assert.deepEqual(splitMixedWikiLinks("学习 [[React.md|React]] 与 [[Vue]]"), {
    text: "学习React与Vue",
    links: ["[[React.md|React]]", "[[Vue]]"],
  });
  for (const source of [
    "[[React]]",
    "![[Canvas.canvas]]",
    "`[[Code]]`",
    "$$[[Math]]$$",
    "\\[[escaped]]",
    "图片 ![[Pic.png]]",
    "[^x]: [[Note]]",
  ]) {
    assert.equal(splitMixedWikiLinks(source), null, source);
  }
  assert.equal(splitMixedWikiLinks("**学习 [[React]]**")?.text, "**学习React**");
  assert.equal(splitMixedWikiLinks("![[Pic.png]] [[Note]]")?.text, "![[Pic.png]] Note");
});
