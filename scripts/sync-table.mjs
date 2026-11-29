/**
 * 把 gogoga-table 的表格核心和编辑器复制进脑图（脑图节点里的表格用它，不依赖表格插件是否安装）。
 * 源头在 ../gogoga-table：src/core、src/editor 原样复制到 src/table/ 下，styles.css 换掉本文件里
 * 「gogoga-table 同步开始 / 结束」两行注释之间的部分。改表格功能去 gogoga-table 改，改完在这里跑
 * `node scripts/sync-table.mjs`；tests/table/table-sync.test.ts 在两个仓库都在时检查是否同步了。
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

export const TABLE_SRC = path.resolve("../gogoga-table");
export const PARTS = ["core", "editor"];
/** 两个插件共用、源头在脑图的文件：先从脑图 src/ 复制到表格的 src/core/，再随表格同步回 src/table/core/ */
export const SHARED = [
  "format.ts",
  "format-apply.ts",
  "tokens.ts",
  "live-preview.ts",
  "cm-format.ts",
  "color-palette.ts",
];
export const SHARED_SOURCES = {
  "format.ts": "src/domain/content/format.ts",
  "format-apply.ts": "src/domain/content/format-apply.ts",
  "tokens.ts": "src/domain/content/tokens.ts",
  "live-preview.ts": "src/domain/content/live-preview.ts",
  "cm-format.ts": "src/ui/node-editor/cm-format.ts",
  "color-palette.ts": "src/ui/formatting/color-palette.ts",
};
/** Standalone table copies use local imports; this project uses its capability entry points. */
export function portableSharedSource(name, source) {
  const target =
    name === "cm-format.ts" ? "./live-preview" : name === "color-palette.ts" ? "./format" : null;
  return target
    ? source.replace(
        /from ["']@\/src\/domain\/content(?:\/(?:format|live-preview))?["']/g,
        `from "${target}"`,
      )
    : source;
}
/** 本仓共享格式类型已采用 enum；只适配表格调用方，不修改第三方自身类型。 */
export function portableTableSource(part, name, source) {
  if (part === "core" && SHARED.includes(name)) {
    return portableSharedSource(name, readFileSync(SHARED_SOURCES[name], "utf8"));
  }
  if (part !== "editor" || name !== "editor.ts") {
    return source;
  }
  const members = {
    bold: "Bold",
    italic: "Italic",
    strike: "Strike",
    underline: "Underline",
    highlight: "Highlight",
    color: "Color",
    bg: "Bg",
    nocolor: "Nocolor",
    nobg: "Nobg",
    clear: "Clear",
  };
  let result = source.replace(
    /kind: "(bold|italic|strike|underline|highlight|color|bg|nocolor|nobg|clear)"/g,
    (_match, value) => `kind: InlineFormatKind.${members[value]}`,
  );
  // 这段只包含格式栏的文字/背景色通道；不改变表格列类型里的 text。
  const start = result.indexOf("  private buildFormatBar(");
  const end = result.indexOf("  private customColorTarget(", start);
  if (start >= 0 && end > start) {
    result =
      result.slice(0, start) +
      result
        .slice(start, end)
        .replace(/"text" \| "bg"/g, "ColorKind.Text | ColorKind.Bg")
        .replace(/"text"/g, "ColorKind.Text")
        .replace(/"bg"/g, "ColorKind.Bg") +
      result.slice(end);
  }
  const imports = [
    ["InlineFormatKind", "../core/format"],
    ["ColorKind", "../core/color-palette"],
  ];
  for (const [member, module] of imports) {
    const declaration = `import { ${member} } from "${module}";`;
    if (!result.includes(declaration)) {
      result = declaration + "\n" + result;
    }
  }
  return result;
}

export const CSS_BEGIN =
  "/* ==== gogoga-table 同步开始（scripts/sync-table.mjs 生成，别直接改） ==== */";
export const CSS_END = "/* ==== gogoga-table 同步结束 ==== */";

/** 表格插件的 styles.css → 要放进脑图 styles.css 的那一段 */
export function tableCss(src) {
  return `${CSS_BEGIN}\n${src.trim()}\n${CSS_END}`;
}

/** 在脑图的 styles.css 里换掉同步段（没有就接在末尾） */
export function withTableCss(styles, css) {
  const a = styles.indexOf(CSS_BEGIN);
  const b = styles.indexOf(CSS_END);
  if (a >= 0 && b > a) {
    return styles.slice(0, a) + css + styles.slice(b + CSS_END.length);
  }
  return `${styles.trimEnd()}\n\n${css}\n`;
}

function main() {
  for (const f of SHARED) {
    writeFileSync(
      path.join(TABLE_SRC, "src", "core", f),
      portableSharedSource(f, readFileSync(SHARED_SOURCES[f], "utf8")),
    );
  }
  for (const part of PARTS) {
    const from = path.join(TABLE_SRC, "src", part);
    const to = path.join("src/table", part);
    rmSync(to, { recursive: true, force: true });
    mkdirSync(to, { recursive: true });
    for (const f of readdirSync(from).filter((x) => x.endsWith(".ts"))) {
      writeFileSync(
        path.join(to, f),
        portableTableSource(part, f, readFileSync(path.join(from, f), "utf8")),
      );
    }
  }
  const css = tableCss(readFileSync(path.join(TABLE_SRC, "styles.css"), "utf8"));
  writeFileSync("styles.css", withTableCss(readFileSync("styles.css", "utf8"), css));
  console.log(
    `shared ${SHARED.join(", ")} → gogoga-table/src/core; synced gogoga-table → src/table, styles.css`,
  );
}

// 只在 `node scripts/sync-table.mjs` 直接运行时同步（测试会把本文件打包进去，那时不能动文件）
if (path.basename(process.argv[1] ?? "") === "sync-table.mjs") {
  main();
}
