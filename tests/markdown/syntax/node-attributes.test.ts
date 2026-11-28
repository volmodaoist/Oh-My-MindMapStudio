import test from "node:test";
import assert from "node:assert/strict";
import { parseNodeAttributes } from "@/src/markdown/syntax";
import { writeNodeAttributes } from "@/src/markdown/syntax";

test("解析 source 中的新指令，字段名称与 attrs 一致", () => {
  assert.deepEqual(
    parseNodeAttributes(
      "React\n%%side:left,fold:1%%\n%%id:a1b2c3%%\n%%color:#AABBCC%%\n%%pos:320,-80%%",
    ),
    {
      side: "left",
      fold: true,
      id: "a1b2c3",
      color: "#aabbcc",
      pos: { x: 320, y: -80 },
    },
  );
  assert.deepEqual(parseNodeAttributes("%%red fold left%%"), {});
});
test("联系和概要是数组，单条线色与端点几何不丢失", () => {
  const raw =
    "%%rel:a1b2c3 | 依赖 | geo=right,0,left,8,12,0,-30,-12 | color=#4a90d9%%\n%%rel:d4e5f6%%\n%%sum:2 | 核心结论%%\n%%sum:1 | 提醒%%";
  const attrs = parseNodeAttributes(raw);
  assert.equal(attrs.rel?.length, 2);
  assert.equal(attrs.sum?.length, 2);
  assert.equal(attrs.rel?.[0].geo?.toRange, 8);
  assert.equal(attrs.rel?.[0].color, "#4a90d9");
  assert.deepEqual(parseNodeAttributes(writeNodeAttributes(attrs)), attrs);
});
test("只替换变化属性，未知和非法字段继续保留", () => {
  const previous = "%%side:left,fold:1%%\n%%future: a b %%\n%%color:invalid%%\n%%id:a1b2c3%%";
  const attrs = parseNodeAttributes(previous);
  assert.equal(writeNodeAttributes(attrs, previous), previous);
  delete attrs.fold;
  const next = writeNodeAttributes(attrs, previous);
  assert(next.includes("future:"));
  assert(next.includes("%%color:invalid%%"));
  assert(next.includes("%%id:a1b2c3%%"));
  assert(!parseNodeAttributes(next).fold);
  assert.equal(parseNodeAttributes(next).side, "left");
});
test("auto/展开不写冗余属性，非法值不产生文档语义", () => {
  assert.equal(writeNodeAttributes({ side: "auto", fold: false }), "");
  assert.deepEqual(
    parseNodeAttributes("%%fold:2%%\n%%side:up%%\n%%pos:NaN,0%%\n%%rel:bad.id%%"),
    {},
  );
});
test("带逗号和字段名的标注文字不会被误拆成属性", () => {
  const attrs = { callout: '说明,color:red,fold:1 与 "引号" 和 %%' };
  assert.deepEqual(parseNodeAttributes(writeNodeAttributes(attrs)), attrs);
  assert.deepEqual(parseNodeAttributes("%%sum:-1 | 不合法%%"), {});
});
