# 开发约定

## 当前项目

- Obsidian 插件 ID `oh-my-mindmap-studio`
- 项目使用 TypeScript + esbuild，依赖使用 pnpm；
- 项目入口 `src/main.ts`；命令 ID 位于 `src/view/commands/ids.ts`，保留既有发布入口。
- 构建产物 `dist/main.js`、`dist/styles.css`，安装三件套为 `main.js`、`manifest.json`、`styles.css`。

## 数据与模块

- Markdown 是唯一存储；每个 H1 是独立中心，允许同文件多树，文件名不控制中心名称。
- 沿用 `text / source / attrs`：显示文本不代替 Markdown 原文；正文在 `source.body`，显式批注在 `attrs.note`。
- 原生脚注是共享悬停说明，编号不跳转；文件末尾定义属于文档。
- 文档会话独占权威文档、撤销与保存；UI、画布和插件组件不得另建正文写入管线。
- 按能力归组；模块提供具名 `index.ts`，纯入口不得间接加载宿主组件；跨目录用 `@/`，同目录用 `./`。
- 依赖矩阵唯一定义在 `scripts/checks/module-boundaries.mjs`，Lint 与真实导入图测试共用；功能通过宿主端口接线，不导入 `main.ts`。顶层收拢为 `view / services / domain / infrastructure / shared`；第三方协议与对外契约归 `infrastructure/integrations` 和 `infrastructure/openapi`，专用界面归 `view`。
- 在对应视图或组件目录维护原生 CSS。`scripts/build/build-styles.mjs` 的清单决定级联顺序，构建与 watch 生成 `dist/styles.css`。用 `scripts/maintenance/sync-table.mjs` 更新表格模块里的 `src/view/table/gogoga-table.css`。
- 源码与测试按能力对齐。源码/测试清单或超限文件行数变化后运行 `node scripts/maintenance/reindex.mjs`；新增源文件不超过 300 行。
- 导航与索引见 [.agents/index.md](.agents/index.md)，数据标准见 [Markdown 契约](docs/markdown-mindmap-standard.md)。

## 代码风格

- 最终代码一行只写一条语句；变量分别声明，不用分号或逗号拼接多条语句或声明。
- `if` / `else` / `for` / `while` / `try` / `catch` 使用花括号并换行展开；提前返回也不写单行控制流。
- 接口和枚举成员逐行列出；长条件、回调和对象映射按逻辑层级换行，避免压成宽行。
- 有限分类、操作类型、业务状态和判别标签必须使用具名字符串 `enum`，无论成员数量多少（包括单值）；禁止 `kind: "heading" | "list"` 等字面量分类类型。调用方使用枚举成员；子集可用枚举成员并集。属性键映射、外部 API 的原生类型和同步的第三方协议保留其契约，不另造业务分类。
- `pnpm lint:check` 自动拒绝第一方分类声明中的字面量并集和单值判别标签；ESLint 不自动猜测枚举名称、职责或归属。
- 公开类型与函数注释说明职责和输入输出含义；关键算法解释原理、边界条件与坐标单位，不逐句复述代码。
- 编写过程中可暂时压行；提交前由 `pnpm lint` 自动展开、整理并检查。`pnpm lint:fix` 只整理，`pnpm lint:check` 只检查，供 CI 使用。
- 自动整理覆盖第一方 TS/JS、CSS 与 JSON；同步的第三方代码保留来源格式，共享副本随本仓源文件更新。注释与枚举设计由编写者负责。
- 整理后保持交互与数据契约；源文件行数变化后运行 `node scripts/maintenance/reindex.mjs`。

## 验证与提交

- 小步提交；每次先运行 `pnpm run check:gates`（lint:fix → build → test → lint:check，首败即停）。纯逻辑直测，DOM/交互增加真实宿主回归。
- 每次提交前必须运行 `python3 .github/check-commit.py <消息文件>`，通过后 `git commit -F <消息文件>`，提交后从 `git show -s --format=%B HEAD` 取最终说明再检查，避免 hook 追加内容漏检；不加工具署名，保留原作者元数据。
- 实机脚本使用独立测试库并串行执行；不要修改用户测试中的笔记或关闭其窗口。
- 本轮性能验收上限 5000 节点；更大规模仅作复杂度估算，不再运行实机基准，见 [性能说明](docs/plans/performance.md)。

## 安装与协作

- `make check` 验证；`make install vault="/path/to/vault"` 构建、备份并复制三件套，不改用户设置。
- 替换后重载 Obsidian 才会使用新代码；仅插件 disable/enable 不保证重新读取 main.js。
- 不覆盖其他工作区的未提交改动；不自动推送、创建 PR、发布或替换日常 vault，除非当前会话明确授权。
- 进度与已知问题维护在 [改造路线](docs/plans/gogoga-foundation.md)；未运行或失败的测试不得标为通过。
