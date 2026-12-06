import test from "node:test";
import assert from "node:assert/strict";
import { RendererRegistry } from "@/src/infrastructure/openapi/renderers";
import { ContentKind, splitContent } from "@/src/infrastructure/rendering/parts";

test("四反引号外层完整交给注册扩展，内部围栏不重复接管", () => {
  const registry = new RendererRegistry();
  const remove = registry.register({
    id: "tabs",
    languages: ["tab"],
    mount: () => ({ dispose() {} }),
  });
  const markdown = "Before\n\n````tab\nA\n```sh\necho test\n```\n````\nAfter\n";
  const parts = splitContent(markdown, registry);
  assert.deepEqual(
    parts.map((part) => part.kind),
    [ContentKind.Markdown, ContentKind.Extension, ContentKind.Markdown],
  );
  assert.equal(parts[1].source, "A\n```sh\necho test\n```\n");
  assert.equal(parts[1].blockIndex, 0);
  remove();
  assert.equal(splitContent(markdown, registry)[1].kind, ContentKind.CodeTab);
});

test("普通代码保留 Markdown 路径，注册后接管且注销后恢复", () => {
  const registry = new RendererRegistry();
  const markdown = "```chart\nA\n```\n\n```tikz\nB\n```\n";
  const initial = splitContent(markdown, registry);
  assert.equal(initial[0].kind, ContentKind.Markdown);
  assert.equal(initial[1].kind, ContentKind.Tikz);
  assert(initial[1].source.startsWith("```tikz"));
  registry.register({ id: "chart", languages: ["chart"], mount: () => ({ dispose() {} }) });
  const parts = splitContent(markdown, registry);
  assert.equal(parts[0].kind, ContentKind.Extension);
  assert.equal(parts[0].source, "A\n");
  assert.equal(parts[2].blockIndex, 1);
});
