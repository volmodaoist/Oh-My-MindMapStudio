import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// 运行实际工具入口，避免把 ESLint/Prettier 的动态依赖打入测试 bundle。
const { formatCode } = await import(pathToFileURL(resolve("scripts/format-code.mjs")).href);

test("自动拆变量、补花括号、展开同一行的语句并保持幂等", async () => {
  const source =
    "export function hit(delta: number) { let lo = 0, hi = 1; if (!delta) { if (lo > hi) return false; lo++; hi--; } else lo = hi; return lo <= hi; }";
  const output = await formatCode(source, "src/features/canvas/format-probe.ts");
  assert.match(output, /let lo = 0;\n\s+let hi = 1;/);
  assert.match(output, /if \(lo > hi\) \{\n\s+return false;\n\s+\}/);
  assert.match(output, /lo\+\+;\n\s+hi--;/);
  assert.match(output, /\} else \{\n\s+lo = hi;\n\s+\}/);
  assert.equal(await formatCode(output, "src/features/canvas/format-probe.ts"), output);
});

test("格式整理不改变字符串数据、Markdown 指令和操作枚举值", async () => {
  const source =
    'export enum Action { Fold = "fold", Delete = "delete" }; export const markdown = "# Root\\n%%fold:1%%";';
  const output = await formatCode(source, "src/features/canvas/format-probe.ts");
  assert.match(output, /Fold = "fold"/);
  assert.match(output, /Delete = "delete"/);
  assert.ok(output.includes('"# Root\\n%%fold:1%%"'));
});
