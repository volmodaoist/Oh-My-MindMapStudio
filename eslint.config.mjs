// Same rule set the Obsidian community directory runs on submission.
import { defineConfig } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";
import { enumClassificationRule } from "./scripts/checks/enum-classification.mjs";
import { moduleBoundaryRule } from "./scripts/checks/module-boundaries.mjs";

export default defineConfig([
  // 上游测试原在被排除的 scripts/ 内；迁移到 tests/ 后保持原检查范围，类型仍由 tsc 检查。
  {
    ignores: ["dist/", "node_modules/", ".venv-docs/", "scripts/", "tests/", "esbuild.config.mjs"],
  },
  ...obsidianmd.configs.recommended,
  {
    files: ["src/**/*.ts"],
    ignores: ["src/domain/table/core/**", "src/view/table/**", "**/*.d.ts"],
    plugins: { mindmapStyle: { rules: { "enum-classification": enumClassificationRule } } },
    rules: { "mindmapStyle/enum-classification": "error" },
  },
  {
    plugins: { mindmap: { rules: { "module-boundaries": moduleBoundaryRule } } },
    rules: { "mindmap/module-boundaries": "error" },
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ["eslint.config.*"] },
      },
    },
  },
]);
