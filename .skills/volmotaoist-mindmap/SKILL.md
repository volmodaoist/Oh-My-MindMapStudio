---
name: volmotaoist-mindmap
description: 为 Oh-My-Mindmap-Studio 创建、整理和修改 Obsidian 思维导图 Markdown。用于把笔记、文章、计划或知识体系整理成导图，以及编辑 H1 多树、左右分支、折叠、显式批注、脚注说明、双链和插件正文。保留 text/source/attrs 数据契约与已有原文。
---

# Oh-My-Mindmap-Studio

## 先确定写入方式

- 新建导图使用 `.mindmap.md`，属性头写 `mindmap: true`。
- 修改普通 Markdown 时保留原文件名和属性头；临时导图查看不需要添加属性。
- 修改已有导图前读取原文，保留不相关段落、围栏、脚注定义和未知指令。
- 按用户授权写入文件；只要求生成内容时直接返回 Markdown。

## 用 Markdown 表达结构

- 每个 `#` 建立独立中心。同文件允许多棵树，文件名不提供中心文字。
- 用 H2–H6 表达下级主题，保持层级连续；标题下的缩进列表也是节点。
- 标题下的普通段落、公式、代码和 callout 属于该节点正文。
  - 列表项正文按所在列表层缩进。
  - 希望正文中的标题或列表保持正文时，用 Markdown callout 包裹，并在其后留空行。
- 无 H1 的文件没有导图中心；不要为了预览而合成文件名根节点。
- 标题保持简短，解释放正文；保留双链、公式和行内格式原文。

## 把属性写在节点行尾

- 每个节点使用一个 `%%...%%`；字段用分号分隔，坐标内用逗号。
- 只写需要的属性，不为所有节点补默认值。
- 使用以下常用字段：
  - `id:react`：持久节点锚点，使用字母、数字、下划线和连字符。
  - `side:left` / `side:right`：固定分支方向；`auto` 由当前布局和原文顺序分配。
  - `fold:1` / `fold:0`：折叠或展开；子节点仍保留在 Markdown 中。
  - `pos:0,0`：H1 主题中心的画布坐标。
  - `color:#8edbf7`：节点颜色；清除使用 `none`。
  - `note:"先复习概念"`：直接可见的显式批注。
- 文本值使用 JSON 引号；多行文本写 `\n`，不要把隐藏指令拆成独立正文行。
- 更多字段和 `rel / sum` 语法按 [Markdown 数据契约](../../docs/markdown-mindmap-standard.md) 的对应章节处理，不凭名称猜测。

## 区分正文、批注与导航

- 正文：写在节点下方，导图中通过正文入口展开；保留其 Markdown 和插件代码。
- 显式批注：写入行尾 `note`，直接显示在标题下方，可原地编辑。
- 隐式批注：标题写 `[^shared]`，文件末尾写 `[^shared]: 说明`。
  - 多个节点可以共享同一定义；悬停节点显示说明，脚注编号不负责跳转。
  - 删除或移动一个引用节点时，保留仍被其它节点使用的定义。
- 双链负责笔记导航；`rel` 负责节点联系线，目标引用节点的持久 `id`。
- 修改数据模型时使用 `node.data.text / source / attrs`；来源基线、正文和属性各有职责，不把显示文字覆盖到原始 Markdown。

## 示例：两棵树、左右分支与两种批注

```markdown
---
mindmap: true
---

# React 技术体系 %%id:react;pos:0,0%%

学习 [[React笔记|React]]，结合项目练习。

## 基础[^shared] %%side:left;fold:1;note:"先理解，再实践"%%

- JSX
- Hooks

## 生态 %%side:right;color:#8edbf7%%

- React Router
- Zustand

# Vue 技术体系 %%id:vue;pos:700,100%%

## Composition API[^shared]

- 响应式
- 组合式函数

[^shared]: 复习后补充一个实际项目中的例子。
```

## 保留插件代码块

- 保留插件要求的语言和内部语法，不将渲染结果替换成节点标题。
- CodeTab 包含内部三反引号围栏时，外层使用四个或更多反引号。
- 在代码块外再展示整个 Markdown 示例时，使用更长的围栏。
- CodeTab/TikZ 是否渲染取决于对应插件；其它交互组件可以接入 [Mindmap OpenAPI](../../src/infrastructure/openapi/api-doc.md)。

`````markdown
# 插件正文

````tab
tab: 概览
普通 Markdown 正文。

tab: 命令
```shell
pnpm test
```
````

# TikZ 图形

```tikz
\begin{document}
\begin{tikzpicture}
\draw (0,0) circle (1);
\end{tikzpicture}
\end{document}
```
`````

## 交付前检查

- 检查 H1 数量与预期树数量一致，标题和列表层级正确。
- 检查每个属性注释在节点行尾、使用分号，JSON 字符串转义有效。
- 检查所有脚注引用都有定义；节点联系使用有效 `id`，不把脚注当导航。
- 检查代码围栏完整，正文未意外变成节点。
- 在项目中修改规则或示例后运行 `node scripts/checks/run-tests.mjs view/guide/skill`，验证示例解析与原文往返。

## 文件夹伴生导图

- 使用目录内 `.<目录名>.mindmap.md`；同样采用 `text / source / attrs` 和行尾分号指令。
- `path` 是 Vault 路径，`entryKind` 是 `folder / file / shortcut`，`shortcutId` 是全局虚拟快捷方式身份。
- 伴生文件保存元信息，真实目录结构与文件正文继续以原文件为准；不复制所有正文。
- 文件节点是叶子，目录只有一个根；改名、移动、新建和删除由应用服务调用 Repository 执行。
- 例：`- React.md %%id:react;path:"工程笔记/React.md";entryKind:file;note:"补充示例"%%`。
