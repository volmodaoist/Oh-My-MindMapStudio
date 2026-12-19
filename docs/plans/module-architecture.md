# 模块职责与扩展

## 五层目录

- `view/`：界面、输入与显示反馈。
  - `canvas/`：画布和编辑协调；调用领域树操作，提交文档意图。
  - `view/`、`folders/`：Obsidian 文件和目录视图外壳，共用画布和工具栏。
  - `components/`：编辑器、色板、图标、缩略图和动效；样式与组件同目录。
  - `settings/`、`outline/`、`review/`、`embed/`：专用界面与生命周期。
  - 不定义文件操作规则；新增能力通过 Service/宿主端口接线。
- `services/`：应用用例、权威会话和持久化接口。
  - `document/`：共享文档、基线合并、撤销、串行保存和订阅。
  - `folders/`：目录命令编排、快捷方式和 Repository 端口。
  - `files/`：普通文件、附件和属性写入端口。
  - `review/`：复习会话存储。
  - 不依赖 Obsidian、DOM 或具体 Repository 实现。
- `domain/`：纯 TypeScript 模型、规则和算法。
  - `document/`：`text / source / attrs` 持久契约。
  - `mindmap/`：画布投影模型、树操作、布局与几何。
  - `markdown/`：语法、解析、原文保真、合并、序列化和投影。
  - `folders/`：单根、文件叶子、路径绑定和伴生文档规则。
  - `content/`、`review/`、`creation/`、`xmind/`：文字、复习、创建与导入规则。
  - `table/core/`：同步的纯表格核心；编辑组件归 `view/table/`。
- `infrastructure/`：宿主接线与持久化实现。
  - `repositories/`：Vault 文件操作、附件和本地视口存储。
  - `obsidian/`：原生通知、Markdown 编辑同步和 Outline 承载。
  - `rendering/`：MarkdownRenderer、活动组件生命周期、尺寸变化。
  - `integrations/`：CodeTab、Notebook Navigator 等第三方契约。
  - `openapi/`：公开协议、独立 SDK 声明和宿主后端。
  - 接受应用服务接口；不能导入具体界面。
- `shared/`：串行队列、历史、文本差异、语言资源和键位基础。
  - 不拥有导图、文件或界面状态。
- `main.ts`：插件组合根；注册命令、注入端口和装配生命周期。
  - 现有主类与 Canvas 仍包含较多存量协调代码，按实际用例逐步抽取。

## 依赖与数据流

- `shared` 不依赖其他层；`domain` 仅依赖 `shared`。
- `services` 依赖 `domain / shared`，通过自身定义的 Repository 接口持久化。
- `infrastructure` 实现这些接口；`view` 使用服务和宿主端口。
- 唯一矩阵在 `scripts/checks/module-boundaries.mjs`，Lint 和真实导入图测试共用。
- 用户操作经服务校验后更新权威文档；保存串行执行，视图由订阅刷新。
- 外部文件修改通过 Vault 事件重新读取并合并；正文不另建写入管线。
- 同步表格保留作者与算法，`tableTarget` 只调整纯核心和界面的目录入口。

## 扩展与验证

- 模块提供具名入口；纯逻辑入口不得间接加载 Obsidian 组件。
- 新插件优先接公开文档/渲染 API；第三方专有协议仅进入 `integrations`。
- 活动 DOM 保留句柄和事件，关闭或重排时清理；不复制 `innerHTML` 代替组件。
- 5000 节点为本轮性能验收上限，更大规模只做复杂度估算。
- 每步通过 `check:gates`，检查提交说明，再按逻辑单元提交。

## 文件夹编辑的接线

- 共用 Canvas、节点编辑器、工具栏和右键菜单；目录只追加“打开”操作。
- `FolderEditor` 使用 `DocumentSession` 保存伴生 Markdown；真实文件操作由 `ObsidianFolderRepository` 执行。
- 目录只有一个根，文件节点是叶子；路径、类型和快捷方式 ID 与普通节点使用同一 `attrs`。
- 新节点先完成原地命名，再一次提交文件创建；WASD 只展开父节点一层，保留已有子树折叠。
- 画布用父子边展示目录结构，手动关联线写入 `attrs.rel`。笔记双链与虚拟快捷方式保留各自的跳转。
- 文件正文按需加载；渲染端口携带每个节点的来源路径，正文修改回到对应文件的共享会话。
- 普通文件视图、XMind、嵌入和属性控件通过文件端口读写，不直接调用 Vault 的读写方法。
- 已验证：真实指针移动、完整工具栏、批注保存、正文回写、创建、废纸篓删除/撤销、隐藏过滤、根/叶子限制、WASD 焦点、根与伴生文件改名、重开与外部新增。
