/**
 * 把 gogoga-table 的表格核心和编辑器复制进脑图（脑图节点里的表格用它，不依赖表格插件是否安装）。
 * 源头在 ../gogoga-table：同步 src/core、src/editor 和 styles.css，再应用本仓适配。
 * 改表格功能去 gogoga-table 改，改完在这里跑
 * `node scripts/maintenance/sync-table.mjs`；tests/table/table-sync.test.ts 在两个仓库都在时检查是否同步了。
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { adaptTableCss } from "./adapt-table-css.mjs";

export const TABLE_SRC = path.resolve("../gogoga-table");
export const PARTS = ["core", "editor"];
/** 两个插件共用、源头在脑图的文件：先从脑图 src/ 复制到表格的 src/shared/，再随表格同步回 src/domain/table/core/ */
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
  "cm-format.ts": "src/view/components/node-editor/cm-format.ts",
  "color-palette.ts": "src/view/components/formatting/color-palette.ts",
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

/** Keep detached elements in their originating Obsidian window when importing the table editor. */
function adaptTableDom(source) {
  const creation = /\b((?:[\w.]+\.)?ownerDocument|doc)\.createElement\((?:"(div|span)"\))?/g;
  return source.replace(creation, (_match, doc, tag) => {
    const win = `(${doc}.defaultView ?? window)`;
    if (tag === "div") {
      return `${win}.createDiv()`;
    }
    if (tag === "span") {
      return `${win}.createSpan()`;
    }
    return `${win}.createEl(`;
  });
}

/** 本仓共享格式类型已采用 enum；只适配表格调用方，不修改第三方自身类型。 */
function adaptedTableSource(part, name, source) {
  if (part === "core" && SHARED.includes(name)) {
    return portableSharedSource(name, readFileSync(SHARED_SOURCES[name], "utf8"));
  }
  if (part === "editor" && ["cell-input.ts", "editor.ts"].includes(name)) {
    source = adaptTableDom(source);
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
    if (!new RegExp(`import \\{ ${member} \\} from`).test(result)) {
      result = declaration + "\n" + result;
    }
  }
  return result;
}

/** 同步源仍是 core/editor；只有纯核心进入 Domain，编辑组件进入 View。 */
export function tableTarget(part, name) {
  if (part === "editor" || ["cm-format.ts", "color-palette.ts"].includes(name)) {
    return `src/view/table/${part}/${name}`;
  }
  return `src/domain/table/${part}/${name}`;
}
/** 调整拆分后的相对入口，不改第三方算法或来源格式。 */
export function portableTableSource(part, name, source) {
  const result = adaptedTableSource(part, name, source);
  const file = tableTarget(part, name);
  return result.replace(/from (["'])(\.[^"']+)\1/g, (_all, quote, specifier) => {
    const original = path.posix.normalize(path.posix.join(part, specifier));
    const [targetPart, targetName] = original.split("/");
    if (!["core", "editor"].includes(targetPart)) {
      return `from ${quote}${specifier}${quote}`;
    }
    const target = tableTarget(targetPart, targetName + ".ts").slice(0, -3);
    const relative = path.posix.relative(path.posix.dirname(file), target);
    return `from ${quote}${relative.startsWith(".") ? relative : "./" + relative}${quote}`;
  });
}

export const CSS_BEGIN =
  "/* ==== gogoga-table 同步开始（scripts/maintenance/sync-table.mjs 生成，别直接改） ==== */";
export const CSS_END = "/* ==== gogoga-table 同步结束 ==== */";

export const TABLE_STYLES = "src/view/table/gogoga-table.css";

/** 表格插件的 styles.css → 脑图发布包使用的表格样式。 */
export function tableCss(src) {
  return `${CSS_BEGIN}\n${adaptTableCss(src).trim()}\n${CSS_END}`;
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

    for (const f of readdirSync(from).filter((x) => x.endsWith(".ts"))) {
      mkdirSync(path.dirname(tableTarget(part, f)), { recursive: true });
      writeFileSync(
        tableTarget(part, f),
        portableTableSource(part, f, readFileSync(path.join(from, f), "utf8")),
      );
    }
  }
  const css = tableCss(readFileSync(path.join(TABLE_SRC, "styles.css"), "utf8"));
  mkdirSync(path.dirname(TABLE_STYLES), { recursive: true });
  writeFileSync(TABLE_STYLES, `${css}\n`);
  console.log(
    `shared ${SHARED.join(", ")} → gogoga-table/src/core; synced gogoga-table → table modules and ${TABLE_STYLES}`,
  );
}

// 只在 `node scripts/maintenance/sync-table.mjs` 直接运行时同步（测试会把本文件打包进去，那时不能动文件）
if (path.basename(process.argv[1] ?? "") === "sync-table.mjs") {
  main();
}
