import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseDocument, serializeDocument } from "@/src/domain/markdown";
import { fencedBlocks } from "@/src/domain/markdown/blocks";
import { documentRoots } from "@/src/domain/document";

const skill = readFileSync(".skills/volmotaoist-mindmap/SKILL.md", "utf8");
const blocks = [...skill.matchAll(/^(`{3,})markdown\n([\s\S]*?)^\1$/gm)].map((match) => match[2]);

test("技能元数据使用当前名称，详细语法引用权威契约", () => {
  assert.match(skill, /^---\nname: volmotaoist-mindmap\n/);
  assert(skill.includes("Oh-My-Mindmap-Studio"));
  assert(skill.includes("../../docs/markdown-mindmap-standard.md"));
  assert(skill.includes("../../src/infrastructure/openapi/api-doc.md"));
  assert(!skill.includes("# gogoga Mind Map"));
});

test("技能示例保留 H1 多树、双链、方向、折叠与独立批注，并原文往返", () => {
  const source = blocks.find((block) => block.includes("# React 技术体系"));
  assert(source);
  const document = parseDocument(source, {});
  const [react, vue] = documentRoots(document);
  assert.equal(documentRoots(document).length, 2);
  assert.equal(react.data.text, "React 技术体系");
  assert.deepEqual(react.data.attrs.pos, { x: 0, y: 0 });
  assert.equal(react.data.attrs.id, "react");
  assert(react.data.source.body?.includes("[[React笔记|React]]"));
  assert.equal(react.children[0].data.attrs.side, "left");
  assert.equal(react.children[0].data.attrs.fold, true);
  assert.equal(react.children[0].data.attrs.note, "先理解，再实践");
  assert(react.children[0].data.source.raw.includes("[^shared]"));
  assert.equal(react.children[0].children.length, 2);
  assert.equal(react.children[1].data.attrs.side, "right");
  assert.equal(react.children[1].data.attrs.color, "#8edbf7");
  assert.equal(vue.data.attrs.id, "vue");
  assert(vue.children[0].data.source.raw.includes("[^shared]"));
  assert(document.footnotes?.includes("[^shared]: 复习后补充一个实际项目中的例子。"));
  assert.equal(serializeDocument(document), source);
});

test("插件示例的嵌套围栏和伪标题保留在正文，不生成额外树", () => {
  const source = blocks.find((block) => block.includes("# 插件正文"));
  assert(source);
  const document = parseDocument(source, {});
  const roots = documentRoots(document);
  assert.deepEqual(
    roots.map((root) => root.data.text),
    ["插件正文", "TikZ 图形"],
  );
  assert.equal(roots[0].children.length, 0);
  const tabs = fencedBlocks(roots[0].data.source.body ?? "");
  assert.equal(tabs.length, 1);
  assert.equal(tabs[0].language, "tab");
  assert(tabs[0].source.includes("```shell\npnpm test\n```"));
  assert.equal(fencedBlocks(roots[1].data.source.body ?? "")[0].language, "tikz");
  assert.equal(serializeDocument(document), source);
});
