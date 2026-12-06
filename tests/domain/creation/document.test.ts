import test from "node:test";
import assert from "node:assert/strict";
import { isMindmapPath, newMindmapContent, newMindmapPath } from "@/src/domain/creation";
import { parseDocument, serializeDocument } from "@/src/domain/markdown";
import { documentRoots } from "@/src/domain/document";

test("直接创建特殊后缀文件，碰撞时改文件名建议，默认没有子节点", () => {
  const plan = newMindmapPath("Notes", "Untitled", (path) =>
    ["Notes/Untitled.mindmap.md", "Notes/Untitled 1.mindmap.md"].includes(path),
  );
  assert.deepEqual(plan, { path: "Notes/Untitled 2.mindmap.md", title: "Untitled 2" });
  const text = newMindmapContent(plan.title);
  const doc = parseDocument(text);
  assert.equal(documentRoots(doc).length, 1);
  assert.equal(documentRoots(doc)[0].children.length, 0);
  documentRoots(doc)[0].data.text = "Different / title?";
  assert(serializeDocument(doc).includes("# Different / title?"));
  assert.equal(plan.path, "Notes/Untitled 2.mindmap.md");
});
test("普通 Markdown 即使有属性也不靠文件名以外的状态默认跳转", () => {
  assert(isMindmapPath("Notes/A.mindmap.md"));
  assert(!isMindmapPath("Notes/A.md"));
  assert.deepEqual(
    newMindmapPath("/", "Empty", () => false),
    { path: "Empty.mindmap.md", title: "Empty" },
  );
});
