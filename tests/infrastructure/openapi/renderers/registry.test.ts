import test from "node:test";
import assert from "node:assert/strict";
import { RendererRegistry } from "@/src/infrastructure/openapi/renderers";
import { MindmapErrorCode } from "@/src/infrastructure/openapi";

const renderer = { id: "chart", languages: ["chart"], mount: () => ({ dispose() {} }) };

test("注册语言归一化且独占，调用方修改原数组不影响所有权", () => {
  const registry = new RendererRegistry();
  const languages = [" Chart ", "chart"];
  const remove = registry.register({ ...renderer, languages });
  languages.push("changed");
  assert.equal(registry.get("CHART")?.id, "chart");
  assert.equal(registry.get("changed"), undefined);
  assert.throws(() => registry.register({ ...renderer, id: "another" }), {
    code: MindmapErrorCode.DuplicateRenderer,
  });
  remove();
  remove();
  const newer = registry.register(renderer);
  remove();
  assert.equal(registry.get("chart")?.id, "chart");
  newer();
  assert.equal(registry.get("chart"), undefined);
});

test("注册、注销和卸载通知宿主，卸载释放全部语言且阻止重新注册", () => {
  const registry = new RendererRegistry();
  let changed = 0;
  const stop = registry.subscribe(() => changed++);
  const remove = registry.register(renderer);
  remove();
  registry.register(renderer);
  registry.dispose();
  registry.dispose();
  assert.equal(changed, 4);
  assert.equal(registry.get("chart"), undefined);
  assert.throws(() => registry.register(renderer), { code: MindmapErrorCode.Disposed });
  stop();
});

test("空 ID、空语言和带空格的语言被拒绝", () => {
  const registry = new RendererRegistry();
  for (const input of [
    { ...renderer, id: " " },
    { ...renderer, languages: [] },
    { ...renderer, languages: ["bad language"] },
  ]) {
    assert.throws(() => registry.register(input), { code: MindmapErrorCode.InvalidRenderer });
  }
});
