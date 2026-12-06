import { BranchSide } from "@/src/domain/document";
import assert from "node:assert/strict";
import test from "node:test";
import { parseMarkdown, serializeMarkdown } from "@/src/domain/markdown";
import { preserveFormat } from "@/src/domain/markdown/merge";

const parse = (t: string) => parseMarkdown(t, {});

// 行尾指令与正文独立，保存时保留标题和正文之间的间隔。
const LINTED = "# T\n\n## 甲 %%color:#f9a3a3;rel:r1%%\n\n备注文字\n\n## 乙 %%id:r1%%\n";

test("行尾指令解析颜色和联系线，正文保持独立", () => {
  const d = parse(LINTED);
  const [a, b] = d.root.children;
  assert.deepEqual(a.rels, [{ to: "r1", label: "" }]);
  assert.equal(a.color, "#f9a3a3");
  assert.equal(a.body, "备注文字");
  assert.equal(b.anchor, "r1");
  assert.equal(b.body, "");
});

test("行尾指令往返和无关节点编辑保持原文", () => {
  assert.equal(serializeMarkdown(parse(LINTED)), LINTED);
  assert.equal(
    preserveFormat(LINTED, serializeMarkdown(parse(LINTED)), (t) => serializeMarkdown(parse(t))),
    LINTED,
  );
  // 改了别处（乙改名）：甲那段空行照样保留
  const d = parse(LINTED);
  d.root.children[1].text = "乙二";
  assert.equal(
    preserveFormat(LINTED, serializeMarkdown(d), (t) => serializeMarkdown(parse(t))),
    LINTED.replace("## 乙", "## 乙二"),
  );
});

test("未知行尾注释保留在 source，不产生属性", () => {
  const src = "# T\n\n## 甲 %%回头再改%%\n";
  const d = parse(src);
  assert.equal(d.root.children[0].documentData?.source.inlineDirective, " %%回头再改%%");
  assert.deepEqual(d.root.children[0].documentData?.attrs, {});
  assert.equal(serializeMarkdown(d), src);
});

test("单行指令保存位置保持在标题末尾", () => {
  const src = "# T\n\n## 甲 %%color:#f9a3a3%%\n\n## 乙\n";
  assert.equal(parse(src).root.children[0].color, "#f9a3a3");
  assert.equal(serializeMarkdown(parse(src)), src);
});

test("分号分隔属性，坐标逗号和 JSON 文本中的分号不冲突", async () => {
  const { writeNodeAttributes } = await import("@/src/domain/markdown/syntax");
  const attrs = {
    id: "root",
    side: BranchSide.Right,
    fold: true,
    pos: { x: 320, y: -80 },
    note: '文本;side:left;他说"好"，100%%',
  };
  const marker = writeNodeAttributes(attrs);
  const src = `# Root ${marker}\n\n## Child\n`;
  const doc = parse(src);
  assert.equal(doc.root.annotation, attrs.note);
  assert.deepEqual(doc.root.float, attrs.pos);
  assert.equal(doc.root.folded, true);
  assert.equal(doc.root.anchor, attrs.id);
  assert.ok(!doc.root.text.includes("%%"));
  assert.equal(serializeMarkdown(doc), src);
});

test("独立注释和旧逗号格式不作为节点属性解码", () => {
  const doc = parse("# Root\n%%fold:1%%\n\n## Child %%side:left,fold:1%%\n");
  assert.equal(doc.root.folded, false);
  assert.equal(doc.root.children[0].side, undefined);
  assert.equal(doc.root.children[0].folded, false);
  assert.equal(doc.root.body, "%%fold:1%%");
});

test("标题、列表的行尾指令与原生块 ID 和脚注并存", () => {
  const src =
    "# Root[^hint] %%id:r;pos:20,40%% ^root-block\n\n- Child %%fold:1%% ^child-block\n\t- Leaf\n\n[^hint]: Shared note\n";
  const doc = parse(src);
  assert.equal(doc.root.blockId, "root-block");
  assert.equal(doc.root.anchor, "r");
  assert.equal(doc.root.children[0].blockId, "child-block");
  assert.equal(doc.root.children[0].folded, true);
  assert.ok(doc.footnotes?.includes("Shared note"));
  assert.equal(serializeMarkdown(doc), src);
});
