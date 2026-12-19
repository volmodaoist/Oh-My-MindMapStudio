import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";
import type * as TypeScript from "typescript";
// @ts-expect-error JS 生成器直接从真实 TS 契约提取，不维护手写类型副本。
import { apiDeclarationSource } from "@/scripts/build/build-api-types.mjs";

test("公开声明可在独立接入项目编译，不依赖本项目路径或宿主实现", () => {
  const ts: typeof TypeScript = createRequire(resolve("package.json"))("typescript");
  const directory = mkdtempSync(join(tmpdir(), "mindmap-api-consumer-"));
  const declaration = apiDeclarationSource(process.cwd()) as string;
  assert(!declaration.includes("@/"));
  assert(!declaration.includes("DocumentBackend"));
  assert(!declaration.includes("RendererRegistry"));
  writeFileSync(join(directory, "mindmap-api.d.ts"), declaration);
  const consumer = join(directory, "consumer.ts");
  writeFileSync(
    consumer,
    `
import type { MindmapApi, MindmapErrorCode } from "./mindmap-api";
declare const api: MindmapApi;
export function supportsVersion(): boolean {
  return api.version === api.enums.ApiVersion.V1;
}
export function isConflict(code: MindmapErrorCode): boolean {
  return code === api.errorCodes.Conflict;
}
export async function edit(path: string): Promise<void> {
  const snapshot = await api.read(path);
  const tree = snapshot.document.blocks.find(block => block.kind === api.enums.DocumentBlockKind.Tree);
  if (tree?.kind === api.enums.DocumentBlockKind.Tree) {
    tree.root.data.attrs.note = "Review";
    tree.root.data.source.kind = api.enums.NodeKind.Heading;
    tree.root.data.attrs.side = api.enums.BranchSide.Left;
  }
  await api.updateDocument(path, snapshot.document, snapshot.markdown);
}
export const unregister = api.registerRenderer({
  id: "consumer:chart", languages: ["chart"],
  mount(context) {
    context.container.textContent = context.source;
    context.changed();
    return { dispose() { context.container.replaceChildren(); } };
  }
});
`,
  );
  const program = ts.createProgram([consumer], {
    strict: true,
    noEmit: true,
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    types: [],
    skipLibCheck: false,
  });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  assert.deepEqual(
    diagnostics.map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n")),
    [],
  );
});
