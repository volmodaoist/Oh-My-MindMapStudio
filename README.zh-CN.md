# Oh-My-Mindmap-Studio

[English](README.md) · [Markdown 数据契约](docs/markdown-mindmap-standard.md) · [改造路线](docs/plans/gogoga-foundation.md)

适用于 Obsidian 笔记的本地高性能思维导图编辑器，使用 Markdown 存储导图、提供多种布局支持、键盘操作、双链、正文、批注和联系线、具有游戏感的快捷键。

![分屏编辑思维导图和 Markdown，两边的修改双向同步](assets/demos/01-markdown-sync.gif)

[更多操作演示](assets/demos/README.md)

- 每个一级标题 (H1) 就是一个树节点 (独立中心)，一份 Markdown 可以包含多棵树，新建直接生成 `.mindmap.md`，默认只有一个 H1 标题，同一文件的多个视图共用文档、撤销和保存队列。外部冲突保留一条可撤销恢复的草稿。
- 普通 Markdown 也能按导图打开，标题、列表和正文的修改会写回原文件，但是导图节点布局和样式等元信息的改动，只在本次会话生效，相当于启动了一个临时导图。
- 文件夹也可以按照导图形式打开，可浏览目录层级。macOS 按住 Cmd (Windows 系统则用 Ctrl)，左键点击文件节点即可打开对应笔记
- 快捷键

  - 鼠标左键默认平移，Cmd/Ctrl＋鼠标左键框选
  - 右键划过分可以收缩或展开分支，划到分支处理自身、划过叶子处理直接父节点
    - 若目标节点是展开的，则折叠整棵子树
    - 若目标节点已折叠目标，则将其展开
  - Cmd/Ctrl＋右键划过删除 ，类似水果忍者🥷一样的操作体验，发光轨迹与命中提示随操作区分，松手生效，Escape 取消，一次撤销恢复整批操作。
- 底部工具栏开关缩略图。右侧原生 Outline 区域显示可编辑树大纲，离开导图时恢复原内容。
- 编辑标题时按 Enter 进入下方批注，再按 Enter 完成，也可点击已有批注原地修改。`%%note:"…"%%` 保存批注并直接显示在节点下方。悬停带原生脚注引用 `[^id]` 的节点可查看共享说明。正文通过 Obsidian 渲染。
- 对于其它外部插件，比如 Beyond-CodeTab、TikZJax 通过 OpenAPI 提供活动标签和受控编辑。

```markdown
# React 技术体系 %%id:react;pos:0,0%%

## 基础 %%side:left;fold:1%%

- JSX
- Hooks

# Vue 技术体系 %%pos:700,100%%
```

## 通过GitHub 安装

支持桌面版 Obsidian 1.15.1 及以上，插件 ID  `oh-my-mindmap-studio`，可在 obsidian 插件应用商店直接搜索



## 通过源码构建

如果你是开发者，你想在这个项目的基础之上进行二次修改再安装，你可以使用下面命令安装

```sh
pnpm install
make check
make install vault="/your/vault/dir"
```

其中：

- `make install` 会备份安装目录中已有的文件，安装后需要重载 Obsidian。
- `make dev` 监听源码和样式。[开发脚本](scripts/README.md) 列出了构建、安装及各功能对应的实机验证入口，[开发索引](.agents/index.md) 列出了模块和对应测试。



## 项目来源

Oh-My-Mindmap-Studio 基于 [MindMap Studio](https://github.com/wintermosquito/Obsidian-Mindmap-Studio) 基础、融合了 [gogoga Mind Map](https://github.com/JackWeiGogoga/gogoga-mindmap) 风格与样式，加入了作者个人一些小巧思构成，因而 [MIT 许可证](LICENSE) 保留了 JackWei、Winter Mosquito 和 volmodaoist 等所有贡献者的版权声明。

关键词：Obsidian 插件 · Markdown 思维导图 · 本地优先 · 双向链接 · 知识管理 · PKM · XMind 风格 · 离线编辑。
