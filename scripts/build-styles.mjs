import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export const COMPONENT_BEGIN = "/* === component styles begin (scripts/build-styles.mjs) === */";
export const COMPONENT_END = "/* === component styles end === */";
const root = new URL("../", import.meta.url);
const parts = [
  "src/view/components/node-editor/annotation.css",
  "src/view/components/formatting/text-style.css",
  "src/view/components/stroke/node-effects.css",
  "src/view/components/icons/file-icons.css",
  "src/view/canvas/input/hold-creation.css",
];

/** 只替换组件托管段，保留根样式与同步的第三方表格 CSS 原文。 */
export function composeStyles(base, components) {
  const start = base.indexOf(COMPONENT_BEGIN);
  const end = base.indexOf(COMPONENT_END);
  if (start < 0 || end < start) {
    throw new Error("styles.css 缺少组件托管边界");
  }
  const content = components.map((part) => part.trimEnd()).join("\n\n");
  return base.slice(0, start) + COMPONENT_BEGIN + "\n" + content + "\n" + base.slice(end);
}

/** 构建和 watch 共用装配过程；发布仍然只安装一个 styles.css。 */
export async function buildStyles() {
  const target = new URL("styles.css", root);
  const base = await readFile(target, "utf8");
  const components = await Promise.all(parts.map((part) => readFile(new URL(part, root), "utf8")));
  const next = composeStyles(base, components);
  if (next !== base) {
    await writeFile(target, next);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await buildStyles();
}
