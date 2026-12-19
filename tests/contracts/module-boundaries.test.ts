import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";
import type * as TypeScript from "typescript";
// @ts-expect-error 构建脚本提供唯一矩阵，不重复声明一份测试策略。
import { dependencyViolation, moduleGroup } from "@/scripts/checks/module-boundaries.mjs";

// 测试构建为临时 ESM 文件；从项目加载原生 TypeScript，避免把其 Node 系统适配器打进 ESM。
const ts: typeof TypeScript = createRequire(resolve("package.json"))("typescript");

test("依赖边界覆盖别名、相对路径、组合根与未登记模块", () => {
  assert.equal(dependencyViolation("src/view/view/view.ts", "@/src/services/document"), null);
  assert.equal(dependencyViolation("src/main.ts", "@/src/view/view"), null);
  assert(dependencyViolation("src/view/components/themes/theme.ts", "@/src/main"));
  assert(
    dependencyViolation("src/infrastructure/repositories/state/state.ts", "@/src/view/settings"),
  );
  assert(dependencyViolation("src/view/view/view.ts", "@/src/main"));
  assert(dependencyViolation("src/domain/document/model.ts", "@/src/view/canvas"));
  assert(dependencyViolation("src/unknown/test.ts", "obsidian"));
  assert(dependencyViolation("src/main.ts", "@/src/unknown"));
});

test("实际导入图包含类型、重导出与动态导入，均遵守同一依赖矩阵", () => {
  const violations: string[] = [];
  for (const name of readdirSync("src", { recursive: true }) as string[]) {
    if (!name.endsWith(".ts")) {
      continue;
    }
    const file = join("src", name).replace(/\\/g, "/");
    assert(moduleGroup(file), `未登记源码模块 ${file}`);
    const ast = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
    const check = (specifier: string) => {
      const violation = dependencyViolation(file, specifier);
      if (violation) {
        violations.push(violation);
      }
    };
    const visit = (node: TypeScript.Node) => {
      if (
        (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
        node.moduleSpecifier &&
        ts.isStringLiteral(node.moduleSpecifier)
      ) {
        check(node.moduleSpecifier.text);
      } else if (
        ts.isCallExpression(node) &&
        node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        node.arguments[0] &&
        ts.isStringLiteral(node.arguments[0])
      ) {
        check(node.arguments[0].text);
      } else if (
        ts.isImportTypeNode(node) &&
        ts.isLiteralTypeNode(node.argument) &&
        ts.isStringLiteral(node.argument.literal)
      ) {
        check(node.argument.literal.text);
      }
      ts.forEachChild(node, visit);
    };
    visit(ast);
  }
  assert.deepEqual(violations, []);
});

test("纯文档和 Markdown 编辑逻辑入口不间接加载 Obsidian 组件", async () => {
  const esbuild: typeof import("esbuild") = createRequire(resolve("package.json"))("esbuild");
  const result = await esbuild.build({
    entryPoints: [
      "src/domain/document/index.ts",
      "src/infrastructure/openapi/index.ts",
      "src/domain/mindmap/geometry/index.ts",
      "src/services/document/index.ts",
      "src/domain/markdown/index.ts",
      "src/view/components/markdown-editor/index.ts",
      "src/view/components/note-editor/index.ts",
      "src/domain/review/cards.ts",
      "src/infrastructure/repositories/files/index.ts",
    ],
    bundle: true,
    platform: "node",
    format: "esm",
    loader: { ".css": "text" },
    external: ["obsidian"],
    outdir: "/tmp/mindmap-pure-entries",
    write: false,
    metafile: true,
    logLevel: "silent",
  });
  for (const [file, output] of Object.entries(result.metafile!.outputs)) {
    assert(!output.imports.some((entry) => entry.path === "obsidian"), `${file} 加载了宿主组件`);
  }
});
