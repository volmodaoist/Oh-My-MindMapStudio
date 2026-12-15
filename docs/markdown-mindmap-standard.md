# Markdown 与节点数据契约

- Markdown 是唯一持久格式，打开文件不会补属性、迁移指令或写盘。
- 每个有效 `#` 是一棵树的中心。同文件允许多个 H1，文件名只负责文件管理。
- 无 H1 时保留原文，导图没有中心；通过明确的新增主题操作添加 H1。
- H2–H6、列表和正文延续 Markdown 的层级语义。代码、公式和注释内的伪标题不建树。

## 普通 Markdown 的临时导图视图

- **文档元信息**是文件头部的 YAML frontmatter；**导图节点元信息**是节点旁 `%%…%%` 中的属性。
- 按导图打开只改变视图，不改格式，也不将 `.md` 重命名为 `.mindmap.md`。
- 在普通 `.md` 的临时导图中，可以编辑并保存标题、列表、正文、双链、脚注和行内格式。文字颜色属于行内格式，节点底色属于导图属性。
- 新增或删除节点、调整标题与列表层级、改父节点和同侧重排会更新原文件。新增独立中心写入 H1；同父节点之间跨边拖动只改变画布方向，原文件的同级顺序保持原样。
- 分支方向、节点底色、折叠、位置、宽度、主题、布局、连线设置、显式批注、外框、概要和关联线的改动只在当前导图生效。原文件已有的 YAML 与导图指令会保留。已有概要主题若对应标题或列表行，可以保存这些行的文字及子项编辑。
- 缩放、平移、选择和缩略图开关属于视图状态，按本机设置记忆。
- `.mindmap.md` 允许保存导图元信息；仅打开查看仍不写盘。
- 展开正文只改变显示；正文编辑通过文档会话回写到原文件。

## 一个文件可以包含多棵树

```markdown
# React 技术体系 %%id:react;pos:0,0%%

## 基础 %%side:left;fold:1%%

- JSX
- Hooks

# Vue 技术体系 %%id:vue;pos:700,100%%

## 组件
```

- H1 是真实中心，不为多个 H1 添加可见的文件名根。
- `pos` 是主题中心的画布坐标；未指定位置的树按原文顺序排布。
- 左键拖动空白处平移画布；双击空白处在点击位置新增独立 H1 并进入编辑，空内容取消时不保存。
- 只有一棵树时拖动中心主题平移画布，不更新 `pos`；多树时拖动中心主题移动对应的树并保存位置。
- `side:auto` 表示当前布局算法分配方向；同样的布局、结构和顺序得到同样的结果。
- 明确拖动到左侧或右侧后保存 `side:left` / `side:right`。
- `fold:1` 折叠子树，`fold:0` 展开。折叠不删除子节点，状态随 Markdown 同步。

## 文档模型只保存数据

- `MarkdownDocument.blocks` 是唯一有序结构：原文块与树块，不再维护第二份可写 roots。
- `documentRoots()` 返回树块中的中心。
- `source` 保存加载时的 frontmatter、间隔和正文，供保存时保留排版。
- `frontmatter` 表示当前属性头；修改它不会覆盖原文基线。
- 父指针、DOM、测量尺寸和虚拟画布容器属于运行时投影，不写入 Markdown。

```ts
{
  data: {
    uid: "n1",
    text: "学习 React",
    source: {
      raw: "学习 [[React笔记|React]] %%side:left;fold:1%%",
      derivedText: "学习 React",
      inlineDirective: " %%side:left;fold:1%%",
      body: "这里是正文，支持普通 Markdown 和插件代码块。",
      kind: NodeKind.Heading,
      level: 1,
      bullet: ""
    },
    attrs: { side: BranchSide.Left, fold: true }
  },
  children: []
}
```

- `text` 是显示文本。编辑器和渲染器通过 `source` 读取 Markdown，保留双链、公式和格式。
- `source.raw` 不含标题/列表前缀，包含节点行的原文与行尾隐藏指令；节点正文归 `source.body`，显式批注归 `attrs.note`。
- `derivedText` 是同次解析的显示基线。直接修改 `text` 会令基线过期，保存时接受新的纯文本。
- `inlineDirective` 绑定节点行尾注释；没有独立指令尾或指令间隔状态。
- `uid` 是本机对象标识，不写进文件；`attrs.id` 是持久关系锚点。
- 标题级别、列表符号、块 ID 和指令间空行归 `source`，不混入导图属性。

## 指令字段与 attrs 同名

- 属性统一写在标题/列表行尾的一个 Obsidian 注释中：`%%side:left;fold:1;pos:320,-80%%`。分号分隔字段，逗号属于坐标和几何值。
- 只解析节点行尾的分号指令；独立注释行是普通 Markdown 正文，不绑定到前面的节点。文本值使用 JSON 引号，值中的分号不分隔属性。
- 未改字段、未知字段与非法原始段继续保留。不存在裸 `%%red fold%%` 或 `key=value` 的兼容解码。
- 默认值不用额外写入；原文已有的 `auto` / `0` 不因加载而删除。

| 字段 | attrs 类型与含义 | 示例 |
|---|---|---|
| `note` | JSON 字符串，直接可见的显式批注 | `%%note:"需要复习"%%` |
| `id` | 1–64 位字母、数字、下划线、连字符 | `%%id:react%%` |
| `side` | `left` / `right` / `auto` | `%%side:left%%` |
| `fold` | boolean，文件中为 `0` / `1` | `%%fold:1%%` |
| `color` | 六位 hex 或 `none` | `%%color:#aabbcc%%` |
| `pos` | `{x, y}` | `%%pos:320,-80%%` |
| `layout` | 分支布局名称；未知值保留，画布使用默认布局 | `%%layout:org-down%%` |
| `width` | 节点宽度 | `%%width:240%%` |
| `box` | `{count, title}` 外框 | `%%box:2 | "阶段一"%%` |
| `callout` | JSON 字符串，支持多行 Markdown | `%%callout:"说明\n第二行"%%` |
| `calloutColor` | 六位 hex | `%%calloutColor:#aabbcc%%` |
| `hidden` / `numbered` / `table` / `review` | boolean | `%%table:1%%` |
| `reviewId` | 复习卡片的持久标识 | `%%reviewId:abcdef%%` |
| `summaryTopic` | 概要主题涵盖的前置兄弟数 | `%%summaryTopic:2%%` |

