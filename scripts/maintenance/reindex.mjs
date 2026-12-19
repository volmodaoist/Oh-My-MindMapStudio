/** 根据实际文件维护代码索引；--check 只核对，默认写回。 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, relative } from "node:path";

const root = fileURLToPath(new URL("../../", import.meta.url));
const index = join(root, ".agents/index.md");
const lines = [
  "# 开发索引",
  "",
  "- [编写导图技能](../.skills/volmotaoist-mindmap/SKILL.md)：现行 Markdown 写法与可执行示例。",
  "- [OpenAPI 接入](../src/infrastructure/openapi/api-doc.md)：发现、文档更新和渲染扩展契约。",
  "- [模块职责与扩展](../docs/plans/module-architecture.md)：目录、依赖边界与 OpenAPI。",
  "- [改造路线](../docs/plans/gogoga-foundation.md)：数据、场景、性能和已有能力的接入顺序。",
  "- [性能说明](../docs/plans/performance.md)：5000 节点实测、复杂度估算和适用边界。",
  "- [Markdown 契约](../docs/markdown-mindmap-standard.md)：H1、原文来源与指令字段。",
  "- 历史设计稿（重构前，不作为当前标准）：",
  "  - [编辑器设计](../docs/plans/mindmap-editor-redesign.md)",
  "  - [H1 多树方案](../docs/plans/h1-forest.md)",
  "- `@/` 表示项目根；跨目录模块使用别名，同目录保留 `./`。",
  "- 运行时树与布局归 domain/mindmap；持久文档归 domain/document；Markdown 与画布转换归 domain/markdown/projection。",
  "- `index.ts` 暴露稳定能力；依赖宿主的视图、弹窗和注册函数使用明确入口，避免纯逻辑导入宿主组件。",
  "- 同步的第三方表格内部保留原始相对路径；同步脚本为共享文件转换项目入口。",
  "",
  "## 代码结构索引",
  "",
];
const sources = [];
function list(directory, depth) {
  const entries = readdirSync(join(root, directory), { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  for (const entry of entries) {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) {
      lines.push(`${"  ".repeat(depth)}- \`${entry.name}/\``);
      list(path, depth + 1);
    } else if (
      entry.name.endsWith(".ts") ||
      entry.name.endsWith(".json") ||
      entry.name.endsWith(".css")
    ) {
      lines.push(`${"  ".repeat(depth)}- [${entry.name}](../${path})`);
      if (directory.startsWith("src")) {
        sources.push(path);
      }
    }
  }
}
for (const directory of ["src", "tests"]) {
  lines.push(`- \`${directory}/\``);
  list(directory, 1);
  lines.push("");
}
lines.push(
  "## 文件规模与导入豁免",
  "",
  "- 超限项为上游导入存量，按职责分期收敛；新增源文件不超过 300 行。",
  "- 索引由 `node scripts/maintenance/reindex.mjs` 更新，`--check` 核对实际清单和行数。",
  "",
  "| 文件 | 行数 | 原因 |",
  "|---|---:|---|",
);
for (const path of sources.sort()) {
  const count = readFileSync(join(root, path), "utf8").split(/\r?\n/).length - 1;
  if (count > 300) {
    lines.push(`| \`${path}\` | ${count} | 上游导入存量；分期收敛 |`);
  }
}
const expected = lines.join("\n") + "\n";
if (process.argv.includes("--check")) {
  if (readFileSync(index, "utf8") !== expected) {
    throw new Error(`${relative(root, index)} is stale; run node scripts/maintenance/reindex.mjs`);
  }
} else {
  writeFileSync(index, expected);
}
