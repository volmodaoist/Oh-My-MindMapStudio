# Mindmap OpenAPI 1.0

## 获取 API

在插件已启用后，通过当前窗口的 Document 同步获取契约。未启用时 `request.api` 为空；不需要读取插件主类或 Canvas。

```ts
import type { MindmapApiRequest } from "./mindmap-api";

const request: MindmapApiRequest = {};
document.dispatchEvent(
  new CustomEvent("oh-my-mindmap-studio:api", { detail: request }),
);
const api = request.api;
if (!api || api.version !== api.enums.ApiVersion.V1) {
  return;
}
```

- 构建生成 `dist/mindmap-api.d.ts`，可复制到接入插件并使用 `import type`，无需配置本项目的 `@/` 别名。
- 类型从 `src/infrastructure/openapi` 与真实文档模型自动提取，内部后端和注册表实现不进入声明。
- API 在主窗口和 Obsidian 弹出窗口均可发现，插件卸载后旧 API 拒绝调用。
- 文件路径相对 vault 根目录；本版只处理 Markdown。

## 读取与修改文档

```ts
const snapshot = await api.read("Notes/React.md");
await api.updateMarkdown(
  snapshot.path,
  snapshot.markdown.replace("## Basics", "## React basics"),
  snapshot.markdown,
);
```

- `open(path)` 临时打开导图，不添加属性、不写 Markdown。
- `read(path)` 返回 `{ path, markdown, document, readOnly }`，优先读取共享会话草稿。
  - `document` 沿用 `text / source / attrs` 和 H1 多树模型，节点数据位于 `treeBlock.root.data`。
  - 快照与权威文档隔离，可修改快照后调用 `updateDocument(path, document, expected)`。
- 普通 `.md` 更新遵循内容编辑策略：标题、列表、正文和原生引用可保存，导图元信息仅临时生效；`.mindmap.md` 允许保存导图属性。
- 两种更新都必须传入读取时的 `markdown` 作为 `expected`。
  - 过期基线返回 `conflict`，锁定返回 `read-only`。
  - 更新进入现有共享会话、撤销和保存管线；返回最新快照。
- `subscribe(path, callback)` 返回 `Promise<() => void>`。
  - 建立时发布当前快照，之后发布会话修改和外部文件修改。
  - 文件重命名保留订阅身份，下一次快照中的 `path` 使用新路径。
  - 接入插件卸载时必须调用返回的注销函数；导图插件卸载也会清理订阅。

文档分类字段使用字符串枚举，运行时从 `api.enums` 获取：

```ts
const snapshot = await api.read("Notes/React.md");
const block = snapshot.document.blocks.find(
  (block) => block.kind === api.enums.DocumentBlockKind.Tree,
);
if (block?.kind === api.enums.DocumentBlockKind.Tree) {
  block.root.data.attrs.side = api.enums.BranchSide.Left;
  await api.updateDocument(snapshot.path, snapshot.document, snapshot.markdown);
}
```

枚举集合及成员表均冻结；声明文件仍只使用 `import type`。Markdown 中继续保存 `side:left` 等原字符串。

## 注册正文渲染器

```ts
const unregister = api.registerRenderer({
  id: "my-plugin:chart",
  languages: ["my-chart"],
  async mount(context) {
    const component = await renderChart(context.container, context.source);
    context.changed();
    return {
      update(next) {
        component.setSource(next.source);
        next.changed();
      },
      prepare: () => component.ready(),
      dispose: () => component.destroy(),
    };
  },
});
// 接入插件卸载时调用 unregister()。
```

- 每项独占其围栏语言；重复 ID 或语言返回 `duplicate-renderer`。
- `mount` 返回活动句柄，不能仅复制 `innerHTML`；交互事件随组件生命周期保留。
- 上下文提供 `container / source / sourcePath / language / readOnly / signal`。
  - `source` 是围栏正文，不包括开闭围栏。
  - `onChange(expected, next)` 受控保存正文；`next: null` 删除整个围栏。
  - `changed()` 通知尺寸重测；不要直接设置导图节点外框或连线。
  - `signal` 取消后停止异步工作；宿主会释放迟到的挂载句柄。
- `update` 可选；未提供时，正文或上下文变化会重新挂载。
- `prepare` 可选，供导出前等待异步内容；`dispose` 必须释放事件与组件资源。
- 注销后恢复已有协议适配或 Obsidian 渲染；已有 CodeTab/TikZ 能力继续保留。
- 文档 API、注册表和正文宿主已接通；注册/注销会更新已展开的正文组件。

## 错误码

使用 `error.code === api.errorCodes.Conflict` 等枚举值判断，消息用于展示。

- `disposed`：导图插件已卸载。
- `not-found` / `unsupported-file`：文件不存在或不是 Markdown。
- `read-only` / `conflict`：锁定或原文基线过期。
- `duplicate-renderer` / `invalid-renderer`：扩展所有权冲突或注册参数无效。

第三方运行时异常与文件系统异常保留原始错误，交给接入方处理。
