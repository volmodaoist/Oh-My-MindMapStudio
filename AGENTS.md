# 开发约定

## 当前项目

- Oh-My-Mindmap-Studio，Obsidian 插件 ID `mindmap-studio`。
- 以 gogoga-mindmap 0.94.0 为界面与交互基线；保留原作者历史与 MIT 版权。
- 入口 `src/main.ts`；命令 ID 位于 `src/features/commands/ids.ts`，保留既有发布入口。
- TypeScript + esbuild，依赖使用 pnpm；构建产物 `dist/main.js`，安装三件套为 `main.js`、`manifest.json`、`styles.css`。

## 数据与模块

- Markdown 是唯一存储；每个 H1 是独立中心，允许同文件多树，文件名不控制中心名称。
- 沿用 `text / source / attrs`：显示文本不代替 Markdown 原文；正文在 `source.body`，显式批注在 `attrs.note`。
- 原生脚注是共享悬停说明，编号不跳转；文件末尾定义属于文档。
- 文档会话独占权威文档、撤销与保存；UI、画布和插件组件不得另建正文写入管线。
- 按能力归组；模块提供具名 `index.ts`，纯入口不得间接加载宿主组件；跨目录用 `@/`，同目录用 `./`。
- 源码与测试按能力对齐。源码/测试清单或超限文件行数变化后运行 `node scripts/reindex.mjs`；新增源文件不超过 300 行。
- 导航与索引见 [.agents/index.md](.agents/index.md)，数据标准见 [Markdown 契约](docs/markdown-mindmap-standard.md)。

## 验证与提交

- 小步提交；每次先运行 `pnpm run check:gates`（build → test → lint，首败即停）。纯逻辑直测，DOM/交互增加真实宿主回归。
- 每次提交前必须运行 `python3 .github/check-commit.py <消息文件>`，通过后 `git commit -F <消息文件>`，核对实际说明；不加工具署名，保留原作者元数据。
- 实机脚本使用独立测试库并串行执行；不要修改用户测试中的笔记或关闭其窗口。
- 本轮性能验收上限 5000 节点；更大规模仅作复杂度估算，不再运行实机基准，见 [性能说明](docs/plans/performance.md)。

## 安装与协作

- `make check` 验证；`make install vault="/path/to/vault"` 构建、备份并复制三件套，不改用户设置。
- 替换后重载 Obsidian 才会使用新代码；仅插件 disable/enable 不保证重新读取 main.js。
- 不覆盖其他工作区的未提交改动；不自动推送、创建 PR、发布或替换日常 vault，除非当前会话明确授权。
- 进度与已知问题维护在 [改造路线](docs/plans/gogoga-foundation.md)；未运行或失败的测试不得标为通过。
