# 开发脚本

以下命令从仓库根目录运行。

| 目录 | 职责 |
| --- | --- |
| `build/` | 样式和 API 声明构建、安装产物 |
| `checks/` | 自动化测试、格式、Lint 和提交前门禁 |
| `verify/` | 独立 Obsidian 宿主、交互回归与样本 |
| `benchmark/` | 画布性能实测和性能笔记生成 |
| `maintenance/` | 开发索引和上游表格同步 |

## 日常开发

| 要做什么 | 命令 | 结果 |
| --- | --- | --- |
| 边改边构建 | `make dev` | 监听源码和 CSS，更新 `dist/main.js`、`dist/styles.css` |
| 生成安装产物 | `pnpm build` | 检查类型并生成 JS、CSS 和 OpenAPI 类型声明 |
| 跑自动化测试 | `pnpm test` | 用 Node 运行 `tests/` 下的测试。可传文件名片段，例如 `pnpm test component-styles table-sync` |
| 跑提交前门禁 | `make check` | 依次整理代码、构建、测试、检查 Lint，首个失败即停止 |
| 只检查格式和 Lint | `pnpm run lint:check` | 报告需整理的文件和 Lint 问题 |
| 安装到指定 vault | `make install vault="/path/to/vault"` | 重新构建，备份并复制三件套。也可通过 `MINDMAP_STUDIO_VAULT` 或 `OBSIDIAN_VAULT` 指定目标 |

## Obsidian 实机验证

先执行 `pnpm build`，再按改动范围选择脚本并串行运行。[宿主工具](verify/obsidian-host.mjs) 会复制安装三件套，启动独立 Obsidian 测试库。本机安装路径不同时，用 `MINDMAP_OBSIDIAN_BIN` 和 `MINDMAP_OBSIDIAN_DATA` 指定应用可执行文件及其数据目录。

| 改动范围 | 命令 |
| --- | --- |
| 插件加载、命令、文件打开和视图切换 | `pnpm run verify:entry` |
| 普通 Markdown 与导图编辑、保存和共享会话 | `pnpm run verify:document` |
| 原生大纲接管与恢复、缩略图及视图切换 | `pnpm run verify:navigation` |
| 文件夹导图、Cmd＋点击、文件操作及失败恢复 | `pnpm run verify:folders` |
| 节点创建与快捷键 | `pnpm run verify:shortcuts` |
| 正文卡片、显式批注及脚注 | `pnpm run verify:annotations`、`pnpm run verify:footnotes` |
| OpenAPI 的发现、文档会话和自定义渲染 | `pnpm run verify:openapi`、`pnpm run verify:renderers` |
| 第三方内容渲染和导出 | `MINDMAP_TEST_PLUGINS="/path/to/.obsidian/plugins" pnpm run verify:plugins` |

联合插件验证会从 `MINDMAP_TEST_PLUGINS` 指定的目录加载 Beyond-CodeTab 和 TikZJax。只验证 Beyond-CodeTab 时，给 `verify:plugins` 传 `--codetab-only`。

其余是定向实机脚本，用 `node scripts/verify/<文件名>.mjs` 从仓库根目录运行。

- **画布定位与操作**　[verify-blank-topic](verify/verify-blank-topic.mjs) 验证空白处双击新建主题，[verify-root-drag](verify/verify-root-drag.mjs) 验证中心主题拖动，[verify-view-center](verify/verify-view-center.mjs) 验证视图居中，[verify-canvas-controls](verify/verify-canvas-controls.mjs) 验证连线控件和原生大纲，[verify-stroke](verify/verify-stroke.mjs) 验证右键刀光手势。
- **关联线、语言和工具栏吸附**　[verify-relations-toolbar](verify/verify-relations-toolbar.mjs) 用真实菜单和设置下拉验证跨子树、跨 H1 关联线、保存与撤销、中英切换，以及上下左右吸附和取消。
- **工具栏与格式**　[verify-quick-settings](verify/verify-quick-settings.mjs) 验证快捷设置，[verify-text-style](verify/verify-text-style.mjs) 验证文字颜色和高亮，[verify-color-anchor](verify/verify-color-anchor.mjs) 验证取色器位置和选色回调，[verify-ui-features](verify/verify-ui-features.mjs) 接受 `palette`、`parent` 或 `effects`，分别验证色板、插入父节点和刀光动效。
- **批注与内容兼容**　[verify-inline-annotation](verify/verify-inline-annotation.mjs) 验证原地编辑的键盘流程。[verify-inline-contract](verify/verify-inline-contract.mjs) 和 [verify-tail-content](verify/verify-tail-content.mjs) 使用仓库里的回归内容验证行内属性和尾部正文，通过 `MINDMAP_TEST_PLUGINS` 加载 Beyond-CodeTab。[尾部正文样本](verify/fixtures/tail-content.md)

## 构建与维护

- [build-styles](build/build-styles.mjs) 按清单组装 `dist/styles.css`，[build-api-types](build/build-api-types.mjs) 生成 `dist/mindmap-api.d.ts`。两者随 esbuild 构建运行。
- [plugin-files](build/plugin-files.mjs) 统一安装产物路径，供 [install-vault](build/install-vault.mjs) 和 [obsidian-host](verify/obsidian-host.mjs) 使用。[GitHub Release 工作流](../.github/workflows/release.yml) 用相同文件名上传三件套。
- [run-tests](checks/run-tests.mjs) 将 TypeScript 测试打包后交给 Node 执行。[check-gates](checks/check-gates.mjs) 串起提交前检查，[format-code](checks/format-code.mjs) 负责格式整理。[enum-classification](checks/enum-classification.mjs) 和 [module-boundaries](checks/module-boundaries.mjs) 提供分类和模块导入规则。
- [reindex](maintenance/reindex.mjs) 根据文件和行数更新[开发索引](../.agents/index.md)，用 `node scripts/maintenance/reindex.mjs --check` 只检查。
- [sync-table](maintenance/sync-table.mjs) 从相邻的 `../gogoga-table` 同步表格代码及 [gogoga-table.css](../src/view/table/gogoga-table.css)，并写回两个项目的共享源文件。[adapt-table-css](maintenance/adapt-table-css.mjs) 在同步时应用本项目的 CSS 兼容修正。

## 性能与样本

- `MINDMAP_BENCH_SIZES=500,3000,5000 pnpm run bench:canvas` 使用独立宿主实测画布，结果写入 `/tmp/gogoga-canvas-bench.json`。实测上限和历史结果见[性能说明](../docs/plans/performance.md)。
- `pnpm run gen-bench 1000 /tmp/mindmap-benchmark.md` 生成可手动打开的 Markdown 样本。省略输出路径时使用系统临时目录，设置 `OBSIDIAN_VAULT` 时使用该 vault 的 `inbox`。
