/** 从真实公开类型生成独立声明；接入插件无需复制项目别名或内部目录。 */
import { createRequire } from "node:module";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve, basename } from "node:path";
import { pathToFileURL } from "node:url";

const sources = [
  ["src/domain/document/model.ts", null],
  ["src/domain/folders/model.ts", ["FolderEntryKind"]],
  ["src/infrastructure/openapi/errors.ts", ["MindmapErrorCode", "MindmapApiError"]],
  ["src/infrastructure/openapi/documents/model.ts", ["DocumentSnapshot"]],
  ["src/infrastructure/openapi/renderers/model.ts", null],
  [
    "src/infrastructure/openapi/api.ts",
    ["ApiVersion", "MindmapEnums", "MindmapApi", "MindmapApiRequest"],
  ],
];

/** 只提取模型、错误码和消费端接口；宿主后端与注册表实现不进入 SDK。 */
export function apiDeclarationSource(root = process.cwd()) {
  const ts = createRequire(resolve(root, "package.json"))("typescript");
  const printer = ts.createPrinter();
  const declarations = [];
  for (const [file, names] of sources) {
    const result = ts.transpileDeclaration(readFileSync(join(root, file), "utf8"), {
      fileName: file,
      compilerOptions: { isolatedDeclarations: true },
    });
    const errors =
      result.diagnostics?.filter(
        (diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error,
      ) ?? [];
    if (errors.length) {
      throw new Error(
        ts.formatDiagnostics(errors, {
          getCanonicalFileName: (name) => name,
          getCurrentDirectory: () => root,
          getNewLine: () => "\n",
        }),
      );
    }
    const source = ts.createSourceFile(
      file + ".d.ts",
      result.outputText,
      ts.ScriptTarget.Latest,
      true,
    );
    for (const statement of source.statements) {
      if (!(
        ts.isInterfaceDeclaration(statement) ||
        ts.isTypeAliasDeclaration(statement) ||
        ts.isEnumDeclaration(statement) ||
        ts.isClassDeclaration(statement)
      )) {
        continue;
      }
      if (!names || names.includes(statement.name?.text)) {
        declarations.push(printer.printNode(ts.EmitHint.Unspecified, statement, source));
      }
    }
  }
  return (
    "// Generated from the public contract; import type only. Runtime API is discovered through the Document event.\n\n" +
    declarations.join("\n\n") +
    "\n"
  );
}

export function buildApiTypes(root = process.cwd()) {
  mkdirSync(join(root, "dist"), { recursive: true });
  writeFileSync(join(root, "dist/mindmap-api.d.ts"), apiDeclarationSource(root));
}

if (
  process.argv[1] &&
  basename(process.argv[1]) === "build-api-types.mjs" &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  buildApiTypes();
}
