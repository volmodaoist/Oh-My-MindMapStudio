import test from "node:test";
import assert from "node:assert/strict";
import { parseDocument, serializeDocument } from "@/src/domain/markdown";
import { documentRoots } from "@/src/domain/document";
import { writeNodeAttributes } from "@/src/domain/markdown/syntax";

test("多树的标题/列表正文与 JSON 批注分别解析，打开保持原文", () => {
  const note = 'Review "React", 100%%\n[[Link|Alias]]';
  const directive = writeNodeAttributes({ note });
  const source = `# React ${directive}\n\n\`\`\`\`tab\ntab: A\n\`\`\`shell\necho ok\n\`\`\`\n\`\`\`\`\n\n# Vue\n\n- Topic ${directive}\n\n  List body\n`;
  const doc = parseDocument(source);
  const roots = documentRoots(doc);
  assert.equal(roots[0].data.attrs.note, note);
  assert(roots[0].data.source.body?.includes("````tab"));
  assert.equal(roots[1].children[0].data.attrs.note, note);
  assert.equal(roots[1].children[0].data.source.body, "List body");
  assert.equal(serializeDocument(doc), source);
});

test("批注编辑只写指令，正文编辑只改正文，删除彼此独立", () => {
  const source = '# R %%note:"Initial"%%\n\nBody\n';
  const doc = parseDocument(source);
  const node = documentRoots(doc)[0];
  node.data.attrs.note = "Updated\n**annotation**";
  const next = serializeDocument(doc);
  assert(next.includes('%%note:"Updated\\n**annotation**"%%'));
  assert.equal(documentRoots(parseDocument(next))[0].data.source.body, "Body");
  node.data.source.body = "New body";
  const edited = serializeDocument(doc);
  const parsed = documentRoots(parseDocument(edited))[0];
  assert.equal(parsed.data.source.body, "New body");
  assert.equal(parsed.data.attrs.note, node.data.attrs.note);
  delete node.data.attrs.note;
  const deleted = serializeDocument(doc);
  assert(!deleted.includes("%%note:"));
  assert(deleted.includes("New body"));
});

test("空批注与非法 JSON 不清空正文，围栏内伪指令仍是代码", () => {
  const source =
    '# R %%note:""%%\n\n```text\n%%note:"Code only"%%\n```\n\n# Second %%note:"unterminated%%\n\nKeep\n';
  const doc = parseDocument(source);
  const roots = documentRoots(doc);
  assert.equal(roots[0].data.attrs.note, undefined);
  assert(roots[0].data.source.body?.includes('%%note:"Code only"%%'));
  assert.equal(roots[1].data.attrs.note, undefined);
  assert.equal(roots[1].data.source.body, "Keep");
  assert.equal(serializeDocument(doc), source);
});
