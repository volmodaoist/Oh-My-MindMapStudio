import test from "node:test";
import assert from "node:assert/strict";
import { paintSelection } from "@/src/view/components/feedback";

test("全选和框选每个元素只同步一次，取消选择清除旧高亮", () => {
  const result = new Map<string, boolean>();
  let toggles = 0;
  let visits = 0;
  const elements = new Map(
    Array.from({ length: 10000 }, (_, i) => [
      String(i),
      {
        classList: {
          toggle: (name: string, on: boolean) => {
            assert.equal(name, "is-selected");
            toggles++;
            result.set(String(i), on);
          },
        } as DOMTokenList,
      },
    ]),
  );
  const selected = {
    *[Symbol.iterator]() {
      for (let i = 0; i < 10000; i++) {
        visits++;
        yield { id: String(i) };
      }
    },
  };
  paintSelection(elements, selected);
  assert.equal(toggles, 10000);
  assert.equal(visits, 10000);
  assert([...result.values()].every(Boolean));
  paintSelection(elements, []);
  assert([...result.values()].every((value) => !value));
});
