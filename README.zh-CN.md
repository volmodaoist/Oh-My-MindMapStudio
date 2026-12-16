# Oh-My-Mindmap-Studio

[English](README.md) · [Markdown 数据契约](docs/markdown-mindmap-standard.md) · [改造路线](docs/plans/gogoga-foundation.md)

适用于 Obsidian 的本地思维导图编辑器。在画布上编辑 Markdown，提供多种布局、键盘操作、双链、正文、批注和联系线。

![分屏编辑思维导图和 Markdown，两边的修改双向同步](assets/demos/01-markdown-sync.gif)

[更多操作演示](assets/demos/README.md)

- 每个 `# 一级标题` 是独立中心，一份 Markdown 可以包含多棵树；文件名不控制中心文本。
- 新建直接生成 `.mindmap.md`，默认只有一个 H1。普通 Markdown 也能按导图打开，标题、列表和正文的修改会写回原文件，布局和样式改动只在本次会话生效。
- 将文件夹打开为导图，可浏览目录层级。在 macOS 上按住 Cmd 点击文件节点即可打开对应笔记。
- 左键默认平移，Cmd/Ctrl＋左键框选；右键划过分支处理自身、划过叶子处理直接父节点：展开目标折叠整棵子树，已折叠目标仅打开自身，Cmd/Ctrl＋右键划过删除。发光轨迹与命中提示随操作区分，松手生效，Escape 取消，一次撤销恢复整批操作。
- `.mindmap.md` 中的左右方向、折叠和主题坐标写入 Markdown 指令。画布视口和缩略图开关保存在本设备。
- 同一文件的多个视图共用文档、撤销和保存队列。外部冲突保留一条可撤销恢复的草稿。
- 底部工具栏开关缩略图。右侧原生 Outline 区域显示可编辑树大纲，离开导图时恢复原内容。
- 编辑标题时按 Enter 进入下方批注，再按 Enter 完成，也可点击已有批注原地修改。`%%note:"…"%%` 保存批注并直接显示在节点下方。悬停带原生脚注引用 `[^id]` 的节点可查看共享说明。正文由 Obsidian 渲染。Beyond-CodeTab 通过 OpenAPI 提供活动标签和受控编辑。TikZJax 目前属于实验性集成。

```markdown
# React 技术体系 %%id:react;pos:0,0%%

## 基础 %%side:left;fold:1%%

- JSX
- Hooks

# Vue 技术体系 %%pos:700,100%%
```

## 从 GitHub 安装

首发版本支持桌面版 Obsidian **1.15.1 及以上**。插件 ID 为 `oh-my-mindmap-studio`。

1. 从 [GitHub Releases](https://github.com/volmodaoist/Oh-My-MindMapStudio/releases) 下载 `main.js`、`manifest.json` 和 `styles.css`。
2. 把三个文件放到 vault 的 `.obsidian/plugins/oh-my-mindmap-studio/` 目录。
3. 重载 Obsidian，在第三方插件中启用 **Oh-My-Mindmap-Studio**。

如果之前安装的是**本仓库**使用 `mindmap-studio` ID 的旧版，先停用旧版。需要保留插件设置时，在启用新版前把旧插件目录的 `data.json` 复制到新目录。Obsidian 中为插件命令自定义的快捷键需要在新版插件条目下重新配置。原有 Markdown 文件可以直接打开。

把[示例文件夹](assets/examples/)复制到 vault，可以试用 Markdown 笔记和 XMind 文件。

## 数据与联网

- 编辑和保存使用本地 vault。**粘贴网址时抓取网页标题**默认关闭。启用后，插件会向粘贴的网址发起请求以读取网页标题。
- 渲染和导出可能加载笔记引用的远程图片等资源。可选集成在 Obsidian 中运行，联网行为由相应插件决定。
- 导出 PDF 时，插件会在系统临时目录写入 HTML 文件，并通过隐藏的 Electron 窗口打印，打印结束后清理临时文件。

## 从源码构建

```sh
pnpm install
make check
make install vault="/你的/vault/目录"
```

`make install` 会备份安装目录中已有的文件，安装后需要重载 Obsidian。

开发时使用 `make dev`。`pnpm run verify:navigation` 在独立 Obsidian 测试库验证导航；`pnpm run verify:plugins` 还需 Beyond-CodeTab 和 TikZJax，可用 `MINDMAP_TEST_PLUGINS` 指定其插件目录。[开发索引](.agents/index.md) 列出模块和对应测试。

## 项目来源

Oh-My-Mindmap-Studio 在 [MindMap Studio](https://github.com/wintermosquito/Obsidian-Mindmap-Studio) 的基础上，采用了 [gogoga Mind Map](https://github.com/JackWeiGogoga/gogoga-mindmap) 的编辑器引擎。[MIT 许可证](LICENSE)保留了 JackWei、Winter Mosquito 和 volmodaoist 的版权声明。

社区关键词：Obsidian 插件 · Markdown 思维导图 · 本地优先 · 双向链接 · 知识管理 · PKM · XMind 风格 · 离线编辑。