- `source.body` 保存标签下的普通 Markdown 块；列表项正文按所在层缩进，CodeTab/TikZ 等围栏原文保留。
- `attrs.note` 表示直接可见的显式批注，使用 `%%note:"批注 Markdown"%%`；正文展开/收起、编辑/删除与批注相互独立。
- 批注支持 JSON 字符串中的多行、引号和 `%%`；编码器转义百分号，避免截断注释。
- 显式批注直接显示在节点标题下方；点击批注或通过右键菜单进入原地编辑，Enter 完成、Shift＋Enter 换行、Esc 取消。标题与批注各有草稿，共用会话保存与撤销；不弹出独立编辑框。
- 隐式批注使用标题里的原生 `[^id]` 与 `[^id]: 内容` 定义，不引入新的隐藏引用指令。
- 同文件多个节点可以引用同一个定义；节点右上角显示被动编号，悬停整个节点显示说明，点击编号不跳转、不选择其他节点、不展开分支。
- 多个脚注按引用顺序显示，重复引用只显示一次说明。文件末尾定义归 `MarkdownDocument.footnotes` 原文，不属于最后一个节点；移动或删除节点不删除共享定义。
- 双链仍负责导航，`rel` 仍负责联系线；脚注不承担节点跳转。
- 有序列表可以推导运行时编号，无需为每组列表再添加 `numbered` 指令。
- 非默认布局、表格、概要、外框和复习仍由各自能力解释；指令扫描不依赖 UI。

## rel 和 sum 使用数组

- 每条 `rel` / `sum` 独立声明，同名字段按原文顺序进入数组。
- 标签与概要文字建议使用 JSON 字符串，保护管道符、逗号、引号和百分号。
- 编码器把 `%` 写为 JSON 的 `\u0025`，避免文本中的 `%%` 提前结束注释。

```markdown
%%rel:react | "前置知识" | color=#4a90d9 | line=curve%%
%%rel:vue | "比较" | geo=right,0,left,8,12,0,-30,-12%%
%%sum:2 | "核心结论" | width=240%%
```

- `rel`：`{target, label, geo?, bend?, color?, line?}`。
  - `line`：`curve` / `straight` / `elbow`。
  - `geo`：起点方向、范围偏移、终点方向、范围偏移、两个控制量的 x/y；方向可为 `auto`。
  - `bend`：尚未指定双控制量时的弧顶偏移，如 `bend=10,-20`。
- `sum`：`{count, text, width?, topic?}`；`topic` 是投影后的概要主题树，在 Markdown 中由 `summaryTopic` 关联。

## 保存与验证入口

- 解析：`markdown/parse`；序列化：`markdown/serialize`；新指令：`markdown/syntax`。
- 未编辑行通过来源基线保留空白、缩进、换行符与结尾形式。
- 围栏代码块共用开闭判定；嵌入内容写回必须匹配当前原文，旧行号只作定位提示。新增内层围栏时自动加长外层，保持内容完整。
- 数据测试覆盖无/单/多 H1、来源基线、未知字段、格式编辑、折叠与位置。
- 布局和界面另做回归；布局通过不替代文件会话、自动保存或真实宿主验证。

## 在节点下面编辑显式批注

- 编辑节点标题时按 Enter，进入标题下方带竖线的批注区；再按 Enter 完成编辑，Shift＋Enter 在批注内换行。
- 批注写入 `attrs.note`，例如 `## 真值泄露 %%note:"解决方案：裁剪非必要 Git 上下文。"%%`，不写进正文。
- 普通状态的 Enter 仍新增同级节点；正文与脚注悬停说明独立。清空批注后完成编辑会删除 `note` 属性。

## 文件夹导图使用同一文档契约

- 目录内的 `.<目录名>.mindmap.md` 保存导图节点元信息；目录根是唯一 H1。
- `attrs.path` 对应真实 Vault 路径；`attrs.entryKind` 是 `folder / file / shortcut`；`attrs.shortcutId` 标识全局虚拟快捷方式。
- 文件夹与普通导图共用 `text / source / attrs`、画布、工具栏和编辑器。
  - 文件系统结构是真源；目录伴生 Markdown 记录配色、标记、批注、折叠和布局。
  - 文件正文按需读取，通过对应文件的共享文档会话保存，不复制到伴生文件；目录节点自身的正文可以保存在伴生文档中。
  - 删除连线不清空持久节点 ID；快捷方式和真实文件允许共享目标路径。
- 目录只有一个根；根可改名，不能删除或新增父节点。文件节点不能新增孩子。
- 新增孩子/兄弟默认创建 Markdown；新增父节点创建目录并移入原节点；删除走 Obsidian 废纸篓。
- 以 `.` 或 `_` 开头的条目和子树不投影。父子边对应目录层级，手动关联线使用 `attrs.rel`。
- 虚拟快捷方式仍保存在 Vault 根的 `.oh-my-mindmap-studio.json`。

```markdown
# 工程笔记 %%id:folder-root;path:"工程笔记";entryKind:folder%%
- React.md %%id:react;path:"工程笔记/React.md";entryKind:file;side:right;fold:0;note:"补充示例"%%
```
