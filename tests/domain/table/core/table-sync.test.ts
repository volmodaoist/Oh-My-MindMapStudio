import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
// @ts-expect-error 纯 JS 脚本，没有类型声明
import * as tableSync from "@/scripts/maintenance/sync-table.mjs";
const {
  tableTarget,
  PARTS,
  SHARED,
  SHARED_SOURCES,
  TABLE_SRC,
  TABLE_STYLES,
  tableCss,
  portableTableSource,
} = tableSync;

// 只在两个仓库并排放着时检查（CI 里只有脑图仓库，跳过）
test(
  "节点表格的代码和 gogoga-table 同步（改了表格插件要跑 node scripts/maintenance/sync-table.mjs）",
  { skip: !existsSync(path.join(TABLE_SRC as string, "src", "core")) },
  () => {
    for (const part of PARTS as string[]) {
      const from = path.join(TABLE_SRC as string, "src", part);
      for (const f of readdirSync(from).filter((x) => x.endsWith(".ts"))) {
        assert.equal(
          readFileSync((tableTarget as (part: string, name: string) => string)(part, f), "utf8"),
          (portableTableSource as (part: string, name: string, source: string) => string)(
            part,
            f,
            readFileSync(path.join(from, f), "utf8"),
          ),
          `src/table/${part}/${f} 没同步`,
        );
      }
    }
    const css = (tableCss as (s: string) => string)(
      readFileSync(path.join(TABLE_SRC as string, "styles.css"), "utf8"),
    );
    assert.equal(readFileSync(TABLE_STYLES as string, "utf8"), `${css}\n`, "表格样式没同步");
  },
);

test("两个插件共用的文件（format、tokens、live-preview、cm-format）和同步到 src/domain/table/core 的那份一字不差", () => {
  for (const f of SHARED as string[]) {
    assert.equal(
      readFileSync((tableTarget as (part: string, name: string) => string)("core", f), "utf8"),
      (portableTableSource as (part: string, name: string, source: string) => string)(
        "core",
        f,
        readFileSync((SHARED_SOURCES as Record<string, string>)[f], "utf8"),
      ),
      `${f} 没同步（跑 node scripts/maintenance/sync-table.mjs）`,
    );
  }
});

test("第三方表格只适配共享格式枚举，保留列类型和其它协议", () => {
  const source = `class Editor {
  private buildFormatBar() {
    const current = (kind: "text" | "bg") => kind === "text";
    return { kind: "bold" };
  }
  private customColorTarget() { return { kind: "clear" }; }
  column(kind: "text" | "num") { return kind === "text"; }
}`;
  const adapt = portableTableSource as (part: string, name: string, source: string) => string;
  const result = adapt("editor", "editor.ts", source);
  assert(result.includes("kind: InlineFormatKind.Bold"));
  assert(result.includes("ColorKind.Text | ColorKind.Bg"));
  assert(result.includes('column(kind: "text" | "num")'));
  assert.equal(adapt("editor", "editor.ts", result), result);
  assert.equal(adapt("core", "table.ts", source), source);
});

test("同步表格 DOM 时使用原文档所属窗口的 Obsidian 创建方法", () => {
  const source = `const input = doc.createElement("textarea");
const block = doc.createElement("div");
const marker = cell.ownerDocument.createElement("span");`;
  const adapt = portableTableSource as (part: string, name: string, source: string) => string;
  const output = adapt("editor", "cell-input.ts", source);
  assert.equal(
    output,
    `const input = (doc.defaultView ?? window).createEl("textarea");
const block = (doc.defaultView ?? window).createDiv();
const marker = (cell.ownerDocument.defaultView ?? window).createSpan();`,
  );
  assert.equal(adapt("editor", "cell-input.ts", output), output);
});
