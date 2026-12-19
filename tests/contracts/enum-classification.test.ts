import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
// @ts-expect-error ESLint 与测试共用第一方规则，不重复定义判据。
import { enumClassificationRule } from "@/scripts/checks/enum-classification.mjs";

const require = createRequire(resolve("package.json"));
const { ESLint } = require("eslint") as typeof import("eslint");
const parser = require("typescript-eslint").parser as import("eslint").Linter.Parser;

async function check(code: string): Promise<string[]> {
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ["**/*.ts"],
        languageOptions: { parser },
        plugins: { mindmap: { rules: { classification: enumClassificationRule } } },
        rules: { "mindmap/classification": "error" },
      },
    ],
  });
  const [result] = await eslint.lintText(code, { filePath: "fixture.ts" });
  return result.messages.map((message) => message.ruleId ?? message.message);
}

test("分类门禁拒绝双值、单值、参数和 Record 的分类值", async () => {
  const violations = await check(`
    type Kind = "heading" | "list";
    type Tag = "heading";
    interface Node { kind: "heading"; }
    function act(mode: "fold" | "delete"): void {}
    type Labels = Record<number, "draft" | "ready">;
  `);
  assert.deepEqual(violations, Array(5).fill("mindmap/classification"));
});

test("分类门禁允许 enum、成员子集、属性映射与开放字符串", async () => {
  assert.deepEqual(
    await check(`
    enum Kind { Heading = "heading", List = "list" }
    interface Node { kind: Kind; text: string; }
    type Subset = Kind.Heading | Kind.List;
    type Fields = Pick<Node, "kind" | "text">;
    type Other = Omit<Node, "text">;
    type Counts = Record<"kind" | "text", number>;
    type Id = \`custom-\${string}\`;
    type Text = Node["text"];
  `),
    [],
  );
});
