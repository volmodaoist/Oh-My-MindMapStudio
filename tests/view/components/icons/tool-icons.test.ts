import test from "node:test";
import assert from "node:assert/strict";
import { toolIcon } from "@/src/view/components/icons/tool-icons";
test("新增标准工具图标交给宿主 API，不读取缺失 SVG 模板", () => {
  const span = { className: "" };
  const doc = { defaultView: { createSpan: () => span } } as unknown as Document;
  let called = "";
  const result = toolIcon("keyboard", doc, (element, name) => {
    assert.equal(element, span);
    called = name;
  });
  assert.equal(called, "keyboard");
  assert.equal(result, span);
});
